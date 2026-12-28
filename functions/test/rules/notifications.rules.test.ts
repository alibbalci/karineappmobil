import type { RulesTestContext, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, it } from 'vitest';

import { LOCAL_PROJECT_ID } from '../../src/core/auth/local-environment.js';
import { key } from '../../src/core/keys/key.js';
import { operationUuid, T0, T0_SEC } from '../fixtures/accounts.js';
import { duelUuid } from '../fixtures/duel.js';
import type { Documents } from '../fixtures/home.js';
import { ANNOUNCEMENT, announcement, notice, noticeIdOf } from '../fixtures/notifications.js';

const REPOSITORY = new URL('../../../', `file://${__dirname}/`);
const [OWNER, OTHER] = ['uid-A', 'uid-B'];
const same = (date: Date) => date;

const NOTIFICATION_DOCUMENTS: Documents = {
  ...notice(OWNER, 'DUEL_INVITE', duelUuid(1), T0, same),
  ...notice(OWNER, 'APP_ANNOUNCEMENT', ANNOUNCEMENT, T0, same),
  ...announcement(T0),
  [`api_operations/${key('api-operation', OWNER, operationUuid(1))}`]: {
    actorUserId: OWNER,
    status: 'PENDING',
  },
};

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
    await Promise.all(
      Object.entries(NOTIFICATION_DOCUMENTS).map(([path, fields]) =>
        database.doc(path).set(fields),
      ),
    );
  });
});

afterAll(async () => {
  await environment.clearFirestore();
  await environment.cleanup();
});

const signedIn = (uid: string) => (): RulesTestContext =>
  environment.authenticatedContext(uid, { email_verified: true, auth_time: T0_SEC });

// API-NOTIF-TC-002: only the callables show and change notifications.
describe.each([
  ['the owner', signedIn(OWNER)],
  ['another account', signedIn(OTHER)],
  ['a guest', () => environment.unauthenticatedContext()],
])('%s', (_name, contextOf) => {
  it('cannot read, list or write notification data directly', async () => {
    const database = contextOf().firestore();
    for (const path of Object.keys(NOTIFICATION_DOCUMENTS)) {
      const document = database.doc(path);
      await assertFails(document.get());
      await assertFails(document.parent.limit(1).get());
      await assertFails(document.set({ readAt: T0 }));
      await assertFails(document.update({ readAt: T0, status: 'PUBLISHED' }));
      await assertFails(document.delete());
    }
  });

  it('cannot query own notices, invent one or publish an announcement', async () => {
    const database = contextOf().firestore();
    for (const uid of [OWNER, OTHER]) {
      await assertFails(database.collection('notifications').where('userId', '==', uid).get());
      const invented = noticeIdOf(uid, 'TITLE_EARNED', 'HAKIM');
      await assertFails(database.doc(`notifications/${invented}`).set({ userId: uid }));
    }
    await assertFails(
      database.collection('announcements').where('status', '==', 'PUBLISHED').get(),
    );
    await assertFails(database.collection('announcements').add({ status: 'PUBLISHED' }));
  });
});
