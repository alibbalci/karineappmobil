import { randomInt, randomUUID } from 'node:crypto';

import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

import type { ReadAccountHealth } from '../src/core/auth/account-health.js';
import { assertLocalEnvironment, LOCAL_PROJECT_ID } from '../src/core/auth/local-environment.js';
import { runPolling } from '../src/core/contract/polling-loop.js';
import { awardAchievements } from '../src/features/achievements/application/award-achievements.js';
import {
  readAccountHealth,
  readReadyAccount,
} from '../src/features/auth/data/firestore-account-store.js';
import { remindDeadlines } from '../src/features/duel/application/remind-deadlines.js';
import {
  newQueueRoundState,
  runRankedQueueRound,
} from '../src/features/duel/application/run-ranked-queue.js';
import {
  settleAwaitedVerdicts,
  settleOverdueDuels,
} from '../src/features/duel/application/settle-overdue-duels.js';
import { createFirestoreDuelStore } from '../src/features/duel/data/firestore-duel-store.js';
import { closeDueSeasons } from '../src/features/league/application/close-seasons.js';
import { enrollInternally } from '../src/features/league/application/enroll-member.js';
import { createFirestoreLeagueStore } from '../src/features/league/data/firestore-league-store.js';

const POLL_MS = 15_000;

/**
 * The one worker that local development needs, every 15 seconds or only once
 * with `--once`: it closes ended weeks, settles overdue duels of both types,
 * gives ranked verdicts that waited for the league, reminds the players of
 * duels in their last hour, and matches the queue.
 * The order matters: a verdict and a match may need the week just closed.
 */
async function runWorker(isOnce: boolean): Promise<void> {
  assertLocalEnvironment(process.env);
  const app = initializeApp({ projectId: LOCAL_PROJECT_ID });
  const accounts = {
    readReadyAccount,
    readAccountHealth: (...target: Parameters<ReadAccountHealth>) =>
      readAccountHealth(getAuth(app), ...target),
  };
  const clock = () => new Date();
  const league = {
    store: createFirestoreLeagueStore(getFirestore(app), accounts),
    clock,
    awardAchievements,
  };
  const services = {
    store: createFirestoreDuelStore(getFirestore(app), accounts),
    clock,
    awardAchievements,
    enrollMember: (uid: string) => enrollInternally(league, uid),
    randomInt: (limit: number) => randomInt(limit),
    newDuelId: () => randomUUID(),
    reportEvent: (eventCode: string) => {
      process.stderr.write(`league_worker_local: ${eventCode}\n`);
    },
  };
  const queue = newQueueRoundState();
  const verdicts = { position: null };
  const reminders = { position: null };
  const stop = new AbortController();
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      stop.abort();
    });
  }
  if (isOnce) {
    stop.abort();
  }
  await runPolling(
    async () => {
      const seasons = await closeDueSeasons(league);
      const overdue = await settleOverdueDuels(services);
      const awaited = await settleAwaitedVerdicts(services, verdicts);
      const reminded = await remindDeadlines(services, reminders);
      const requests = await runRankedQueueRound(services, queue);
      const reports = [seasons, overdue, awaited, reminded, requests];
      const failedCount = reports.reduce((total, report) => total + report.failedCount, 0);
      const counts = {
        'closed seasons': seasons.closedSeasonCount,
        'closed groups': seasons.closedGroupCount,
        settled: overdue.settledCount,
        reminders: reminded.remindedCount,
        'expired requests': requests.expiredCount,
        matches: requests.matchedCount,
        failed: failedCount,
      };
      const line = Object.entries(counts).map(([name, count]) => `${name} ${String(count)}`);
      process.stdout.write(`league_worker_local: ${line.join(', ')}\n`);
      if (isOnce && failedCount > 0) {
        process.exitCode = 1;
      }
    },
    POLL_MS,
    stop.signal,
  );
}

runWorker(process.argv.includes('--once')).catch((error: unknown) => {
  process.stderr.write(
    `league_worker_local: ${error instanceof Error ? error.message : 'failed'}\n`,
  );
  process.exitCode = 1;
});
