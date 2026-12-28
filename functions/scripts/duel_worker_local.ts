import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

import { assertLocalEnvironment, LOCAL_PROJECT_ID } from '../src/core/auth/local-environment.js';
import {
  readAccountHealth,
  readReadyAccount,
} from '../src/features/auth/data/firestore-account-store.js';
import { settleOverdueDuels } from '../src/features/duel/application/settle-overdue-duels.js';
import { createFirestoreDuelStore } from '../src/features/duel/data/firestore-duel-store.js';

const POLL_MS = 15_000;

/**
 * Settles overdue duels in the local emulator, every 15 seconds or only once
 * with `--once`. A round never overlaps the next one. No cloud schedule exists
 * for it yet; without it every request still checks the deadlines itself.
 */
async function runWorker(isOnce: boolean): Promise<void> {
  assertLocalEnvironment(process.env);
  const app = initializeApp({ projectId: LOCAL_PROJECT_ID });
  const services = {
    store: createFirestoreDuelStore(getFirestore(app), {
      readReadyAccount,
      readAccountHealth: (...target) => readAccountHealth(getAuth(app), ...target),
    }),
    clock: () => new Date(),
  };
  const stop = new AbortController();
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      stop.abort();
    });
  }
  do {
    const { settledCount, failedCount } = await settleOverdueDuels(services);
    process.stdout.write(
      `duel_worker_local: settled ${String(settledCount)}, failed ${String(failedCount)}\n`,
    );
    if (isOnce && failedCount > 0) {
      process.exitCode = 1;
    }
  } while (!isOnce && (await pause(stop.signal)));
}

/** False when the worker should stop instead of polling again. */
function pause(signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const finish = (isDue: boolean) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      resolve(isDue);
    };
    const cancel = () => {
      finish(false);
    };
    const timer = setTimeout(() => {
      finish(true);
    }, POLL_MS);
    signal.addEventListener('abort', cancel);
  });
}

runWorker(process.argv.includes('--once')).catch((error: unknown) => {
  process.stderr.write(`duel_worker_local: ${error instanceof Error ? error.message : 'failed'}\n`);
  process.exitCode = 1;
});
