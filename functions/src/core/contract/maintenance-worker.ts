import type { MaintenanceStore } from './maintenance-lease.js';
import { acquireLease } from './maintenance-lease.js';
import type { MaintenanceCursors, MaintenanceErrorCode, WorkerName } from './maintenance-state.js';
import { cursorFields, MaintenanceStateError } from './maintenance-state.js';

/** From here on a round starts nothing new; the platform stops it at 90 seconds. */
export const SOFT_DEADLINE_MS = 75_000;
/** So many failed rounds in a row raise a warning; the work still goes on. */
export const WARNING_ATTEMPTS = 5;

export interface PhaseReport {
  readonly failedCount: number;
  /** Known work that is left for the next round. */
  readonly isBacklog: boolean;
  /** Fixed names and totals only. */
  readonly counts: Readonly<Record<string, number>>;
}

export interface MaintenancePhase {
  /**
   * The phase stops here, counted from the start of the round. Time that it
   * does not need goes to the later ones, so none of them is ever starved.
   */
  readonly untilMs: number;
  readonly run: (isInTime: () => boolean) => Promise<PhaseReport>;
}

/** The phases in their order, over the cursors of the last round. */
export interface MaintenanceRound {
  readonly phases: readonly MaintenancePhase[];
  cursors(): MaintenanceCursors;
}

export type MaintenanceResult =
  'SUCCEEDED' | 'FAILED' | 'BUSY' | 'LEASE_LOST' | 'STATE_INVALID' | 'UNAVAILABLE';

/** Holds no ID, content or provider text (PDD-06 10.5). */
export interface MaintenanceLogEntry {
  readonly worker: WorkerName;
  readonly result: MaintenanceResult;
  readonly errorCode: MaintenanceErrorCode | null;
  readonly attemptCount: number;
  readonly isBacklog: boolean;
  readonly counts: Readonly<Record<string, number>>;
}

export interface MaintenanceDependencies {
  /** Refuses every runtime but the dev project, before anything is opened. */
  readonly assertEnvironment: () => void;
  readonly clock: () => Date;
  readonly newLeaseId: () => string;
  /** Opened on first use, after the environment check. */
  readonly maintenanceStore: (worker: WorkerName) => MaintenanceStore;
  readonly log: (entry: MaintenanceLogEntry, isWarning: boolean) => void;
}

/** Makes the scheduled call fail with a fixed text. */
export class MaintenanceError extends Error {
  constructor(result: MaintenanceResult) {
    super(`MAINTENANCE_${result}`);
    this.name = 'MaintenanceError';
  }
}

/** The handler of a scheduled function: the check, one round, and its result. */
export async function runScheduled(
  worker: WorkerName,
  dependencies: MaintenanceDependencies,
  open: (cursors: MaintenanceCursors) => MaintenanceRound,
): Promise<void> {
  dependencies.assertEnvironment();
  const { result } = await runMaintenance(worker, dependencies, open);
  if (result !== 'SUCCEEDED' && result !== 'BUSY') {
    throw new MaintenanceError(result);
  }
}

/**
 * One bounded round of a worker. Only the owner of the lease works; a failed
 * phase never stops the later ones, and the next round goes on behind the last
 * checkpoint. Repeating any part of it has no second effect.
 */
export async function runMaintenance(
  worker: WorkerName,
  { clock, newLeaseId, maintenanceStore, log }: Omit<MaintenanceDependencies, 'assertEnvironment'>,
  open: (cursors: MaintenanceCursors) => MaintenanceRound,
): Promise<MaintenanceLogEntry> {
  const startedAt = clock().getTime();
  const counts: Record<string, number> = {};
  let errorCode: MaintenanceErrorCode | null = null;
  let isBacklog = false;
  const finish = (result: MaintenanceResult, attemptCount = 0): MaintenanceLogEntry => {
    const entry = { worker, result, errorCode, attemptCount, isBacklog, counts };
    const isBroken = ['STATE_INVALID', 'LEASE_LOST', 'UNAVAILABLE'].includes(result);
    log(entry, isBroken || attemptCount >= WARNING_ATTEMPTS);
    return entry;
  };

  try {
    const lease = await acquireLease(worker, maintenanceStore(worker), clock, newLeaseId);
    if (lease === null) {
      return finish('BUSY');
    }
    const round = open(lease.cursors);
    let saved = JSON.stringify(cursorFields(worker, lease.cursors));
    for (const { untilMs, run } of round.phases) {
      const endsAt = startedAt + Math.min(untilMs, SOFT_DEADLINE_MS);
      let isCut = false;
      const isInTime = () => {
        const isLeft = clock().getTime() < endsAt;
        isCut ||= !isLeft;
        return isLeft;
      };
      if (isInTime()) {
        try {
          const report = await run(isInTime);
          Object.assign(counts, report.counts);
          isBacklog ||= report.isBacklog;
          if (report.failedCount > 0) {
            errorCode ??= 'ITEM_FAILED';
            counts['failed'] = (counts['failed'] ?? 0) + report.failedCount;
          }
        } catch {
          errorCode = 'PHASE_FAILED';
        }
      }
      isBacklog ||= isCut;
      const cursors = round.cursors();
      const current = JSON.stringify(cursorFields(worker, cursors));
      if (current !== saved) {
        if (!(await lease.checkpoint(cursors))) {
          return finish('LEASE_LOST');
        }
        saved = current;
      }
    }
    const attemptCount = await lease.release(round.cursors(), errorCode);
    if (attemptCount === null) {
      return finish('LEASE_LOST');
    }
    return finish(errorCode === null ? 'SUCCEEDED' : 'FAILED', attemptCount);
  } catch (error) {
    // A provider's text could hold content, and the SDK would log it.
    return finish(error instanceof MaintenanceStateError ? 'STATE_INVALID' : 'UNAVAILABLE');
  }
}
