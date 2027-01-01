import type { RulesTestContext, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, it } from 'vitest';

import { LOCAL_PROJECT_ID } from '../../src/core/auth/local-environment.js';
import { emptyState, stateFields } from '../../src/core/contract/maintenance-state.js';
import { initialAdminDocuments } from '../../src/features/auth/domain/admin-creation.js';
import { profileInput, T0, T0_SEC } from '../fixtures/accounts.js';
import { accountDocuments } from '../fixtures/duel.js';

const REPOSITORY = new URL('../../../', `file://${__dirname}/`);
const WORKERS = ['league', 'admin'] as const;

let environment: RulesTestEnvironment;

beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId: LOCAL_PROJECT_ID,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: await readFile(new URL('firestore.rules', REPOSITORY), 'utf8'),
    },
  });
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    const database = context.firestore();
    const documents = {
      ...accountDocuments('uid-user', 1, T0),
      'users/uid-admin': initialAdminDocuments('uid-admin', profileInput(900), T0).user,
    };
    await Promise.all([
      ...Object.entries(documents).map(([path, fields]) => database.doc(path).set({ ...fields })),
      ...WORKERS.map((worker) =>
        database.doc(`maintenance_workers/${worker}`).set({
          ...stateFields(worker, emptyState(worker), T0),
          updatedAt: T0,
        }),
      ),
    ]);
  });
});

afterAll(async () => {
  await environment.clearFirestore();
  await environment.cleanup();
});

const signedIn = (uid: string) => (): RulesTestContext =>
  environment.authenticatedContext(uid, { email_verified: true, auth_time: T0_SEC });

// CLOUD2-TC-008
describe.each([
  ['a guest', () => environment.unauthenticatedContext()],
  ['a user', signedIn('uid-user')],
  ['an administrator', signedIn('uid-admin')],
])('%s', (_name, contextOf) => {
  it('cannot read, list or write the state of a worker', async () => {
    const database = contextOf().firestore();
    for (const worker of WORKERS) {
      const document = database.doc(`maintenance_workers/${worker}`);
      await assertFails(document.get());
      await assertFails(document.set({ leaseId: null }));
      await assertFails(document.update({ leaseId: null }));
      await assertFails(document.delete());
    }
    const collection = database.collection('maintenance_workers');
    await assertFails(collection.get());
    await assertFails(collection.limit(1).get());
    await assertFails(collection.add({ leaseId: null }));
    await assertFails(collection.doc('other').get());
  });
});
