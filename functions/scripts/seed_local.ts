import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

import { assertLocalEnvironment, LOCAL_PROJECT_ID } from '../src/core/auth/local-environment.js';
import { badgeDefinitions } from '../src/features/achievements/domain/badge-catalog.js';

/** What every local flow needs: the app configuration and the badge catalogue. */
const baseDocuments = (now: Timestamp) => ({
  'app_config/mobile': {
    androidMinBuild: 1,
    iosMinBuild: 1,
    maintenanceEnabled: false,
    maintenanceMessage: null,
    configVersion: 1,
    updatedAt: now,
  },
  ...badgeDefinitions(now),
});

/** Creates the missing documents in the local emulator, never overwriting one. */
async function seedLocal(): Promise<string> {
  assertLocalEnvironment(process.env);
  const database = getFirestore(initializeApp({ projectId: LOCAL_PROJECT_ID }));
  return database.runTransaction(async (transaction) => {
    const documents = Object.entries(baseDocuments(Timestamp.now())).map(([path, fields]) => ({
      reference: database.doc(path),
      fields,
    }));
    const stored = await transaction.getAll(...documents.map(({ reference }) => reference));
    const missing = documents.filter((_, index) => stored[index]?.exists === false);
    for (const { reference, fields } of missing) {
      transaction.create(reference, fields);
    }
    const existingCount = documents.length - missing.length;
    return `${String(missing.length)} created, ${String(existingCount)} left unchanged`;
  });
}

seedLocal().then(
  (message) => {
    process.stdout.write(`seed_local: ${message}\n`);
  },
  (error: unknown) => {
    process.stderr.write(`seed_local: ${error instanceof Error ? error.message : 'failed'}\n`);
    process.exitCode = 1;
  },
);
