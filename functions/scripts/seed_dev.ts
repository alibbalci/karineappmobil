import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { DevCliArgumentError } from '../src/core/auth/dev-cli-environment.js';
import { DEV_PROJECT_ID, RuntimeEnvironmentError } from '../src/core/auth/runtime-environment.js';
import { runDevSeed, SeedError, seedDocuments } from './seed_dev_plan.js';

/**
 * Synthetic start data of the dev project. `--plan` only reads; `--apply`
 * needs the owner's separate approval. The credentials are the owner's own
 * `gcloud auth application-default login`.
 */
runDevSeed({
  environment: process.env,
  args: process.argv.slice(2),
  verifyCredentials: async () => {
    await applicationDefault().getAccessToken();
  },
  seed: (mode) =>
    seedDocuments(
      getFirestore(initializeApp({ credential: applicationDefault(), projectId: DEV_PROJECT_ID })),
      mode,
    ),
}).then(
  (message) => {
    process.stdout.write(`seed_dev: ${message}\n`);
  },
  (error: unknown) => {
    // Only these have fixed texts; a provider's could name the account.
    const isSafe =
      error instanceof SeedError ||
      error instanceof DevCliArgumentError ||
      error instanceof RuntimeEnvironmentError;
    process.stderr.write(`seed_dev: ${isSafe ? error.message : 'failed'}\n`);
    process.exitCode = 1;
  },
);
