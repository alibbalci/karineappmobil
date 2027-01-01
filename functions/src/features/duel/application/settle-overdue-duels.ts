import type { StoredRecord } from '../../../core/contract/stored-record.js';
import { settleDuel } from './commit-duel.js';
import type { DuelServices } from './duel-request.js';

/** One round visits at most this many duels. */
export const BATCH_LIMIT = 100;

export interface SettleServices extends DuelServices {
  /** Gives an active user a place in this week's league, when that is open. */
  readonly enrollMember: (uid: string) => Promise<void>;
}

export interface SettleReport {
  readonly settledCount: number;
  readonly failedCount: number;
}

/**
 * One round of the internal worker: due invitations, due duels and timed out
 * questions (PDD-11 8.1). Every duel has its own transaction, so a broken one
 * never stops the others; the next round takes what is left. Nothing new
 * starts once `isInTime` says no.
 */
export async function settleOverdueDuels(
  services: SettleServices,
  isInTime: () => boolean = () => true,
): Promise<SettleReport> {
  const report = { settledCount: 0, failedCount: 0 };
  for (const duelId of await services.store.overdueDuelIds(services.clock(), BATCH_LIMIT)) {
    if (!isInTime()) {
      break;
    }
    report[await settleOne(services, duelId)] += 1;
  }
  return report;
}

/** Where the next round over the running ranked duels goes on. */
export interface VerdictRoundState {
  position: StoredRecord | null;
}

/**
 * Gives the ranked verdicts that waited for the league of a new week. They
 * may be due long before the duel's own deadline, so running ones are visited
 * in turn. The position never passes a duel that was not visited.
 */
export async function settleAwaitedVerdicts(
  services: SettleServices,
  state: VerdictRoundState,
  isInTime: () => boolean = () => true,
): Promise<SettleReport> {
  const report = { settledCount: 0, failedCount: 0 };
  const page = await services.store.activeRankedAfter(state.position, BATCH_LIMIT);
  for (const duel of page) {
    if (!isInTime()) {
      return report;
    }
    report[await settleOne(services, duel.id)] += 1;
    state.position = duel;
  }
  if (page.length < BATCH_LIMIT) {
    state.position = null;
  }
  return report;
}

async function settleOne(services: SettleServices, duelId: string): Promise<keyof SettleReport> {
  try {
    const waiting = await settleDuel(services, duelId);
    for (const uid of waiting) {
      await services.enrollMember(uid);
    }
    if (waiting.length > 0) {
      await settleDuel(services, duelId);
    }
    return 'settledCount';
  } catch {
    return 'failedCount';
  }
}
