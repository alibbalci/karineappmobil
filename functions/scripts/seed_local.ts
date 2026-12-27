import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

import { assertLocalEnvironment, LOCAL_PROJECT_ID } from '../src/core/auth/local-environment.js';

/** Creates app_config/mobile in the local emulator, never overwriting it. */
async function seedLocal(): Promise<string> {
  assertLocalEnvironment(process.env);
  const database = getFirestore(initializeApp({ projectId: LOCAL_PROJECT_ID }));
  const reference = database.doc('app_config/mobile');
  return database.runTransaction(async (transaction) => {
    const existing = await transaction.get(reference);
    if (existing.exists) {
      return 'app_config/mobile exists, left unchanged';
    }
    transaction.create(reference, {
      androidMinBuild: 1,
      iosMinBuild: 1,
      maintenanceEnabled: false,
      maintenanceMessage: null,
      configVersion: 1,
      updatedAt: Timestamp.now(),
    });
    return 'app_config/mobile created';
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
