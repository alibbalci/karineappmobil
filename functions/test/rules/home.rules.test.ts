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
import type { Documents } from '../fixtures/home.js';
import {
  appConfig,
  courseDocuments,
  groupDocuments,
  invitation,
  notification,
  practiceSession,
  progress,
  progressPath,
  questionDocuments,
  season,
  SEASON_ID,
} from '../fixtures/home.js';

const REPOSITORY = new URL('../../../', `file://${__dirname}/`);
const COURSE = 'anayasa-hukuku';
const OWNER = 'uid-A';

/** Everything `getHomeOverview` reads, owned by FX-AUTH-A. */
const HOME_DOCUMENTS: Documents = {
  [`users/${OWNER}`]: completeRecords(OWNER, 1, T0).user,
  [`public_profiles/${OWNER}`]: completeRecords(OWNER, 1, T0).publicProfile,
  ...courseDocuments(COURSE, 1, T0),
  ...questionDocuments(COURSE, 1, T0),
  [progressPath(OWNER, COURSE, 1)]: progress(1, T0),
  'practice_sessions/session-1': practiceSession(OWNER, COURSE, 1, T0),
  'duels/duel-1': invitation(OWNER, T0, T0),
  'notifications/notification-1': notification(OWNER, T0, T0),
  [`league_seasons/${SEASON_ID}`]: season(T0, T0),
  ...groupDocuments('SULH', [{ uid: OWNER, lp: 1, lpReachedAt: T0 }], T0),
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
    const documents = { ...HOME_DOCUMENTS, 'app_config/mobile': appConfig(T0) };
    await Promise.all(
      Object.entries(documents).map(([path, fields]) => database.doc(path).set(fields)),
    );
  });
});

afterAll(async () => {
  await environment.clearFirestore();
  await environment.cleanup();
});

const signedIn = (uid: string, verified: boolean) => (): RulesTestContext =>
  environment.authenticatedContext(uid, { email_verified: verified, auth_time: T0_SEC });

describe.each([
  ['FX-AUTH-A', signedIn(OWNER, true)],
  ['FX-AUTH-B', signedIn('uid-B', true)],
  ['FX-AUTH-U', signedIn('uid-U', false)],
  ['FX-AUTH-ANON', () => environment.unauthenticatedContext()],
])('%s', (_name, contextOf) => {
  it('gets the app configuration and nothing else around it', async () => {
    const database = contextOf().firestore();
    await assertSucceeds(database.doc('app_config/mobile').get());
    await assertFails(database.collection('app_config').get());
    await assertFails(database.doc('app_config/mobile').update({ androidMinBuild: 1 }));
  });

  it('cannot read, list or write home data directly (TC-HOME-015, SEC-RULES)', async () => {
    const database = contextOf().firestore();
    for (const path of Object.keys(HOME_DOCUMENTS)) {
      const document = database.doc(path);
      await assertFails(document.get());
      await assertFails(document.parent.limit(1).get());
      await assertFails(document.set({ lp: 99 }));
      await assertFails(document.update({ lp: 99 }));
      await assertFails(document.delete());
      await assertFails(document.parent.add({ userId: OWNER }));
    }
  });

  it('cannot list home data with an owner filter either', async () => {
    const database = contextOf().firestore();
    await assertFails(database.collection('courses').where('isActive', '==', true).get());
    await assertFails(database.collection('notifications').where('userId', '==', OWNER).get());
    await assertFails(
      database.collection('duels').where('participantIds', 'array-contains', OWNER).get(),
    );
    await assertFails(database.collection('league_memberships').where('userId', '==', OWNER).get());
    await assertFails(database.collectionGroup('question_progress').get());
  });
});
