import { onSchedule } from 'firebase-functions/scheduler';

import { maintenanceOptions } from '../../../core/contract/callable-options.js';
import type { MaintenanceCursors } from '../../../core/contract/maintenance-state.js';
import { SEARCH_LIMIT } from '../../../core/contract/maintenance-state.js';
import type {
  MaintenanceDependencies,
  MaintenanceRound,
} from '../../../core/contract/maintenance-worker.js';
import { runScheduled } from '../../../core/contract/maintenance-worker.js';
import type { MatchServices } from '../../duel/application/match-ranked.js';
import { remindDeadlines } from '../../duel/application/remind-deadlines.js';
import {
  BATCH_LIMIT as QUEUE_LIMIT,
  runRankedQueueRound,
} from '../../duel/application/run-ranked-queue.js';
import type { SettleServices } from '../../duel/application/settle-overdue-duels.js';
import {
  BATCH_LIMIT as DUEL_LIMIT,
  settleAwaitedVerdicts,
  settleOverdueDuels,
} from '../../duel/application/settle-overdue-duels.js';
import { BATCH_LIMIT as GROUP_LIMIT, closeDueSeasons } from '../application/close-seasons.js';
import type { ClosingServices } from '../application/enroll-member.js';

export interface LeagueWorkerServices {
  readonly league: ClosingServices;
  readonly duels: MatchServices & SettleServices;
}

/**
 * The phases of the local league worker in the same order: a verdict and a
 * match may need the week that was just closed.
 */
export function openLeagueRound(
  { league, duels }: LeagueWorkerServices,
  { positions, searches }: MaintenanceCursors,
): MaintenanceRound {
  const verdicts = { position: positions['verdict'] ?? null };
  const reminders = { position: positions['reminder'] ?? null };
  const queue = {
    position: positions['queue'] ?? null,
    searches: new Map(
      searches.map(({ uid, previous, recentUid }) => [uid, { previous, recentUid }] as const),
    ),
  };
  return {
    phases: [
      {
        untilMs: 25_000,
        run: async (isInTime) => {
          const report = await closeDueSeasons(league, isInTime);
          const { closedSeasonCount, closedGroupCount, failedCount } = report;
          return {
            failedCount,
            isBacklog: closedGroupCount + failedCount >= GROUP_LIMIT,
            counts: { closedSeasons: closedSeasonCount, closedGroups: closedGroupCount },
          };
        },
      },
      {
        untilMs: 45_000,
        run: async (isInTime) => {
          const { settledCount, failedCount } = await settleOverdueDuels(duels, isInTime);
          return {
            failedCount,
            isBacklog: settledCount + failedCount >= DUEL_LIMIT,
            counts: { settledDuels: settledCount },
          };
        },
      },
      {
        untilMs: 55_000,
        run: async (isInTime) => {
          const report = await settleAwaitedVerdicts(duels, verdicts, isInTime);
          return {
            failedCount: report.failedCount,
            isBacklog: verdicts.position !== null,
            counts: { checkedVerdicts: report.settledCount },
          };
        },
      },
      {
        untilMs: 65_000,
        run: async (isInTime) => {
          const report = await remindDeadlines(duels, reminders, isInTime);
          return {
            failedCount: report.failedCount,
            isBacklog: reminders.position !== null,
            counts: { reminders: report.remindedCount },
          };
        },
      },
      {
        untilMs: 75_000,
        run: async (isInTime) => {
          const report = await runRankedQueueRound(duels, queue, {
            isInTime,
            searches: SEARCH_LIMIT,
          });
          const { expiredCount, matchedCount, failedCount } = report;
          return {
            failedCount,
            isBacklog:
              queue.position !== null || queue.searches.size > 0 || expiredCount >= QUEUE_LIMIT,
            counts: { expiredRequests: expiredCount, matches: matchedCount },
          };
        },
      },
    ],
    cursors: () => ({
      positions: {
        verdict: verdicts.position,
        reminder: reminders.position,
        queue: queue.position,
      },
      searches: [...queue.searches].map(([uid, search]) => ({ uid, ...search })),
    }),
  };
}

/** The scheduled league worker of the dev project; nothing else can start it. */
export function buildLeagueWorker(
  dependencies: MaintenanceDependencies & {
    readonly leagueServices: () => LeagueWorkerServices;
  },
) {
  return onSchedule(maintenanceOptions, () =>
    runScheduled('league', dependencies, (cursors) =>
      openLeagueRound(dependencies.leagueServices(), cursors),
    ),
  );
}
