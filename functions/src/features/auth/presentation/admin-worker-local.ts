import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

import type { ReadAccountHealth } from '../../../core/auth/account-health.js';
import { readAuthRecords } from '../../../core/auth/admin-identity-verifier.js';
import { assertLocalEnvironment, LOCAL_PROJECT_ID } from '../../../core/auth/local-environment.js';
import type { Suspension } from '../../../core/auth/suspension.js';
import { runPolling } from '../../../core/contract/polling-loop.js';
import { awardAchievements } from '../../achievements/application/award-achievements.js';
import { cancelSuspendedDuels } from '../../duel/application/cancel-suspended-duels.js';
import { createFirestoreDuelStore } from '../../duel/data/firestore-duel-store.js';
import { cancelSuspendedPractice } from '../../practice/application/cancel-suspended-practice.js';
import { createFirestorePracticeStore } from '../../practice/data/firestore-practice-store.js';
import { newAdminRoundState, runAdminRound } from '../application/run-admin-round.js';
import { readAccountHealth, readReadyAccount } from '../data/firestore-account-store.js';
import { createFirestoreAdminStore } from '../data/firestore-admin-store.js';

const POLL_MS = 15_000;

/**
 * Finishes accepted suspensions and distributes published announcements in
 * the local emulator, every 15 seconds or only once with `--once`. It is a
 * command, not a function: nothing exports it, and no cloud schedule exists.
 */
async function runWorker(isOnce: boolean): Promise<void> {
  assertLocalEnvironment(process.env);
  const app = initializeApp({ projectId: LOCAL_PROJECT_ID });
  const [auth, database] = [getAuth(app), getFirestore(app)];
  const clock = () => new Date();
  const accounts = {
    readReadyAccount,
    readAccountHealth: (...target: Parameters<ReadAccountHealth>) =>
      readAccountHealth(auth, ...target),
  };
  const practice = { store: createFirestorePracticeStore(database, readReadyAccount), clock };
  const duels = { store: createFirestoreDuelStore(database, accounts), clock, awardAchievements };
  const services = {
    store: createFirestoreAdminStore(database),
    clock,
    readAuthRecords: (uids: readonly string[]) => readAuthRecords(auth, uids),
    steps: [
      (suspension: Suspension) => cancelSuspendedPractice(practice, suspension),
      (suspension: Suspension, isInTime: () => boolean) =>
        cancelSuspendedDuels(duels, suspension, isInTime),
    ],
  };
  const state = newAdminRoundState();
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
      const report = await runAdminRound(services, state);
      const counts = {
        'finished suspensions': report.cleanedCount,
        'outdated suspensions': report.staleCount,
        'distributed announcements': report.distributedCount,
        notifications: report.notifiedCount,
        failed: report.failedCount,
      };
      const line = Object.entries(counts).map(([name, count]) => `${name} ${String(count)}`);
      process.stdout.write(`admin_worker_local: ${line.join(', ')}\n`);
      if (isOnce && report.failedCount > 0) {
        process.exitCode = 1;
      }
    },
    POLL_MS,
    stop.signal,
  );
}

runWorker(process.argv.includes('--once')).catch((error: unknown) => {
  process.stderr.write(
    `admin_worker_local: ${error instanceof Error ? error.message : 'failed'}\n`,
  );
  process.exitCode = 1;
});
