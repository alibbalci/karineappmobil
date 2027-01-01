import { onSchedule } from 'firebase-functions/scheduler';

import { maintenanceOptions } from '../../../core/contract/callable-options.js';
import type { MaintenanceCursors } from '../../../core/contract/maintenance-state.js';
import type {
  MaintenanceDependencies,
  MaintenanceRound,
} from '../../../core/contract/maintenance-worker.js';
import { runScheduled } from '../../../core/contract/maintenance-worker.js';
import type { CleanupServices } from '../application/clean-suspensions.js';
import type { DistributionServices } from '../application/distribute-announcements.js';
import { runAnnouncementPhase, runSuspensionPhase } from '../application/run-admin-round.js';

export type AdminWorkerServices = CleanupServices & DistributionServices;

/** The phases of the local administration worker in the same order. */
export function openAdminRound(
  services: AdminWorkerServices,
  { positions }: MaintenanceCursors,
): MaintenanceRound {
  const state = {
    suspension: positions['suspension'] ?? null,
    announcement: positions['announcement'] ?? null,
  };
  return {
    phases: [
      {
        untilMs: 45_000,
        run: async (isInTime) => {
          const report = await runSuspensionPhase(services, state, {
            isInTime,
            staysOnUnfinished: true,
          });
          return {
            failedCount: report.failedCount,
            isBacklog: state.suspension !== null,
            counts: {
              cleanedSuspensions: report.cleanedCount,
              staleSuspensions: report.staleCount,
            },
          };
        },
      },
      {
        untilMs: 75_000,
        run: async (isInTime) => {
          const report = await runAnnouncementPhase(services, state, {
            isInTime,
            staysOnUnfinished: true,
          });
          return {
            failedCount: report.failedCount,
            isBacklog: state.announcement !== null,
            counts: {
              distributedAnnouncements: report.distributedCount,
              notifications: report.notifiedCount,
            },
          };
        },
      },
    ],
    cursors: () => ({ positions: { ...state }, searches: [] }),
  };
}

/** The scheduled administration worker of the dev project; nothing else can start it. */
export function buildAdminWorker(
  dependencies: MaintenanceDependencies & {
    readonly adminServices: () => AdminWorkerServices;
  },
) {
  return onSchedule(maintenanceOptions, () =>
    runScheduled('admin', dependencies, (cursors) =>
      openAdminRound(dependencies.adminServices(), cursors),
    ),
  );
}
