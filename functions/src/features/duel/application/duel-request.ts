import type { MaintenanceMode } from '../../../core/auth/client-access.js';
import { assertClientAccess, isUnderMaintenance } from '../../../core/auth/client-access.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { AwardAchievements } from '../../../core/contract/achievement-events.js';
import type { DocumentWrite, ResultMeta } from '../../../core/contract/operation-record.js';
import {
  replayedResource,
  requestedOperation,
  succeededOperation,
} from '../../../core/contract/operation-record.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import type { RandomInt } from '../../../core/contract/random-order.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import type { JsonObject } from '../../../core/keys/payload-hash.js';
import type { Commit, DuelReader, DuelStore } from './duel-store.js';

/** What the duel work needs, with or without a caller. */
export interface DuelServices {
  readonly store: DuelStore;
  /** Asked again on every transaction attempt (PDD-11 8.2). */
  readonly clock: () => Date;
  readonly awardAchievements: AwardAchievements;
}

/** What one verified call works with. */
export interface DuelContext extends DuelServices {
  readonly identity: VerifiedIdentity;
  readonly randomInt: RandomInt;
  readonly newDuelId: () => string;
  /** Reports a fixed event code, never any content. */
  readonly reportEvent: (eventCode: 'DUEL_CANDIDATE_INVALID') => void;
}

export type DuelRequest<TInput> = ParsedRequest<TInput>;

/** Everything a use case may read once the caller is accepted. */
export interface DuelScope<TInput> {
  readonly reader: DuelReader;
  readonly uid: string;
  readonly user: StoredFields;
  readonly isMaintenance: boolean;
  readonly input: TInput;
}

type MaintenanceRule<TInput> = (input: TInput) => MaintenanceMode;

/** The order of PDD-11 11.6: account, request contract, version, maintenance. */
async function openScope<TInput>(
  reader: DuelReader,
  identity: VerifiedIdentity,
  parse: () => DuelRequest<TInput>,
  maintenanceOf: MaintenanceRule<TInput>,
): Promise<{ scope: DuelScope<TInput>; operationId: string | null }> {
  const { user } = await reader.readyAccount(identity);
  const { client, operationId, input } = parse();
  const config = await reader.document('app_config/mobile');
  assertClientAccess(config, client, maintenanceOf(input));
  const isMaintenance = isUnderMaintenance(config);
  return { scope: { reader, uid: identity.uid, user, isMaintenance, input }, operationId };
}

/** Reads own duels and never starts anything, so it stays open. */
export function runRead<TInput, TData>(
  { store, identity }: DuelContext,
  parse: () => DuelRequest<TInput>,
  work: (scope: DuelScope<TInput>) => Promise<TData>,
): Promise<TData> {
  return store.read(async (reader) =>
    work((await openScope(reader, identity, parse, () => 'ALLOW_EXISTING')).scope),
  );
}

/** A read for its caller that still has to count its use. */
export function runCountedRead<TInput, TData>(
  { store, identity }: DuelContext,
  parse: () => DuelRequest<TInput>,
  work: (scope: DuelScope<TInput>) => Promise<Commit<TData>>,
): Promise<TData> {
  return store.write(async (reader) =>
    work((await openScope(reader, identity, parse, () => 'BLOCK_NEW')).scope),
  );
}

export interface DuelOperation<TInput> {
  readonly functionName: string;
  readonly resourceType?: 'DUEL' | 'RANKED_REQUEST';
  readonly maintenanceOf: MaintenanceRule<TInput>;
}

export interface DuelEffect<TData> {
  /** The duel, or the ranked request, that the operation is about. */
  readonly resourceId: string;
  /** False when the move was refused; a refusal is not a finished operation. */
  readonly isAccepted: boolean;
  /** Fixed safe values only; never an answer or its key. */
  readonly resultMeta: ResultMeta;
  readonly writes: readonly DocumentWrite[];
  readonly respond: () => TData;
}

/**
 * Runs a mutation once per operation ID (PDD-04 10.8). A repeated request
 * only reads the current state through `replay`, with every guard again.
 */
export function runMutation<TInput extends JsonObject, TData>(
  { store, identity, clock }: DuelContext,
  { functionName, maintenanceOf, resourceType = 'DUEL' }: DuelOperation<TInput>,
  parse: () => DuelRequest<TInput>,
  perform: (scope: DuelScope<TInput>, operationId: string) => Promise<DuelEffect<TData>>,
  replay: (scope: DuelScope<TInput>, resourceId: string) => Promise<TData>,
): Promise<TData> {
  return store.write(async (reader): Promise<Commit<TData>> => {
    const { scope, operationId } = await openScope(reader, identity, parse, maintenanceOf);
    const operation = requestedOperation(scope.uid, operationId, functionName, scope.input);
    const replayedId = replayedResource(operation, await reader.document(operation.path));
    if (replayedId !== null) {
      const result = await replay(scope, replayedId);
      return { writes: [], respond: () => result };
    }
    const effect = await perform(scope, operation.operationId);
    const { resourceId, isAccepted, resultMeta, writes, respond } = effect;
    const resource = { type: resourceType, id: resourceId, meta: resultMeta };
    return {
      writes: isAccepted ? [...writes, succeededOperation(operation, resource, clock())] : writes,
      respond,
    };
  });
}
