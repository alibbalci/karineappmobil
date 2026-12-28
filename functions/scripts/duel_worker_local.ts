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
import { settleOverdueDuels } from '../src/features/duel/application/settle-overdue-duels.js';
import { createFirestoreDuelStore } from '../src/features/duel/data/firestore-duel-store.js';
import { enrollInternally } from '../src/features/league/application/enroll-member.js';
import { createFirestoreLeagueStore } from '../src/features/league/data/firestore-league-store.js';

const POLL_MS = 15_000;

/**
 * Settles overdue friendly and ranked duels in the local emulator and reminds
 * the players of duels in their last hour, every 15 seconds or only once with
 * `--once`. No cloud schedule exists for it yet;
 * without it every request still checks the deadlines itself. The league
 * worker does the same and more, so running that one alone is enough.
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
  const league = { store: createFirestoreLeagueStore(getFirestore(app), accounts), clock };
  const services = {
    store: createFirestoreDuelStore(getFirestore(app), accounts),
    clock,
    awardAchievements,
    enrollMember: (uid: string) => enrollInternally(league, uid),
  };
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
      const settled = await settleOverdueDuels(services);
      const reminded = await remindDeadlines(services, reminders);
      const failedCount = settled.failedCount + reminded.failedCount;
      const counts = {
        settled: settled.settledCount,
        reminders: reminded.remindedCount,
        failed: failedCount,
      };
      const line = Object.entries(counts).map(([name, count]) => `${name} ${String(count)}`);
      process.stdout.write(`duel_worker_local: ${line.join(', ')}\n`);
      if (isOnce && failedCount > 0) {
        process.exitCode = 1;
      }
    },
    POLL_MS,
    stop.signal,
  );
}

runWorker(process.argv.includes('--once')).catch((error: unknown) => {
  process.stderr.write(`duel_worker_local: ${error instanceof Error ? error.message : 'failed'}\n`);
  process.exitCode = 1;
});
