import { signInAnonymously } from 'firebase/auth';
import { deleteApp } from 'firebase-admin/app';
import type { CollectionReference } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { seasonWeekAt } from '../../src/features/home/domain/league-standing.js';
import { operationUuid, profileInput } from '../fixtures/accounts.js';
import {
  adminApp,
  adminAuth,
  database,
  readyClient,
  refusal,
  request,
  signUp,
  TestClient,
} from '../fixtures/client.js';
import { resetEmulators } from '../fixtures/emulator.js';
import type { Documents, Fields } from '../fixtures/home.js';
import {
  appConfig,
  courseDocuments,
  groupDocuments,
  groupIdOf,
  invitation,
  notification,
  practiceSession,
  progress,
  progressPath,
  questionDocuments,
  season,
  versionIdOf,
} from '../fixtures/home.js';

const COURSE = 'anayasa-hukuku';
const HOUR_MS = 3_600_000;
const CONFIG = 'app_config/mobile';

const home = (client: TestClient, overrides: Fields = {}): Promise<unknown> =>
  client.call('getHomeOverview', { ...request(null, {}), ...overrides });

const homeData = async (client: TestClient): Promise<unknown> => {
  const response = await home(client);
  expect(response).toHaveProperty('data');
  return (response as { data: unknown }).data;
};

async function store(documents: Documents): Promise<void> {
  const batch = database.batch();
  for (const [path, fields] of Object.entries(documents)) {
    batch.set(database.doc(path), fields);
  }
  await batch.commit();
}

/** Every stored document of every collection, by path. */
async function allDocuments(collections?: CollectionReference[]): Promise<Record<string, unknown>> {
  const stored: Record<string, unknown> = {};
  for (const collection of collections ?? (await database.listCollections())) {
    for (const document of await collection.listDocuments()) {
      stored[document.path] = (await document.get()).data();
      Object.assign(stored, await allDocuments(await document.listCollections()));
    }
  }
  return stored;
}

const at = () => Timestamp.now();
const inHours = (hours: number) => Timestamp.fromMillis(Date.now() + hours * HOUR_MS);

function catalog(): Documents {
  const now = at();
  const documents = {
    ...courseDocuments('medeni-hukuk', 2, now),
    ...courseDocuments(COURSE, 1, now),
    ...courseDocuments('kapali-ders', 3, now, false),
  };
  for (let number = 1; number <= 4; number += 1) {
    Object.assign(documents, questionDocuments(COURSE, number, now));
  }
  return documents;
}

const pendingCard = {
  state: 'PENDING_MEMBERSHIP',
  leagueTier: 'SULH',
  seasonId: null,
  lp: null,
  rank: null,
  groupSize: null,
  promotionZone: null,
  incomingInviteCount: 0,
};

beforeEach(async () => {
  await resetEmulators();
  await store({ [CONFIG]: appConfig(at()) });
});
afterEach(() => TestClient.disposeAll());
afterAll(async () => {
  await resetEmulators();
  await deleteApp(adminApp);
});

describe('getHomeOverview data', () => {
  it('gives two accounts only their own values and writes nothing', async () => {
    const [ada, bora] = [await signUp(1), await signUp(2)];
    for (const [index, client] of [ada, bora].entries()) {
      const input = { ...profileInput(index + 1), firstName: index === 0 ? 'Ada' : 'Bora' };
      await client.createProfile(index + 1, input);
      await adminAuth.updateUser(client.user.uid, { emailVerified: true });
      await client.user.getIdToken(true);
    }
    const { uid } = ada.user;
    const now = at();
    await store({
      ...catalog(),
      [progressPath(uid, COURSE, 1)]: progress(2, now),
      [progressPath(uid, COURSE, 2)]: progress(0, now, 1),
      'practice_sessions/session-1': practiceSession(uid, COURSE, 3, now, {
        currentIndex: 2,
        correctCount: 1,
        wrongCount: 1,
      }),
      'notifications/1': notification(uid, inHours(1), now),
      'notifications/2': notification(uid, inHours(2), now),
      'notifications/read': notification(uid, inHours(1), now, now),
      'notifications/expired': notification(uid, inHours(-1), now),
      'duels/1': invitation(uid, inHours(1), now),
      'duels/2': invitation(uid, inHours(2), now),
      'duels/expired': invitation(uid, inHours(-1), now),
      'duels/outgoing': invitation(uid, inHours(1), now, { initiatorId: uid }),
    });
    await database.doc(`users/${uid}`).update({ activePracticeSessionId: 'session-1' });
    const before = await allDocuments();

    const adaResponse = await home(ada);
    expect(adaResponse).toEqual({
      contractVersion: 1,
      operationId: null,
      serverTime: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/) as unknown,
      data: {
        firstName: 'Ada',
        unreadNotificationCount: 2,
        activePractice: {
          sessionId: 'session-1',
          courseId: COURSE,
          topicId: null,
          actualCount: 3,
          excludedCount: 0,
          evaluatedCount: 3,
          answeredCount: 2,
          currentIndex: 2,
        },
        courses: [
          {
            courseId: COURSE,
            name: `Ders ${COURSE}`,
            displayOrder: 1,
            eligibleQuestionCount: 4,
            distinctAnsweredCount: 1,
            progressPercent: 25,
          },
          {
            courseId: 'medeni-hukuk',
            name: 'Ders medeni-hukuk',
            displayOrder: 2,
            eligibleQuestionCount: 0,
            distinctAnsweredCount: 0,
            progressPercent: 0,
          },
        ],
        leagueCard: { ...pendingCard, incomingInviteCount: 2 },
      },
    });
    expect(await homeData(bora)).toMatchObject({
      firstName: 'Bora',
      unreadNotificationCount: 0,
      activePractice: null,
      courses: [{ distinctAnsweredCount: 0 }, { distinctAnsweredCount: 0 }],
      leagueCard: pendingCard,
    });
    expect(await allDocuments()).toEqual(before);
  });

  it('reads an open league group and closes it with the season (API-HOME-TC-006)', async () => {
    const client = await readyClient(1);
    const { uid } = client.user;
    const now = at();
    const { seasonId, startsAt, endsAt } = seasonWeekAt(now.toDate());
    const path = `league_seasons/${seasonId}`;
    await store({
      [path]: season(Timestamp.fromDate(startsAt), Timestamp.fromDate(endsAt)),
    });
    expect(await homeData(client)).toMatchObject({ leagueCard: { ...pendingCard, seasonId } });

    const rivals = ['r1', 'r2', 'r3', 'r4', 'r5'].map((id, index) => ({
      uid: id,
      lp: index === 0 ? 9 : 0,
      lpReachedAt: now,
    }));
    await store(
      groupDocuments('SULH', [{ uid, lp: 7, lpReachedAt: now }, ...rivals], now, seasonId),
    );
    expect(await homeData(client)).toMatchObject({
      leagueCard: {
        state: 'READY',
        leagueTier: 'SULH',
        seasonId,
        lp: 7,
        rank: 2,
        groupSize: 6,
        promotionZone: 'IN_ZONE',
      },
    });

    await database.doc(`league_groups/${groupIdOf('SULH', seasonId)}`).update({ memberCount: 5 });
    expect(await home(client)).toEqual(refusal('INTERNAL_ERROR', 'internal'));
    await database.doc(path).update({ status: 'CLOSING' });
    expect(await homeData(client)).toMatchObject({ leagueCard: { ...pendingCard, seasonId } });
  });

  it('reads more than one page of records', async () => {
    const client = await readyClient(1);
    const now = at();
    const notifications = Object.fromEntries(
      Array.from({ length: 301 }, (_, index) => [
        `notifications/${String(index)}`,
        notification(client.user.uid, inHours(1), now),
      ]),
    );
    await store(notifications);
    expect(await homeData(client)).toMatchObject({ unreadNotificationCount: 301 });
  });

  it('shows no session when the pointer or the publication is broken', async () => {
    const client = await readyClient(1);
    const { uid } = client.user;
    const broken = refusal('INTERNAL_ERROR', 'internal');
    await store(catalog());
    await database.doc(`users/${uid}`).update({ activePracticeSessionId: 'session-1' });
    expect(await home(client)).toEqual(broken);
    const session = database.doc('practice_sessions/session-1');
    await session.set(practiceSession('someone-else', COURSE, 3, at()));
    expect(await home(client)).toEqual(broken);
    await session.set(practiceSession(uid, COURSE, 3, at()));
    expect(await homeData(client)).toMatchObject({ activePractice: { sessionId: 'session-1' } });
    await database.doc(`question_solutions/${versionIdOf(COURSE, 1)}`).delete();
    expect(await home(client)).toEqual(broken);
  });
});

describe('getHomeOverview access', () => {
  it('refuses callers that are not ready, before any data (PDD-06 3.4)', async () => {
    const anonymous = new TestClient();
    expect(await home(anonymous)).toEqual(refusal('AUTH_REQUIRED', 'unauthenticated'));
    await signInAnonymously(anonymous.auth);
    expect(await home(anonymous)).toEqual(refusal('SESSION_INVALID', 'unauthenticated'));

    const unverified = await signUp(1);
    const profileRequired = refusal('PROFILE_REQUIRED', 'failed-precondition');
    expect(await home(unverified)).toEqual(profileRequired);
    await unverified.createProfile(1);
    expect(await home(unverified)).toEqual(refusal('EMAIL_NOT_VERIFIED', 'permission-denied'));

    const client = await readyClient(2);
    const { uid } = client.user;
    const user = database.doc(`users/${uid}`);
    expect(await homeData(client)).toMatchObject({ firstName: 'Ada' });
    await user.update({ minAuthTimeSec: Math.floor(Date.now() / 1000) + 3600 });
    expect(await home(client)).toEqual(refusal('SESSION_INVALID', 'unauthenticated'));
    await user.update({ role: 'APP_ADMIN' });
    expect(await home(client)).toEqual(refusal('ROLE_NOT_ALLOWED', 'permission-denied'));
    await user.update({ status: 'SUSPENDED' });
    expect(await home(client)).toEqual(refusal('ACCOUNT_SUSPENDED', 'permission-denied'));
    await database.doc(`account_deletions/${uid}`).set({ status: 'PENDING' });
    expect(await home(client)).toEqual(refusal('ACCOUNT_DELETING', 'permission-denied'));
  });

  it('refuses forged and malformed requests', async () => {
    const client = await readyClient(1);
    const invalid = refusal('INVALID_INPUT', 'invalid-argument');
    for (const payload of [{ uid: 'uid-b' }, { role: 'APP_ADMIN' }, { score: 1 }]) {
      expect(await home(client, { payload })).toEqual(invalid);
    }
    expect(await home(client, { operationId: operationUuid(1) })).toEqual(invalid);
    expect(await home(client, { client: { platform: 'WEB', buildNumber: 1 } })).toEqual(invalid);
    expect(await home(client, { contractVersion: 2 })).toEqual(
      refusal('INVALID_CONTRACT_VERSION', 'invalid-argument'),
    );
  });

  it('applies the app configuration in the approved order', async () => {
    const client = await readyClient(1);
    const config = database.doc(CONFIG);
    await config.set(appConfig(at(), { androidMinBuild: 2, maintenanceEnabled: true }));
    const outdated = refusal('UPDATE_REQUIRED', 'failed-precondition');
    expect(await home(client)).toEqual(outdated);
    await database.doc(`users/${client.user.uid}`).update({ status: 'SUSPENDED' });
    expect(await home(client)).toEqual(refusal('ACCOUNT_SUSPENDED', 'permission-denied'));
    await database.doc(`users/${client.user.uid}`).update({ status: 'ACTIVE' });
    await config.update({ androidMinBuild: 1 });
    // Only reads, so running work can still be found (PDD-11 11.6).
    expect(await homeData(client)).toHaveProperty('activePractice', null);
    const unavailable = refusal('TEMPORARILY_UNAVAILABLE', 'unavailable');
    await config.update({ maintenanceEnabled: 'no' });
    expect(await home(client)).toEqual(unavailable);
    await config.delete();
    expect(await home(client)).toEqual(unavailable);
  });
});
