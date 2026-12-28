import type { MaintenanceMode } from '../../../core/auth/client-access.js';
import { assertClientAccess } from '../../../core/auth/client-access.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { AwardAchievements } from '../../../core/contract/achievement-events.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import {
  replayedResource,
  requestedOperation,
  succeededOperation,
} from '../../../core/contract/operation-record.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import type { RandomInt } from '../../../core/contract/random-order.js';
import type { Instant, StoredFields } from '../../../core/contract/stored-record.js';
import type { JsonObject } from '../../../core/keys/payload-hash.js';
import type { Mutation, PracticeReader, PracticeStore } from './practice-store.js';

/** What one verified call works with. */
export interface PracticeContext {
  readonly store: PracticeStore;
  readonly identity: VerifiedIdentity;
  readonly now: Date;
  readonly randomInt: RandomInt;
  readonly newSessionId: () => string;
  readonly awardAchievements: AwardAchievements;
  /** Reports a fixed event code, never any content. */
  readonly reportEvent: (eventCode: 'PRACTICE_CANDIDATE_INVALID') => void;
}

export type PracticeRequest<TInput> = ParsedRequest<TInput>;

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
  maintenance: MaintenanceMode,
): Promise<{ scope: PracticeScope<TInput>; operationId: string | null }> {
  const { user } = await reader.readyAccount(identity);
  const { client, operationId, input } = parse();
  assertClientAccess(await reader.document('app_config/mobile'), client, maintenance);
  return { scope: { reader, uid: identity.uid, user, input }, operationId };
}

/** Reads own practice data and never starts new work, so it stays open. */
export function runRead<TInput, TData>(
  { store, identity }: PracticeContext,
  parse: () => PracticeRequest<TInput>,
  work: (scope: PracticeScope<TInput>) => Promise<TData>,
): Promise<TData> {
  return store.read(async (reader) =>
    work((await openScope(reader, identity, parse, 'ALLOW_EXISTING')).scope),
  );
}

export interface PracticeOperation {
  readonly functionName: string;
  readonly maintenance: MaintenanceMode;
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
  { functionName, maintenance }: PracticeOperation,
  parse: () => PracticeRequest<TInput>,
  perform: (scope: PracticeScope<TInput>, at: Instant) => Promise<PracticeEffect<TData>>,
  replay: (scope: PracticeScope<TInput>, sessionId: string) => Promise<TData>,
): Promise<TData> {
  return store.write(now, async (reader, at): Promise<Mutation<TData>> => {
    const { scope, operationId } = await openScope(reader, identity, parse, maintenance);
    const operation = requestedOperation(scope.uid, operationId, functionName, scope.input);
    const replayedId = replayedResource(operation, await reader.document(operation.path));
    if (replayedId !== null) {
      return { writes: [], result: await replay(scope, replayedId) };
    }
    const { sessionId, resultMeta, writes, result } = await perform(scope, at);
    const resource = { type: 'PRACTICE_SESSION', id: sessionId, meta: resultMeta } as const;
    return { writes: [...writes, succeededOperation(operation, resource, at)], result };
  });
}
