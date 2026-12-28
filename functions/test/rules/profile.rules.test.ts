import type { RulesTestContext, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, it } from 'vitest';

import { LOCAL_PROJECT_ID } from '../../src/core/auth/local-environment.js';
import { key } from '../../src/core/keys/key.js';
import { badgeDefinitions } from '../../src/features/achievements/domain/badge-catalog.js';
import { completeRecords, operationUuid, T0, T0_SEC } from '../fixtures/accounts.js';
import type { Documents } from '../fixtures/home.js';
import { awardNoticePath, awardPath, courseCounters, storedAward } from '../fixtures/profile.js';

const REPOSITORY = new URL('../../../', `file://${__dirname}/`);
const [OWNER, OTHER] = ['uid-A', 'uid-B'];
const { user, publicProfile, statistics } = completeRecords(OWNER, 1, T0);

/** Everything behind the profile and the awards of one user. */
const PROFILE_DOCUMENTS: Documents = {
  [`users/${OWNER}`]: user,
  [`public_profiles/${OWNER}`]: publicProfile,
  [`user_statistics/${OWNER}`]: statistics,
  ...courseCounters(OWNER, 'course', [1, 0, 0], T0),
  ...badgeDefinitions(T0),
  ...storedAward(OWNER, 'FIRST_FILE', T0),
  [awardNoticePath(OWNER, 'BADGE_EARNED', 'FIRST_FILE')]: { userId: OWNER, readAt: null },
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
      Object.entries(PROFILE_DOCUMENTS).map(([path, fields]) => database.doc(path).set(fields)),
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
  ['another account', signedIn(OTHER)],
  ['a guest', () => environment.unauthenticatedContext()],
])('%s', (_name, contextOf) => {
  it('cannot read, list or write profile data directly', async () => {
    const database = contextOf().firestore();
    for (const path of Object.keys(PROFILE_DOCUMENTS)) {
      const document = database.doc(path);
      await assertFails(document.get());
      await assertFails(document.parent.limit(1).get());
      await assertFails(document.set({ firstName: 'Yeni' }));
      await assertFails(document.update({ title: 'HAKIM', distinctCorrectCount: 1000 }));
      await assertFails(document.delete());
    }
  });

  it('cannot award itself or list awards', async () => {
    const database = contextOf().firestore();
    for (const uid of [OWNER, OTHER]) {
      await assertFails(
        database
          .doc(awardPath(uid, 'APPEAL_PATH'))
          .set({ userId: uid, badgeId: 'APPEAL_PATH', awardedAt: T0, sourceEventId: 'x' }),
      );
      await assertFails(database.collection('user_badges').where('userId', '==', uid).get());
    }
    await assertFails(database.collectionGroup('course_statistics').get());
  });
});
