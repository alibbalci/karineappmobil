import type { StoredRecord } from '../../../core/contract/stored-record.js';
import type { MatchServices, SearchState } from './match-ranked.js';
import { matchWaitingUser, refreshQueueEntry } from './match-ranked.js';

const BATCH_LIMIT = 100;

/**
 * Where the next round goes on. It only spreads the work fairly; losing it
 * with a restart changes no result.
 */
export interface QueueRoundState {
  position: StoredRecord | null;
  readonly searches: Map<string, SearchState>;
}

export const newQueueRoundState = (): QueueRoundState => ({ position: null, searches: new Map() });

export interface QueueReport {
  readonly expiredCount: number;
  readonly matchedCount: number;
  readonly failedCount: number;
}

/**
 * One round of the queue worker (PDD-11 7.5): ends old requests, follows the
 * tier of a new week and matches whoever still waits, longest first.
 */
export async function runRankedQueueRound(
  services: MatchServices,
  state: QueueRoundState,
): Promise<QueueReport> {
  const { store, clock } = services;
  const report = { expiredCount: 0, matchedCount: 0, failedCount: 0 };
  const attempt = async (work: () => Promise<void>) => {
    try {
      await work();
    } catch {
      report.failedCount += 1;
    }
  };
  for (const uid of await store.expiredQueueUids(clock(), BATCH_LIMIT)) {
    await attempt(async () => {
      if ((await refreshQueueEntry(services, uid)) === 'EXPIRED') {
        report.expiredCount += 1;
      }
    });
  }
  const page = await store.queueAfter(state.position, BATCH_LIMIT);
  state.position = page.length < BATCH_LIMIT ? null : (page.at(-1) ?? null);
  for (const { id: uid } of page) {
    await attempt(async () => {
      const search = state.searches.get(uid) ?? null;
      state.searches.delete(uid);
      if ((await refreshQueueEntry(services, uid)) !== 'WAITING') {
        return;
      }
      const outcome = await matchWaitingUser(services, uid, search);
      if (outcome.isMatched) {
        report.matchedCount += 1;
      } else if (outcome.state !== null) {
        state.searches.set(uid, outcome.state);
      }
    });
  }
  return report;
}
