import type { StoredRecord } from '../../../core/contract/stored-record.js';
import type { CleanupServices } from './clean-suspensions.js';
import { cleanSuspension } from './clean-suspensions.js';
import type { DistributionServices } from './distribute-announcements.js';
import { distributeAnnouncement } from './distribute-announcements.js';

const PAGE_LIMIT = 25;
/** A round may take 90 seconds; its last step still has to fit in. */
const BUDGET_MS = 75_000;

/**
 * Where the next round goes on. It only keeps a broken record from holding up
 * the others; losing it with a restart changes no result.
 */
export interface AdminRoundState {
  suspension: StoredRecord | null;
  announcement: StoredRecord | null;
}

export const newAdminRoundState = (): AdminRoundState => ({ suspension: null, announcement: null });

export interface AdminRoundReport {
  readonly cleanedCount: number;
  readonly staleCount: number;
  readonly distributedCount: number;
  readonly notifiedCount: number;
  readonly failedCount: number;
}

/**
 * One round of the administration worker: suspensions first, then
 * announcements. Every record is on its own, repeating it is safe, and two
 * workers at once give the same result. No callable can start it.
 */
export async function runAdminRound(
  services: CleanupServices & DistributionServices,
  state: AdminRoundState,
): Promise<AdminRoundReport> {
  const { store, clock } = services;
  const endsAt = clock().getTime() + BUDGET_MS;
  const isInTime = () => clock().getTime() < endsAt;
  const report = {
    cleanedCount: 0,
    staleCount: 0,
    distributedCount: 0,
    notifiedCount: 0,
    failedCount: 0,
  };
  const visit = async (
    find: (previous: StoredRecord | null, limit: number) => Promise<readonly StoredRecord[]>,
    previous: StoredRecord | null,
    work: (record: StoredRecord) => Promise<void>,
  ): Promise<StoredRecord | null> => {
    let last = previous;
    const page = await find(previous, PAGE_LIMIT);
    for (const record of page) {
      if (!isInTime()) {
        return last;
      }
      last = record;
      try {
        await work(record);
      } catch {
        report.failedCount += 1;
      }
    }
    return page.length < PAGE_LIMIT ? null : last;
  };

  state.suspension = await visit(
    (...page) => store.pendingSuspensions(...page),
    state.suspension,
    async (record) => {
      const outcome = await cleanSuspension(services, record, isInTime);
      report.cleanedCount += outcome === 'DONE' ? 1 : 0;
      report.staleCount += outcome === 'STALE' ? 1 : 0;
    },
  );
  state.announcement = await visit(
    (...page) => store.pendingAnnouncements(...page),
    state.announcement,
    async ({ id }) => {
      const { notifiedCount, isOpen } = await distributeAnnouncement(services, id, isInTime);
      report.notifiedCount += notifiedCount;
      report.distributedCount += isOpen ? 0 : 1;
    },
  );
  return report;
}
