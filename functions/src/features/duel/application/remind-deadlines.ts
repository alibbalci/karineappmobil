import { notificationIdOf } from '../../../core/contract/notification-record.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import { deadlineOf, isPast, settle } from '../domain/duel-board.js';
import { notificationWrite, REMINDER, reminderEventIdOf } from '../domain/duel-notification.js';
import { duelPath, toDuel } from '../domain/duel-record.js';
import type { DuelServices } from './duel-request.js';
import { readBoard, readHealths } from './load-duel.js';

const HOUR_MS = 3_600_000;
const PAGE_LIMIT = 100;
/** Bounds one round; the next one goes on behind the last duel. */
const PAGES_PER_ROUND = 10;

/** Where the next round over the ending duels goes on. */
export interface ReminderRoundState {
  position: StoredRecord | null;
}

export interface ReminderReport {
  readonly remindedCount: number;
  readonly failedCount: number;
}

/**
 * Reminds everyone who has not finished a duel in its last hour, once per
 * duel (PDD-11 11.2). Duels whose players already know are passed over, so
 * they never keep later ones waiting. It pushes nothing to a device. The
 * position never passes a duel that was not visited.
 */
export async function remindDeadlines(
  services: Pick<DuelServices, 'store' | 'clock'>,
  state: ReminderRoundState,
  isInTime: () => boolean = () => true,
): Promise<ReminderReport> {
  let remindedCount = 0;
  let failedCount = 0;
  for (let pages = 0; pages < PAGES_PER_ROUND && isInTime(); pages += 1) {
    const now = services.clock();
    const until = new Date(now.getTime() + HOUR_MS);
    const page = await services.store.activeEndingAfter(now, until, state.position, PAGE_LIMIT);
    for (const duel of page) {
      if (!isInTime()) {
        return { remindedCount, failedCount };
      }
      try {
        remindedCount += await remindDuel(services, duel.id);
      } catch {
        failedCount += 1;
      }
      state.position = duel;
    }
    if (page.length < PAGE_LIMIT) {
      state.position = null;
      break;
    }
  }
  return { remindedCount, failedCount };
}

/** Gives how many players got their reminder now; repeating it is safe. */
function remindDuel(
  { store, clock }: Pick<DuelServices, 'store' | 'clock'>,
  duelId: string,
): Promise<number> {
  return store.write(async (reader) => {
    const fields = await reader.document(duelPath(duelId));
    const duel = fields === null ? null : toDuel(duelId, fields);
    if (duel?.status !== 'ACTIVE') {
      return { writes: [], respond: () => 0 };
    }
    const healthOf = await readHealths(reader, duel, null);
    const board = await readBoard(reader, duel);
    const eventId = reminderEventIdOf(duelId);
    const known = await reader.byIds(
      'notifications',
      duel.participantIds.map((uid) => notificationIdOf(uid, eventId)),
    );
    const now = clock();
    // A last question that ran out, or withdrawn content, already ended it.
    const { duel: current, seats } = settle(board, now, healthOf);
    const deadline = deadlineOf(duel);
    const isLastHour =
      !isPast(deadline, now) && isPast(new Date(deadline.getTime() - HOUR_MS), now);
    const writes =
      isLastHour && current.status === 'ACTIVE'
        ? seats
            .filter(
              ({ participant: { userId, status } }) =>
                status !== 'COMPLETED' &&
                healthOf.get(userId) === 'ACTIVE' &&
                !known.has(notificationIdOf(userId, eventId)),
            )
            .map(({ participant: { userId } }) =>
              notificationWrite(duel, { type: REMINDER, userId, aboutUserId: null }, null, now),
            )
        : [];
    return { writes, respond: () => writes.length };
  });
}
