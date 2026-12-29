import type { Suspension } from '../../../core/auth/suspension.js';
import { CLEANUP_LIMIT, isStillSuspended } from '../../../core/auth/suspension.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import {
  isFields,
  isList,
  isText,
  requireThat,
  requireValue,
} from '../../../core/contract/stored-record.js';
import { SET_USER_STATUS } from '../domain/managed-user.js';
import type { AdminWorkStore } from './admin-store.js';

/**
 * One bounded step of a feature: how many records it ended, or null when the
 * suspension is not the current one any more. The composition root injects it.
 */
export type CleanupStep = (
  suspension: Suspension,
  isInTime: () => boolean,
) => Promise<number | null>;

export interface CleanupServices {
  readonly store: AdminWorkStore;
  readonly clock: () => Date;
  /** Practice and duels; each belongs to its own feature. */
  readonly steps: readonly CleanupStep[];
}

/** STALE: restored, suspended again or being deleted; there is nothing to do. */
export type CleanupOutcome = 'DONE' | 'PENDING' | 'STALE';

/**
 * Ends everything that a suspended user has open. The operation only succeeds
 * after a transaction that finds nothing open any more, so an interrupted or
 * failed run leaves it PENDING and the next one goes on.
 */
export async function cleanSuspension(
  services: CleanupServices,
  { id, fields }: StoredRecord,
  isInTime: () => boolean,
): Promise<CleanupOutcome> {
  requireThat(fields['functionName'] === SET_USER_STATUS);
  requireThat(requireValue(fields['resultMeta'], isFields)['nextStatus'] === 'SUSPENDED');
  const suspension = { uid: requireValue(fields['resourceId'], isText), operationKey: id };
  const steps = [...services.steps, (target: Suspension) => closeDevices(services, target)];
  while (isInTime()) {
    let endedCount = 0;
    for (const step of steps) {
      const count = await step(suspension, isInTime);
      if (count === null) {
        return 'STALE';
      }
      endedCount += count;
    }
    if (endedCount === 0) {
      return complete(services, suspension);
    }
  }
  return 'PENDING';
}

/** Unlinks the devices of this user only (PDD-04 10.2, 10.9); sends nothing. */
function closeDevices(
  { store, clock }: CleanupServices,
  suspension: Suspension,
): Promise<number | null> {
  const { uid } = suspension;
  return store.write<number | null>(async (reader) => {
    if (!isStillSuspended(await reader.document(`users/${uid}`), suspension)) {
      return { writes: [], result: null };
    }
    const { devices, bindings } = await reader.deviceLinks(uid, CLEANUP_LIMIT);
    const closed = { enabled: false, updatedAt: clock() };
    const writes: DocumentWrite[] = [
      ...devices.map((path) => ({ kind: 'update' as const, path, fields: closed })),
      ...bindings.map((path) => ({ kind: 'delete' as const, path })),
    ];
    return { writes, result: writes.length };
  });
}

function complete(
  { store, clock }: CleanupServices,
  suspension: Suspension,
): Promise<CleanupOutcome> {
  const { uid, operationKey } = suspension;
  return store.write<CleanupOutcome>(async (reader) => {
    const user = await reader.document(`users/${uid}`);
    if (!isStillSuspended(user, suspension)) {
      return { writes: [], result: 'STALE' };
    }
    const path = `api_operations/${operationKey}`;
    const operation = await reader.document(path);
    if (operation?.['status'] === 'SUCCEEDED') {
      return { writes: [], result: 'DONE' };
    }
    requireThat(operation?.['status'] === 'PENDING');
    // A pointer that leads to nothing open needs a look, not a repair.
    requireThat(user['activePracticeSessionId'] === null && user['activeRankedDuelId'] === null);
    requireThat(requireValue(user['activeFriendlyDuelIds'], isList).length === 0);
    if (await reader.hasOpenWork(uid)) {
      return { writes: [], result: 'PENDING' };
    }
    const at = clock();
    const fields = { status: 'SUCCEEDED', updatedAt: at, completedAt: at };
    return { writes: [{ kind: 'update', path, fields }], result: 'DONE' };
  });
}
