import type { StoredRecord } from '../../../core/contract/stored-record.js';
import { settleDuel } from './commit-duel.js';
import type { DuelServices } from './duel-request.js';

const BATCH_LIMIT = 100;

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
 * never stops the others; the next round takes what is left.
 */
export async function settleOverdueDuels(services: SettleServices): Promise<SettleReport> {
  return settleAll(services, await services.store.overdueDuelIds(services.clock(), BATCH_LIMIT));
}

/** Where the next round over the running ranked duels goes on. */
export interface VerdictRoundState {
  position: StoredRecord | null;
}

/**
 * Gives the ranked verdicts that waited for the league of a new week. They
 * may be due long before the duel's own deadline, so running ones are visited
 * in turn.
 */
export async function settleAwaitedVerdicts(
  services: SettleServices,
  state: VerdictRoundState,
): Promise<SettleReport> {
  const page = await services.store.activeRankedAfter(state.position, BATCH_LIMIT);
  state.position = page.length < BATCH_LIMIT ? null : (page.at(-1) ?? null);
  return settleAll(
    services,
    page.map(({ id }) => id),
  );
}

async function settleAll(
  services: SettleServices,
  duelIds: readonly string[],
): Promise<SettleReport> {
  let failedCount = 0;
  for (const duelId of duelIds) {
    try {
      const waiting = await settleDuel(services, duelId);
      for (const uid of waiting) {
        await services.enrollMember(uid);
      }
      if (waiting.length > 0) {
        await settleDuel(services, duelId);
      }
    } catch {
      failedCount += 1;
    }
  }
  return { settledCount: duelIds.length - failedCount, failedCount };
}
