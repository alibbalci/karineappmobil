import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { assertLocalEnvironment, LOCAL_PROJECT_ID } from '../src/core/auth/local-environment.js';
import { awardAchievements } from '../src/features/achievements/application/award-achievements.js';
import { backfillAchievements } from '../src/features/achievements/application/backfill-achievements.js';
import { createFirestoreAchievementStore } from '../src/features/achievements/data/firestore-achievement-store.js';
import { readReadyAccount } from '../src/features/auth/data/firestore-account-store.js';

/** Gives accounts of the local emulator what their older results earned. */
async function runBackfill(): Promise<string> {
  assertLocalEnvironment(process.env);
  const database = getFirestore(initializeApp({ projectId: LOCAL_PROJECT_ID }));
  const { userCount, changedCount, failedCount } = await backfillAchievements({
    store: createFirestoreAchievementStore(database, readReadyAccount),
    clock: () => new Date(),
    awardAchievements,
  });
  if (failedCount > 0) {
    process.exitCode = 1;
  }
  return `users ${String(userCount)}, changed ${String(changedCount)}, failed ${String(failedCount)}`;
}

runBackfill().then(
  (message) => {
    process.stdout.write(`backfill_achievements_local: ${message}\n`);
  },
  (error: unknown) => {
    process.stderr.write(
      `backfill_achievements_local: ${error instanceof Error ? error.message : 'failed'}\n`,
    );
    process.exitCode = 1;
  },
);
