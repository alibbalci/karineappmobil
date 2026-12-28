import type { RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, it } from 'vitest';

import { LOCAL_PROJECT_ID } from '../../src/core/auth/local-environment.js';
import { initialAdminDocuments } from '../../src/features/auth/domain/admin-creation.js';
import { completeRecords, profileInput, T0, T0_SEC } from '../fixtures/accounts.js';

const RULES = new URL('../../../firestore.rules', `file://${__dirname}/`);
const PRIVATE_PATHS = [
  'users/uid-ADMIN',
  'users/uid-USER',
  'public_profiles/uid-USER',
  'usernames/karine_test_001',
  'admin_audit_logs/log-1',
  'notifications/notification-1',
  'announcements/announcement-1',
  'account_deletions/uid-USER',
  'api_operations/operation-1',
];

let environment: RulesTestEnvironment;

beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId: LOCAL_PROJECT_ID,
    firestore: { host: '127.0.0.1', port: 8080, rules: await readFile(RULES, 'utf8') },
  });
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    const database = context.firestore();
    await Promise.all(PRIVATE_PATHS.map((path) => database.doc(path).set({ seeded: true })));
    const admin = initialAdminDocuments('uid-ADMIN', profileInput(1), T0);
    await database.doc('users/uid-ADMIN').set(admin.user);
    await database.doc('users/uid-USER').set(completeRecords('uid-USER', 2, T0).user);
    await database.doc('app_config/mobile').set({ configVersion: 1 });
  });
});

afterAll(async () => {
  await environment.clearFirestore();
  await environment.cleanup();
});

describe.each(['ADMIN', 'USER'])('a verified %s (SEC-ROLE-TC-006)', (caller) => {
  // Even a role claim opens nothing: admin work goes only through callables.
  const databaseOf = () =>
    environment
      .authenticatedContext(`uid-${caller}`, {
        email: `${caller.toLowerCase()}@example.test`,
        email_verified: true,
        auth_time: T0_SEC,
        role: 'APP_ADMIN',
      })
      .firestore();

  it('reads, lists and writes no raw document', async () => {
    const database = databaseOf();
    for (const path of PRIVATE_PATHS) {
      const document = database.doc(path);
      await assertFails(document.get());
      await assertFails(document.parent.limit(1).get());
      await assertFails(document.set({ role: 'APP_ADMIN' }));
      await assertFails(document.update({ status: 'ACTIVE' }));
      await assertFails(document.delete());
      await assertFails(document.parent.add({ uid: `uid-${caller}` }));
    }
  });

  it('only gets the start-up configuration', async () => {
    const config = databaseOf().doc('app_config/mobile');
    await assertSucceeds(config.get());
    await assertFails(config.parent.get());
    await assertFails(config.set({ configVersion: 2 }));
    await assertFails(config.update({ maintenanceEnabled: true }));
    await assertFails(config.delete());
  });
});
