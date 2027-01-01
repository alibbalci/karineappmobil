import type { StoredRecord } from '../../../core/contract/stored-record.js';
import type { MatchServices, SearchState } from './match-ranked.js';
import { matchWaitingUser, refreshQueueEntry } from './match-ranked.js';

/** One round visits at most this many requests of each kind. */
export const BATCH_LIMIT = 100;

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

export interface QueueRoundLimits {
  /** Nothing new starts once it says no. */
  readonly isInTime?: () => boolean;
  /**
   * Most unfinished searches that are kept. With a limit every round goes on
   * with those first and then takes only as many new requests as still fit, so
   * none is dropped and none waits for ever.
   */
  readonly searches?: number;
}

/**
 * One round of the queue worker (PDD-11 7.5): ends old requests, follows the
 * tier of a new week and matches whoever still waits, longest first. The
 * position never passes a request that was not visited.
 */
export async function runRankedQueueRound(
  services: MatchServices,
  state: QueueRoundState,
  { isInTime = () => true, searches: searchLimit }: QueueRoundLimits = {},
): Promise<QueueReport> {
  const { store, clock } = services;
  const report = { expiredCount: 0, matchedCount: 0, failedCount: 0 };
  for (const uid of await store.expiredQueueUids(clock(), BATCH_LIMIT)) {
    if (!isInTime()) {
      return report;
    }
    try {
      if ((await refreshQueueEntry(services, uid)) === 'EXPIRED') {
        report.expiredCount += 1;
      }
    } catch {
      report.failedCount += 1;
    }
  }

  /** False when the time ran out before this request was done. */
  const visit = async (uid: string): Promise<boolean> => {
    if (!isInTime()) {
      return false;
    }
    const search = state.searches.get(uid) ?? null;
    state.searches.delete(uid);
    try {
      if ((await refreshQueueEntry(services, uid)) !== 'WAITING') {
        return true;
      }
      const outcome = await matchWaitingUser(services, uid, search, isInTime);
      if (outcome.isMatched) {
        report.matchedCount += 1;
        return true;
      }
      if (outcome.state !== null) {
        state.searches.set(uid, outcome.state);
      }
      return outcome.isStopped !== true;
    } catch {
      report.failedCount += 1;
      return true;
    }
  };

  const visited = new Set<string>();
  if (searchLimit !== undefined) {
    for (const uid of [...state.searches.keys()]) {
      if (!(await visit(uid))) {
        return report;
      }
      visited.add(uid);
    }
  }
  const free = (searchLimit ?? Infinity) - state.searches.size;
  const pageLimit = Math.min(BATCH_LIMIT, free);
  if (pageLimit <= 0 || !isInTime()) {
    return report;
  }
  const page = await store.queueAfter(state.position, pageLimit);
  for (const request of page) {
    if (!visited.has(request.id) && !(await visit(request.id))) {
      return report;
    }
    state.position = request;
  }
  if (page.length < pageLimit) {
    state.position = null;
  }
  return report;
}
