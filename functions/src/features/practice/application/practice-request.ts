import { assertClientAccess } from '../../../core/auth/client-access.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { CallableEnvelope } from '../../../core/contract/callable-contract.js';
import { CONTRACT_VERSION } from '../../../core/contract/callable-contract.js';
import type { Instant, StoredFields } from '../../../core/contract/stored-record.js';
import { inconsistent, isText, requireValue } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import { key } from '../../../core/keys/key.js';
import type { JsonObject } from '../../../core/keys/payload-hash.js';
import { payloadHash } from '../../../core/keys/payload-hash.js';
import type { RandomInt } from '../domain/question-selection.js';
import type { DocumentWrite, Mutation, PracticeReader, PracticeStore } from './practice-store.js';

/** What one verified call works with. */
export interface PracticeContext {
  readonly store: PracticeStore;
  readonly identity: VerifiedIdentity;
  readonly now: Date;
  readonly randomInt: RandomInt;
  readonly newSessionId: () => string;
  /** Reports a fixed event code, never any content. */
  readonly reportEvent: (eventCode: 'PRACTICE_CANDIDATE_INVALID') => void;
}

export interface PracticeRequest<TInput> {
  readonly client: CallableEnvelope['client'];
  readonly operationId: string | null;
  readonly input: TInput;
}

/** Everything a use case may read once the caller is accepted. */
export interface PracticeScope<TInput> {
  readonly reader: PracticeReader;
  readonly uid: string;
  readonly user: StoredFields;
  readonly input: TInput;
}

/** The order of PDD-11 11.6: account, request contract, version, maintenance. */
async function openScope<TInput>(
  reader: PracticeReader,
  identity: VerifiedIdentity,
  parse: () => PracticeRequest<TInput>,
): Promise<{ scope: PracticeScope<TInput>; operationId: string | null }> {
  const { user } = await reader.readyAccount(identity);
  const { client, operationId, input } = parse();
  assertClientAccess(await reader.document('app_config/mobile'), client);
  return { scope: { reader, uid: identity.uid, user, input }, operationId };
}

export function runRead<TInput, TData>(
  { store, identity }: PracticeContext,
  parse: () => PracticeRequest<TInput>,
  work: (scope: PracticeScope<TInput>) => Promise<TData>,
): Promise<TData> {
  return store.read(async (reader) => work((await openScope(reader, identity, parse)).scope));
}

export interface PracticeEffect<TData> {
  readonly sessionId: string;
  /** Fixed safe values only; never an answer or its key. */
  readonly resultMeta: Readonly<Record<string, number>>;
  readonly writes: readonly DocumentWrite[];
  readonly result: TData;
}

/**
 * Runs a mutation once per operation ID (PDD-04 10.8). A repeated request
 * only reads the current resource through `replay`, with every guard again.
 */
export function runMutation<TInput extends JsonObject, TData>(
  { store, identity, now }: PracticeContext,
  functionName: string,
  parse: () => PracticeRequest<TInput>,
  perform: (scope: PracticeScope<TInput>, at: Instant) => Promise<PracticeEffect<TData>>,
  replay: (scope: PracticeScope<TInput>, sessionId: string) => Promise<TData>,
): Promise<TData> {
  return store.write(now, async (reader, at): Promise<Mutation<TData>> => {
    const { scope, operationId } = await openScope(reader, identity, parse);
    if (operationId === null) {
      throw new AppError('INVALID_INPUT');
    }
    const requested = {
      functionName,
      contractVersion: CONTRACT_VERSION,
      payloadHash: payloadHash(functionName, CONTRACT_VERSION, scope.input),
    };
    const path = `api_operations/${key('api-operation', scope.uid, operationId)}`;
    const stored = await reader.document(path);
    if (stored !== null) {
      if (Object.entries(requested).some(([name, value]) => stored[name] !== value)) {
        throw new AppError('OPERATION_ID_REUSED');
      }
      if (stored['status'] !== 'SUCCEEDED' || stored['actorUserId'] !== scope.uid) {
        throw inconsistent();
      }
      const sessionId = requireValue(stored['resourceId'], isText);
      return { writes: [], result: await replay(scope, sessionId) };
    }
    const effect = await perform(scope, at);
    const operation: DocumentWrite = {
      kind: 'create',
      path,
      fields: {
        actorUserId: scope.uid,
        operationId,
        ...requested,
        status: 'SUCCEEDED',
        resourceType: 'PRACTICE_SESSION',
        resourceId: effect.sessionId,
        resultMeta: effect.resultMeta,
        errorCode: null,
        createdAt: at,
        updatedAt: at,
        completedAt: at,
      },
    };
    return { writes: [...effect.writes, operation], result: effect.result };
  });
}
