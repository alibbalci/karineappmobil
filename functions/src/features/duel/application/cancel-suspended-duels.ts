import type { Suspension } from '../../../core/auth/suspension.js';
import { CLEANUP_LIMIT, isStillSuspended } from '../../../core/auth/suspension.js';
import type { AppError } from '../../../core/errors/app-error.js';
import { toAppError } from '../../../core/errors/app-error.js';
import { queuePath, toQueueEntry } from '../domain/ranked-queue.js';
import { cancelSuspendedDuel } from './commit-duel.js';
import type { DuelServices } from './duel-request.js';

/**
 * Cancels the waiting ranked request and up to one batch of the invitations
 * and duels that a suspended user has open (PDD-06 4.3). Every duel has its
 * own transaction, so a broken one never stops the others; its error is given
 * on afterwards. Gives how many records it ended, or null when the suspension
 * is not the current one any more.
 */
export async function cancelSuspendedDuels(
  services: DuelServices,
  suspension: Suspension,
  isInTime: () => boolean,
): Promise<number | null> {
  const { store } = services;
  const { uid } = suspension;
  const queueCount = await cancelQueueEntry(services, suspension);
  if (queueCount === null) {
    return null;
  }
  const duels = await store.read((reader) =>
    reader.duelsAfter(uid, ['PENDING_ACCEPTANCE', 'ACTIVE'], null, CLEANUP_LIMIT),
  );
  let failure: AppError | null = null;
  let count = queueCount;
  for (const { id: duelId } of duels) {
    if (!isInTime()) {
      break;
    }
    try {
      if (!(await cancelSuspendedDuel(services, duelId, suspension))) {
        return null;
      }
      count += 1;
    } catch (error) {
      failure ??= toAppError(error);
    }
  }
  if (failure !== null) {
    throw failure;
  }
  return count;
}

function cancelQueueEntry(
  { store, clock }: DuelServices,
  suspension: Suspension,
): Promise<number | null> {
  const { uid } = suspension;
  return store.write<number | null>(async (reader) => {
    if (!isStillSuspended(await reader.document(`users/${uid}`), suspension)) {
      return { writes: [], respond: () => null };
    }
    const fields = await reader.document(queuePath(uid));
    if (fields === null || toQueueEntry(fields).status !== 'WAITING') {
      return { writes: [], respond: () => 0 };
    }
    const cancelled = { status: 'CANCELLED', updatedAt: clock() };
    return {
      writes: [{ kind: 'update', path: queuePath(uid), fields: cancelled }],
      respond: () => 1,
    };
  });
}
