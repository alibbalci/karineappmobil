import type { RulesTestContext, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, it } from 'vitest';

import { LOCAL_PROJECT_ID } from '../../src/core/auth/local-environment.js';
import { key } from '../../src/core/keys/key.js';
import { completeRecords, operationUuid, T0, T0_SEC } from '../fixtures/accounts.js';
import type { Documents } from '../fixtures/home.js';
import { questionDocuments, topicIdOf } from '../fixtures/home.js';
import { COURSE_A, finishedSession, progressOf } from '../fixtures/practice.js';

const REPOSITORY = new URL('../../../', `file://${__dirname}/`);
const OWNER = 'uid-A';
const SESSION = '20000000-0000-4000-8000-000000000001';

/** Everything the practice callables write or read, owned by FX-AUTH-A. */
const PRACTICE_DOCUMENTS: Documents = {
  ...questionDocuments(COURSE_A, 1, T0, topicIdOf(COURSE_A)),
  ...finishedSession(OWNER, SESSION, [1], T0),
  ...progressOf(1, 1, T0, OWNER),
  [`user_statistics/${OWNER}`]: completeRecords(OWNER, 1, T0).statistics,
  [`users/${OWNER}/course_statistics/${COURSE_A}`]: { correctCount: 0 },
  [`users/${OWNER}/daily_activity/2026-01-15`]: { practiceAnsweredCount: 1 },
  [`api_operations/${key('api-operation', OWNER, operationUuid(1))}`]: { actorUserId: OWNER },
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
      Object.entries(PRACTICE_DOCUMENTS).map(([path, fields]) => database.doc(path).set(fields)),
    );
  });
});

afterAll(async () => {
  await environment.clearFirestore();
  await environment.cleanup();
});

const signedIn = (uid: string) => (): RulesTestContext =>
  environment.authenticatedContext(uid, { email_verified: true, auth_time: T0_SEC });

describe.each([
  ['the owner', signedIn(OWNER)],
  ['another account', signedIn('uid-B')],
  ['a guest', () => environment.unauthenticatedContext()],
])('%s', (_name, contextOf) => {
  it('cannot read, list or write practice data directly', async () => {
    const database = contextOf().firestore();
    for (const path of Object.keys(PRACTICE_DOCUMENTS)) {
      const document = database.doc(path);
      await assertFails(document.get());
      await assertFails(document.parent.limit(1).get());
      await assertFails(document.set({ correctCount: 99 }));
      await assertFails(document.update({ correctCount: 99 }));
      await assertFails(document.delete());
      await assertFails(document.parent.add({ userId: OWNER }));
    }
  });

  it('cannot list practice data with an owner filter either', async () => {
    const database = contextOf().firestore();
    for (const [collection, field] of [
      ['practice_sessions', 'userId'],
      ['practice_answers', 'userId'],
      ['api_operations', 'actorUserId'],
    ] as const) {
      await assertFails(database.collection(collection).where(field, '==', OWNER).get());
    }
    for (const group of ['question_progress', 'course_statistics', 'daily_activity']) {
      await assertFails(database.collectionGroup(group).get());
    }
  });
});
