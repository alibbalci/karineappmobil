import { createInterface } from 'node:readline/promises';

import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

import { DevCliArgumentError } from '../src/core/auth/dev-cli-environment.js';
import { DEV_PROJECT_ID, RuntimeEnvironmentError } from '../src/core/auth/runtime-environment.js';
import {
  DevAdminProvisionError,
  provisionDevAdmin,
} from '../src/features/auth/application/provision-dev-admin.js';
import { createLocalAdminProvisionStore } from '../src/features/auth/data/local-admin-provision-store.js';
import { readHiddenLine } from './hidden_input.js';

async function ask(prompt: string): Promise<string> {
  const terminal = createInterface({ input: process.stdin, output: process.stderr });
  try {
    return await terminal.question(prompt);
  } finally {
    terminal.close();
  }
}

/** One new administrator of the dev project, run by the owner in a terminal. */
provisionDevAdmin({
  environment: process.env,
  args: process.argv.slice(2),
  terminal: {
    isInteractive: process.stdin.isTTY && process.stderr.isTTY,
    ask,
    askHidden: readHiddenLine,
  },
  verifyCredentials: async () => {
    await applicationDefault().getAccessToken();
  },
  openStore: () => {
    const app = initializeApp({ credential: applicationDefault(), projectId: DEV_PROJECT_ID });
    return createLocalAdminProvisionStore(getAuth(app), getFirestore(app));
  },
}).then(
  () => {
    process.stdout.write(
      'provision_dev_admin: administrator created; the e-mail address still has to be verified\n',
    );
  },
  (error: unknown) => {
    const isSafe =
      error instanceof DevAdminProvisionError ||
      error instanceof DevCliArgumentError ||
      error instanceof RuntimeEnvironmentError;
    process.stderr.write(`provision_dev_admin: ${isSafe ? error.message : 'failed'}\n`);
    process.exitCode = 1;
  },
);
