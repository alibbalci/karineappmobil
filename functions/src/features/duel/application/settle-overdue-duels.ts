import { settleDuel } from './commit-duel.js';
import type { DuelServices } from './duel-request.js';

const BATCH_LIMIT = 100;

export interface SettleReport {
  readonly settledCount: number;
  readonly failedCount: number;
}

/**
 * One round of the internal worker: due invitations, due duels and timed out
 * questions (PDD-11 8.1). Every duel has its own transaction, so a broken one
 * never stops the others; the next round takes what is left.
 */
export async function settleOverdueDuels(services: DuelServices): Promise<SettleReport> {
  const duelIds = await services.store.overdueDuelIds(services.clock(), BATCH_LIMIT);
  let failedCount = 0;
  for (const duelId of duelIds) {
    try {
      await settleDuel(services, duelId);
    } catch {
      failedCount += 1;
    }
  }
  return { settledCount: duelIds.length - failedCount, failedCount };
}
