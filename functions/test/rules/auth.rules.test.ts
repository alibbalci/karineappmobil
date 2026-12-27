import type { RulesTestContext, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, it } from 'vitest';

import { LOCAL_PROJECT_ID } from '../../src/core/auth/local-environment.js';
import { completeRecords, T0, T0_SEC } from '../fixtures/accounts.js';

const REPOSITORY = new URL('../../../', `file://${__dirname}/`);
const CALLERS = ['A', 'B', 'U', 'S', 'D', 'P', 'M', 'OLD', 'ANON'] as const;
type Caller = (typeof CALLERS)[number];

/** Every private document that belongs to FX-AUTH-A. */
const PRIVATE_PATHS = [
  'users/uid-A',
  'users/uid-A/devices/device-1',
  'public_profiles/uid-A',
  'usernames/karine_test_001',
  'user_statistics/uid-A',
  'user_statistics/uid-A/days/2026-01-15',
  'account_deletions/uid-A',
  'api_operations/operation-1',
  'app_config/internal',
  'app_config/mobile/history/1',
  'unknown_collection/1',
];

let environment: RulesTestEnvironment;

function contextOf(caller: Caller): RulesTestContext {
  if (caller === 'ANON') {
    return environment.unauthenticatedContext();
  }
  return environment.authenticatedContext(`uid-${caller}`, {
    email: `${caller.toLowerCase()}@example.test`,
    email_verified: caller !== 'U',
    auth_time: caller === 'OLD' ? T0_SEC - 1 : T0_SEC,
    // Client claims never open a document.
    ...(caller === 'M' && { role: 'APP_ADMIN' }),
  });
}

beforeAll(async () => {
  const [firestoreRules, storageRules] = await Promise.all(
    ['firestore.rules', 'storage.rules'].map((name) => readFile(new URL(name, REPOSITORY), 'utf8')),
  );
  environment = await initializeTestEnvironment({
    projectId: LOCAL_PROJECT_ID,
    firestore: { host: '127.0.0.1', port: 8080, rules: firestoreRules ?? '' },
    storage: { host: '127.0.0.1', port: 9199, rules: storageRules ?? '' },
  });
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    const database = context.firestore();
    await Promise.all(PRIVATE_PATHS.map((path) => database.doc(path).set({ seeded: true })));
    await database.doc('app_config/mobile').set({ configVersion: 1 });
    // FX-AUTH-P has no profile on purpose.
    const overrides: Partial<Record<Caller, object>> = {
      S: { status: 'SUSPENDED' },
      D: { status: 'DELETING' },
      M: { role: 'APP_ADMIN' },
      OLD: { minAuthTimeSec: T0_SEC },
    };
    await Promise.all(
      (['A', 'B', 'U', 'S', 'D', 'M', 'OLD'] as const).map((caller, index) =>
        database.doc(`users/uid-${caller}`).set({
          ...completeRecords(`uid-${caller}`, index + 1, T0).user,
          ...overrides[caller],
        }),
      ),
    );
    await context.storage().ref('avatars/uid-A/1.webp').putString('seeded');
  });
});

afterAll(async () => {
  await environment.clearFirestore();
  await environment.cleanup();
});

describe.each(CALLERS)('FX-AUTH-%s', (caller) => {
  it('reads only the single start-up document (SEC-RULES)', async () => {
    const database = contextOf(caller).firestore();
    await assertSucceeds(database.doc('app_config/mobile').get());
    await assertFails(database.collection('app_config').get());
    await assertFails(database.doc('app_config/mobile').set({ configVersion: 2 }));
    await assertFails(database.doc('app_config/mobile').update({ maintenanceEnabled: true }));
    await assertFails(database.doc('app_config/mobile').delete());
  });

  it('reads, lists and writes no private document (TC-AUTH-002)', async () => {
    const database = contextOf(caller).firestore();
    const own = [`users/uid-${caller}`, `public_profiles/uid-${caller}`];
    for (const path of [...PRIVATE_PATHS, ...own]) {
      const document = database.doc(path);
      await assertFails(document.get());
      await assertFails(document.set({ role: 'USER' }));
      await assertFails(document.update({ status: 'ACTIVE' }));
      await assertFails(document.delete());
      await assertFails(document.parent.limit(1).get());
      await assertFails(document.parent.add({ uid: `uid-${caller}` }));
    }
    await assertFails(database.collectionGroup('devices').get());
  });

  it('reads and writes no stored file', async () => {
    const storage = contextOf(caller).storage();
    for (const path of ['avatars/uid-A/1.webp', `avatars/uid-${caller}/2.webp`, 'any.txt']) {
      const file = storage.ref(path);
      await assertFails(file.getMetadata());
      await assertFails(file.putString('x').then());
      await assertFails(file.delete());
    }
    await assertFails(storage.ref('avatars').listAll());
  });
});
