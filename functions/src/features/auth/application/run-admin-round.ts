import type { StoredRecord } from '../../../core/contract/stored-record.js';
import type { CleanupServices } from './clean-suspensions.js';
import { cleanSuspension } from './clean-suspensions.js';
import type { DistributionServices } from './distribute-announcements.js';
import { distributeAnnouncement } from './distribute-announcements.js';

/** One phase visits at most this many records. */
export const PAGE_LIMIT = 25;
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

export interface AdminPhaseLimits {
  /** Nothing new starts once it says no. */
  readonly isInTime: () => boolean;
  /**
   * Whether the next round starts again with a record that the time cut off,
   * instead of coming back to it after the others.
   */
  readonly staysOnUnfinished: boolean;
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
  const { clock } = services;
  const endsAt = clock().getTime() + BUDGET_MS;
  const limits = { isInTime: () => clock().getTime() < endsAt, staysOnUnfinished: false };
  const suspensions = await runSuspensionPhase(services, state, limits);
  const announcements = await runAnnouncementPhase(services, state, limits);
  return {
    ...suspensions,
    ...announcements,
    failedCount: suspensions.failedCount + announcements.failedCount,
  };
}

export async function runSuspensionPhase(
  services: CleanupServices,
  state: AdminRoundState,
  limits: AdminPhaseLimits,
): Promise<Pick<AdminRoundReport, 'cleanedCount' | 'staleCount' | 'failedCount'>> {
  const report = { cleanedCount: 0, staleCount: 0 };
  const failedCount = await visitPage(
    (...page) => services.store.pendingSuspensions(...page),
    state,
    'suspension',
    limits,
    async (record) => {
      const outcome = await cleanSuspension(services, record, limits.isInTime);
      report.cleanedCount += outcome === 'DONE' ? 1 : 0;
      report.staleCount += outcome === 'STALE' ? 1 : 0;
      return outcome !== 'PENDING';
    },
  );
  return { ...report, failedCount };
}

export async function runAnnouncementPhase(
  services: DistributionServices,
  state: AdminRoundState,
  limits: AdminPhaseLimits,
): Promise<Pick<AdminRoundReport, 'distributedCount' | 'notifiedCount' | 'failedCount'>> {
  const report = { distributedCount: 0, notifiedCount: 0 };
  const failedCount = await visitPage(
    (...page) => services.store.pendingAnnouncements(...page),
    state,
    'announcement',
    limits,
    async ({ id }) => {
      const { notifiedCount, isOpen } = await distributeAnnouncement(services, id, limits.isInTime);
      report.notifiedCount += notifiedCount;
      report.distributedCount += isOpen ? 0 : 1;
      return !isOpen;
    },
  );
  return { ...report, failedCount };
}

/** Visits one page, moves the cursor along, and gives how many records failed. */
async function visitPage(
  find: (previous: StoredRecord | null, limit: number) => Promise<readonly StoredRecord[]>,
  state: AdminRoundState,
  cursor: keyof AdminRoundState,
  { isInTime, staysOnUnfinished }: AdminPhaseLimits,
  work: (record: StoredRecord) => Promise<boolean>,
): Promise<number> {
  let failedCount = 0;
  const page = await find(state[cursor], PAGE_LIMIT);
  for (const record of page) {
    if (!isInTime()) {
      return failedCount;
    }
    try {
      const isFinished = await work(record);
      if (!isFinished && staysOnUnfinished && !isInTime()) {
        return failedCount;
      }
    } catch {
      failedCount += 1;
    }
    state[cursor] = record;
  }
  if (page.length < PAGE_LIMIT) {
    state[cursor] = null;
  }
  return failedCount;
}
