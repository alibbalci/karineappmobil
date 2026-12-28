import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

import {
  assertLocalEnvironment,
  EnvironmentError,
  LOCAL_PROJECT_ID,
} from '../src/core/auth/local-environment.js';
import { badgeDefinitions } from '../src/features/achievements/domain/badge-catalog.js';
import {
  AdminProvisionError,
  provisionLocalAdmin,
} from '../src/features/auth/application/provision-local-admin.js';
import { createLocalAdminProvisionStore } from '../src/features/auth/data/local-admin-provision-store.js';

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

/** One line without echo on a terminal, otherwise the whole pipe as one line. */
async function readPassword(): Promise<string> {
  if (!process.stdin.isTTY) {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) {
      chunks.push(chunk as Buffer);
    }
    const line = Buffer.concat(chunks)
      .toString('utf8')
      .replace(/\r?\n$/, '');
    // An empty password is refused by the caller's policy.
    return /[\r\n]/.test(line) ? '' : line;
  }
  process.stderr.write('Password (hidden): ');
  const silent = new Writable({
    write: (_chunk, _encoding, done) => {
      done();
    },
  });
  const terminal = createInterface({ input: process.stdin, output: silent, terminal: true });
  try {
    return await new Promise<string>((resolve) => {
      terminal.once('line', resolve);
      terminal.once('close', () => {
        resolve('');
      });
    });
  } finally {
    terminal.close();
    process.stderr.write('\n');
  }
}

/** `--admin`: creates one new administrator instead of the base documents. */
async function seedAdmin(args: readonly string[]): Promise<string> {
  try {
    const admin = await provisionLocalAdmin({
      environment: process.env,
      args,
      readPassword,
      openStore: () => {
        const app = initializeApp({ projectId: LOCAL_PROJECT_ID });
        return createLocalAdminProvisionStore(getAuth(app), getFirestore(app));
      },
    });
    return `admin created, ${JSON.stringify({ ...admin, status: 'ACTIVE' })}`;
  } catch (error) {
    // Only these two have fixed texts; anything else could repeat an input.
    const isSafe = error instanceof AdminProvisionError || error instanceof EnvironmentError;
    throw isSafe ? error : new Error('admin provisioning failed');
  }
}

const args = process.argv.slice(2);

(args.length === 0 ? seedLocal() : seedAdmin(args)).then(
  (message) => {
    process.stdout.write(`seed_local: ${message}\n`);
  },
  (error: unknown) => {
    process.stderr.write(`seed_local: ${error instanceof Error ? error.message : 'failed'}\n`);
    process.exitCode = 1;
  },
);
