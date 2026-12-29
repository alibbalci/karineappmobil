import type { Suspension } from '../../../core/auth/suspension.js';
import { CLEANUP_LIMIT, isStillSuspended } from '../../../core/auth/suspension.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import { toPracticeSession } from '../../../core/contract/practice-session-record.js';
import { requireThat } from '../../../core/contract/stored-record.js';
import { sessionPath } from './own-session.js';
import type { PracticeStore } from './practice-store.js';

/**
 * Cancels the unfinished practice of a suspended user. Locked answers and all
 * counters stay as they are (PDD-06 4.3). Gives how many sessions it ended,
 * or null when the suspension is not the current one any more.
 */
export function cancelSuspendedPractice(
  { store, clock }: { readonly store: PracticeStore; readonly clock: () => Date },
  suspension: Suspension,
): Promise<number | null> {
  const { uid } = suspension;
  return store.write(clock(), async (reader, at) => {
    const user = await reader.document(`users/${uid}`);
    if (!isStillSuspended(user, suspension)) {
      return { writes: [], result: null };
    }
    const sessions = await reader.activeSessions(uid, CLEANUP_LIMIT);
    const writes = sessions.map(({ id, fields }): DocumentWrite => {
      const { userId, status } = toPracticeSession(id, fields);
      requireThat(userId === uid && status === 'ACTIVE');
      return {
        kind: 'update',
        path: sessionPath(id),
        fields: {
          status: 'CANCELLED',
          cancellationReason: 'ACCOUNT_SUSPENDED',
          finishedAt: at,
          updatedAt: at,
        },
      };
    });
    if (sessions.some(({ id }) => id === user['activePracticeSessionId'])) {
      writes.push({
        kind: 'update',
        path: `users/${uid}`,
        fields: { activePracticeSessionId: null, updatedAt: at },
      });
    }
    return { writes, result: sessions.length };
  });
}
