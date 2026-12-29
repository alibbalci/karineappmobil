import { signOut } from 'firebase/auth';
import { deleteApp } from 'firebase-admin/app';
import { Timestamp } from 'firebase-admin/firestore';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readAuthRecords } from '../../src/core/auth/admin-identity-verifier.js';
import type { Suspension } from '../../src/core/auth/suspension.js';
import { key } from '../../src/core/keys/key.js';
import type { AnnouncementsData } from '../../src/features/auth/application/manage-announcements.js';
import type { AuditLogsData } from '../../src/features/auth/application/get-admin-audit-logs.js';
import type { UsersData } from '../../src/features/auth/application/manage-users.js';
import {
  newAdminRoundState,
  runAdminRound,
} from '../../src/features/auth/application/run-admin-round.js';
import { readReadyAccount } from '../../src/features/auth/data/firestore-account-store.js';
import { createFirestoreAdminStore } from '../../src/features/auth/data/firestore-admin-store.js';
import type { AdminUserData } from '../../src/features/auth/domain/managed-user.js';
import { cancelSuspendedDuels } from '../../src/features/duel/application/cancel-suspended-duels.js';
import type { DuelStateData } from '../../src/features/duel/domain/duel-data.js';
import type { RankedQueueData } from '../../src/features/duel/domain/ranked-queue.js';
import { cancelSuspendedPractice } from '../../src/features/practice/application/cancel-suspended-practice.js';
import { createFirestorePracticeStore } from '../../src/features/practice/data/firestore-practice-store.js';
import { emailOf, operationUuid, profileInput } from '../fixtures/accounts.js';
import { adminClient, adminRequest, signIn } from '../fixtures/admin.js';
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
import { accountDocuments, DUEL_COURSE, duelCatalog } from '../fixtures/duel.js';
import { resetEmulators } from '../fixtures/emulator.js';
import { appConfig } from '../fixtures/home.js';
import {
  dataOf,
  ensure,
  join,
  nextOperation,
  queueStatus,
  read,
  servicesAt,
  solve,
  store,
} from '../fixtures/league_client.js';

const CONFIG = 'app_config/mobile';
const CONFLICT = refusal('OPERATION_CONFLICT', 'aborted');
const INVALID_STATE = refusal('INVALID_STATE', 'failed-precondition');
const INVALID_INPUT = refusal('INVALID_INPUT', 'invalid-argument');
const text = { title: 'Duyuru', body: 'Birinci satır\nİkinci satır' };

const ask = (client: TestClient, name: string, payload: unknown) =>
  client.call(name, adminRequest(payload));
const change = (
  client: TestClient,
  name: string,
  payload: unknown,
  operationId = nextOperation(),
) => client.call(name, { ...adminRequest(payload), operationId });
const statusChange = (userId: string, nextStatus: 'ACTIVE' | 'SUSPENDED') => ({
  userId,
  expectedStatus: nextStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
  nextStatus,
  reason: 'Kural ihlali',
});
const setStatus = (
  admin: TestClient,
  { user: { uid } }: TestClient,
  next: 'ACTIVE' | 'SUSPENDED',
  operationId = nextOperation(),
) => change(admin, 'adminSetUserStatus', statusChange(uid, next), operationId);
const configChange = (overrides: object = {}) => ({
  expectedConfigVersion: 1,
  androidMinBuild: 1,
  iosMinBuild: 1,
  maintenanceEnabled: true,
  maintenanceMessage: 'Kısa bakım',
  ...overrides,
});
const audits = async (admin: TestClient, targetType: string | null, targetId: string | null) =>
  dataOf<AuditLogsData>(
    await ask(admin, 'adminGetAuditLogs', { targetType, targetId, cursor: null }),
  ).items;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** One round of the worker, composed as in the local command. */
function round() {
  const clock = () => new Date();
  const practice = { store: createFirestorePracticeStore(database, readReadyAccount), clock };
  const { duel } = servicesAt(clock);
  return runAdminRound(
    {
      store: createFirestoreAdminStore(database),
      clock,
      readAuthRecords: (uids) => readAuthRecords(adminAuth, uids),
      steps: [
        (target: Suspension) => cancelSuspendedPractice(practice, target),
        (target: Suspension, isInTime: () => boolean) =>
          cancelSuspendedDuels(duel, target, isInTime),
      ],
    },
    newAdminRoundState(),
  );
}

async function publishedAnnouncement(admin: TestClient): Promise<string> {
  const { announcementId } = dataOf<{ announcementId: string }>(
    await change(admin, 'adminCreateAnnouncement', text),
  );
  dataOf(await change(admin, 'adminPublishAnnouncement', { announcementId }));
  return announcementId;
}

/** Everything stored, to prove that a refused request changed nothing. */
async function allDocuments(): Promise<Record<string, unknown>> {
  const collections = await database.listCollections();
  const snapshots = await Promise.all(collections.map((collection) => collection.get()));
  return Object.fromEntries(
    snapshots.flatMap(({ docs }) => docs.map((doc) => [doc.ref.path, doc.data()])),
  );
}

beforeEach(async () => {
  await resetEmulators();
  await store({ [CONFIG]: appConfig(Timestamp.now()), ...duelCatalog(Timestamp.now()) });
});

afterEach(async () => {
  await TestClient.disposeAll();
});

afterAll(async () => {
  await resetEmulators();
  await deleteApp(adminApp);
});

describe('access to every administration callable', () => {
  const ANNOUNCEMENT = operationUuid(1);
  const calls: readonly (readonly [string, unknown, boolean])[] = [
    ['adminGetUsers', { status: null, cursor: null }, false],
    ['adminGetUser', { userId: 'uid' }, false],
    ['adminSetUserStatus', statusChange('uid', 'SUSPENDED'), true],
    ['adminGetMobileConfig', {}, false],
    ['adminUpdateMobileConfig', configChange(), true],
    ['adminGetAnnouncements', { status: null, cursor: null }, false],
    ['adminCreateAnnouncement', text, true],
    ['adminPublishAnnouncement', { announcementId: ANNOUNCEMENT }, true],
    ['adminCancelAnnouncement', { announcementId: ANNOUNCEMENT, reason: 'x' }, true],
    ['adminGetAuditLogs', { targetType: null, targetId: null, cursor: null }, false],
  ];

  it('is refused to everyone else without any change', async () => {
    const [user, unverified, suspended] = await Promise.all([
      readyClient(1),
      adminClient(2, false),
      adminClient(3),
    ]);
    await adminAuth.setCustomUserClaims(user.user.uid, { role: 'APP_ADMIN' });
    await user.user.getIdToken(true);
    await database.doc(`users/${suspended.user.uid}`).update({ status: 'SUSPENDED' });
    const before = await allDocuments();
    for (const [client, expected] of [
      [new TestClient(), refusal('AUTH_REQUIRED', 'unauthenticated')],
      [user, refusal('ROLE_NOT_ALLOWED', 'permission-denied')],
      [unverified, refusal('EMAIL_NOT_VERIFIED', 'permission-denied')],
      [suspended, refusal('ACCOUNT_SUSPENDED', 'permission-denied')],
    ] as const) {
      for (const [name, payload, isMutation] of calls) {
        const answer = isMutation ? change(client, name, payload) : ask(client, name, payload);
        expect(await answer, name).toEqual(expected);
      }
    }
    expect(await allDocuments()).toEqual(before);
  });

  it('needs the WEB envelope and exactly the planned payload', async () => {
    const admin = await adminClient(1);
    const before = await allDocuments();
    for (const [name, payload, isMutation] of calls) {
      const operationId = isMutation ? nextOperation() : null;
      for (const data of [
        request(operationId, payload),
        { ...adminRequest(payload), operationId: isMutation ? null : nextOperation() },
        { ...adminRequest({ ...(payload as object), role: 'APP_ADMIN' }), operationId },
        { ...adminRequest({ ...(payload as object), actorUserId: 'uid' }), operationId },
      ]) {
        expect(await admin.call(name, data), name).toEqual(INVALID_INPUT);
      }
    }
    expect(await allDocuments()).toEqual(before);
  });
});

describe('users', () => {
  it('lists more than a page with equal times, filters and live addresses', async () => {
    const admin = await adminClient(1);
    const at = Timestamp.fromDate(new Date('2026-01-15T09:00:00.123Z'));
    const uids = Array.from({ length: 24 }, (_, index) => `uid-${String(index + 10)}`);
    await store(
      Object.assign(
        {},
        ...uids.map((uid, index) => accountDocuments(uid, index + 10, at)),
      ) as Record<string, Record<string, unknown>>,
    );
    await Promise.all(
      uids.slice(1).map((uid, index) => adminAuth.createUser({ uid, email: emailOf(index + 11) })),
    );
    await database.doc('users/uid-12').update({ status: 'DELETING' });
    await database.doc('users/uid-13').update({ status: 'SUSPENDED' });
    const page = async (status: string | null, cursor: string | null) =>
      dataOf<UsersData>(await ask(admin, 'adminGetUsers', { status, cursor }));

    const first = await page(null, null);
    const second = await page(null, first.nextCursor);
    expect([first.items.length, second.items.length, second.nextCursor]).toEqual([20, 5, null]);
    const all = [...first.items, ...second.items];
    expect(all.map(({ userId }) => userId)).toEqual([admin.user.uid, ...uids.toReversed()]);
    const byId = new Map(all.map((item) => [item.userId, item]));
    expect(byId.get('uid-11')).toEqual({
      userId: 'uid-11',
      ...profileInput(11),
      email: emailOf(11),
      role: 'USER',
      membershipPlan: 'FREE',
      status: 'ACTIVE',
      createdAt: '2026-01-15T09:00:00.123Z',
      updatedAt: '2026-01-15T09:00:00.123Z',
      transitionStatus: null,
    });
    // Without an Auth account there is no address, only the stored name.
    expect(byId.get('uid-10')).toMatchObject({ email: null, ...profileInput(10) });
    expect(byId.get('uid-12')).toMatchObject({
      status: 'DELETING',
      username: null,
      firstName: null,
      lastName: null,
      email: null,
    });

    const filtered = await page('ACTIVE', null);
    const rest = await page('ACTIVE', filtered.nextCursor);
    expect(filtered.items.length + rest.items.length).toBe(23);
    expect((await page('SUSPENDED', null)).items.map(({ userId }) => userId)).toEqual(['uid-13']);
    expect((await page('DELETING', null)).items.map(({ userId }) => userId)).toEqual(['uid-12']);
    for (const cursor of [filtered.nextCursor, 'x', `${first.nextCursor ?? ''}A`]) {
      expect(await ask(admin, 'adminGetUsers', { status: null, cursor })).toEqual(INVALID_INPUT);
    }
    expect(await ask(admin, 'adminGetUser', { userId: 'nobody' })).toEqual(
      refusal('RESOURCE_NOT_FOUND', 'not-found'),
    );
    expect(dataOf<AdminUserData>(await ask(admin, 'adminGetUser', { userId: 'uid-11' }))).toEqual(
      byId.get('uid-11'),
    );
  });

  it('suspends at once and, after the clean-up, restores for new sign-ins only', async () => {
    const [admin, a, b, c, d] = await Promise.all([
      adminClient(1),
      readyClient(1),
      readyClient(2),
      readyClient(3),
      readyClient(4),
    ]);
    const players = [a, b, c, d];
    for (const player of players) {
      dataOf(await ensure(player));
    }
    const uid = a.user.uid;
    const invite = async (from: TestClient, to: TestClient, index: number) =>
      dataOf<{ duelId: string }>(
        await from.call(
          'createDuelInvitation',
          request(nextOperation(), {
            opponentUserId: to.user.uid,
            opponentUsername: profileInput(index).username,
            courseId: DUEL_COURSE,
          }),
        ),
      ).duelId;
    const respond = async (client: TestClient, duelId: string) =>
      dataOf<DuelStateData>(
        await client.call(
          'respondToDuelInvitation',
          request(nextOperation(), { duelId, decision: 'ACCEPT' }),
        ),
      );
    // A finished duel first: its result has to survive the suspension.
    const finished = await invite(a, b, 2);
    await respond(b, finished);
    await solve(a, finished, 'AAAAA');
    await solve(b, finished, 'BBBBB');
    expect((await read(`duels/${finished}`))?.['status']).toBe('RESOLVED');
    const active = await invite(a, b, 2);
    await respond(b, active);
    await solve(a, active, 'A');
    const incoming = await invite(c, a, 1);
    const { sessionId } = dataOf<{ sessionId: string }>(
      await a.call(
        'startPracticeSession',
        request(nextOperation(), { courseId: DUEL_COURSE, topicId: null, requestedCount: 5 }),
      ),
    );
    expect(dataOf<RankedQueueData>(await join(a, DUEL_COURSE)).status).toBe('WAITING');
    await store({
      [`users/${uid}/device_tokens/phone`]: { enabled: true },
      'push_token_bindings/binding': { userId: uid },
    });
    const kept = async () =>
      Promise.all([
        ...players.map(({ user }) => read(`user_statistics/${user.uid}`)),
        read(`duels/${finished}`),
        read(`public_profiles/${uid}`),
      ]);
    const before = await kept();
    const noticeCount = async () => (await database.collection('notifications').get()).size;
    const noticesBefore = await noticeCount();

    // Two different requests at once: one is accepted, one audit entry exists.
    const [first, other] = [nextOperation(), nextOperation()];
    const answers = await Promise.all(
      [first, other, first].map((operation) => setStatus(admin, a, 'SUSPENDED', operation)),
    );
    const accepted = answers.filter((answer) => 'data' in (answer as object));
    expect(answers.filter((answer) => !('data' in (answer as object)))).toEqual(
      accepted.length === 2 ? [CONFLICT] : [CONFLICT, CONFLICT],
    );
    expect(accepted[0]).toMatchObject({
      data: { userId: uid, status: 'SUSPENDED', transitionStatus: 'PENDING' },
    });
    expect(await audits(admin, 'USER', uid)).toHaveLength(1);

    const suspended = refusal('ACCOUNT_SUSPENDED', 'permission-denied');
    expect(await join(a, DUEL_COURSE)).toEqual(suspended);
    expect(await a.call('getPracticeSession', request(null, { sessionId }))).toEqual(suspended);
    expect(await setStatus(admin, a, 'ACTIVE')).toEqual(INVALID_STATE);
    expect(await setStatus(admin, admin, 'SUSPENDED')).toEqual(
      refusal('ACCESS_DENIED', 'permission-denied'),
    );

    // Two workers at once do the same as one.
    const reports = await Promise.all([round(), round()]);
    expect(reports.map(({ failedCount }) => failedCount)).toEqual([0, 0]);
    for (const duelId of [active, incoming]) {
      expect(await read(`duels/${duelId}`)).toMatchObject({
        status: 'CANCELLED',
        cancellationReason: 'ACCOUNT_SUSPENDED',
        winnerId: null,
      });
    }
    expect(await read(`practice_sessions/${sessionId}`)).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: 'ACCOUNT_SUSPENDED',
    });
    expect(await read(`match_queue/${uid}`)).toMatchObject({ status: 'CANCELLED' });
    expect(await read(`users/${uid}`)).toMatchObject({
      status: 'SUSPENDED',
      activePracticeSessionId: null,
      activeRankedDuelId: null,
      activeFriendlyDuelIds: [],
    });
    expect(await read(`users/${b.user.uid}`)).toMatchObject({ activeFriendlyDuelIds: [] });
    expect(await read(`users/${uid}/device_tokens/phone`)).toMatchObject({ enabled: false });
    expect(await read('push_token_bindings/binding')).toBeUndefined();
    expect(await kept()).toEqual(before);
    expect(await noticeCount()).toBe(noticesBefore);
    // The opponent goes on: the duel is over and there is room for another.
    expect(dataOf(await b.call('getDuelState', request(null, { duelId: active })))).toMatchObject({
      duelStatus: 'CANCELLED',
    });
    dataOf(await join(b, DUEL_COURSE));
    expect(dataOf<RankedQueueData>(await queueStatus(b)).status).toBe('WAITING');

    expect(dataOf(await ask(admin, 'adminGetUser', { userId: uid }))).toMatchObject({
      status: 'SUSPENDED',
      transitionStatus: 'SUCCEEDED',
      email: emailOf(1),
    });
    const back = nextOperation();
    const restored = await setStatus(admin, a, 'ACTIVE', back);
    expect(dataOf(restored)).toMatchObject({ status: 'ACTIVE', transitionStatus: 'SUCCEEDED' });
    expect(dataOf(await setStatus(admin, a, 'ACTIVE', back))).toEqual(dataOf(restored));
    // A refreshed old session stays closed, only a new sign-in opens it.
    await a.user.getIdToken(true);
    expect(await join(a, DUEL_COURSE)).toEqual(refusal('SESSION_INVALID', 'unauthenticated'));
    await signOut(a.auth);
    await pause(2100);
    const again = await signIn(emailOf(1));
    expect(dataOf<RankedQueueData>(await queueStatus(again)).status).toBe('CANCELLED');
    expect((await read(`duels/${active}`))?.['status']).toBe('CANCELLED');
    expect((await audits(admin, 'USER', uid)).map(({ actionCode }) => actionCode)).toEqual([
      'RESTORE_USER',
      'SUSPEND_USER',
    ]);
    expect(await round()).toMatchObject({ cleanedCount: 0, staleCount: 0, failedCount: 0 });
  });
});

describe('mobile configuration', () => {
  it('changes one version at a time and reaches the mobile client', async () => {
    const [admin, second, user] = await Promise.all([
      adminClient(1),
      adminClient(2),
      readyClient(1),
    ]);
    const operation = nextOperation();
    const answers = await Promise.all([
      change(admin, 'adminUpdateMobileConfig', configChange(), operation),
      change(second, 'adminUpdateMobileConfig', configChange({ androidMinBuild: 2 })),
    ]);
    expect(answers.filter((answer) => 'data' in (answer as object))).toHaveLength(1);
    expect(answers).toContainEqual(CONFLICT);
    const current = dataOf(await ask(admin, 'adminGetMobileConfig', {}));
    expect(current).toMatchObject({ configVersion: 2, maintenanceEnabled: true });
    expect(await audits(admin, 'APP_CONFIG', 'mobile')).toMatchObject([
      { changes: { previous: { configVersion: 1 }, next: { configVersion: 2 } } },
    ]);
    // Maintenance stops the player and not the administrator.
    expect(await join(user, DUEL_COURSE)).toEqual(refusal('MAINTENANCE', 'failed-precondition'));
    const next = nextOperation();
    const open = configChange({
      expectedConfigVersion: 2,
      maintenanceEnabled: false,
      maintenanceMessage: ' ',
    });
    const opened = dataOf(await change(admin, 'adminUpdateMobileConfig', open, next));
    expect(opened).toMatchObject({ configVersion: 3, maintenanceMessage: null });
    dataOf(await ensure(user));
    expect(dataOf(await change(admin, 'adminUpdateMobileConfig', open, next))).toEqual(opened);
    expect(await change(admin, 'adminUpdateMobileConfig', open)).toEqual(CONFLICT);
    expect(await change(admin, 'adminUpdateMobileConfig', configChange(), next)).toEqual(
      refusal('OPERATION_ID_REUSED', 'failed-precondition'),
    );
    expect(await audits(admin, 'APP_CONFIG', 'mobile')).toHaveLength(2);
  });
});

describe('announcements', () => {
  it('reach every eligible user once, over a page border', async () => {
    const admin = await adminClient(1);
    const [a, b, unverified] = await Promise.all([readyClient(1), readyClient(2), signUp(3)]);
    dataOf(await unverified.createProfile(3, profileInput(3)));
    // Users without an Auth account fill the pages between the real ones.
    const at = Timestamp.fromDate(new Date('2026-01-15T09:00:00.000Z'));
    const fillers = Array.from({ length: 30 }, (_, index) =>
      accountDocuments(`!uid-${String(index)}`, index + 100, at),
    );
    await store(Object.assign({}, ...fillers) as Record<string, Record<string, unknown>>);

    const operation = nextOperation();
    const drafts = await Promise.all(
      [operation, operation].map((id) => change(admin, 'adminCreateAnnouncement', text, id)),
    );
    const { announcementId } = dataOf<{ announcementId: string }>(drafts[0]);
    expect(dataOf(drafts[1])).toEqual(dataOf(drafts[0]));
    const listed = dataOf<AnnouncementsData>(
      await ask(admin, 'adminGetAnnouncements', { status: 'DRAFT', cursor: null }),
    );
    expect(listed.items).toMatchObject([{ announcementId, ...text, distributionStatus: null }]);
    expect(await round()).toMatchObject({ distributedCount: 0, notifiedCount: 0 });

    dataOf(await change(admin, 'adminPublishAnnouncement', { announcementId }));
    const late = await readyClient(4);
    const reports = await Promise.all([round(), round()]);
    expect(reports.reduce((sum, { notifiedCount }) => sum + notifiedCount, 0)).toBe(2);
    expect(await round()).toMatchObject({ notifiedCount: 0 });
    const noticesOf = async (client: TestClient) =>
      dataOf<{ items: { notificationId: string; title: string }[] }>(
        await client.call('getNotifications', request(null, { cursor: null })),
      ).items;
    for (const client of [a, b]) {
      expect(await noticesOf(client)).toMatchObject([text]);
    }
    expect(await noticesOf(late)).toEqual([]);
    expect((await database.collection('notifications').get()).size).toBe(2);
    expect(await read(`announcements/${announcementId}`)).toMatchObject({
      distributionStatus: 'COMPLETED',
    });

    const target = async () =>
      dataOf(
        await a.call(
          'getNotificationTarget',
          request(null, { notificationId: (await noticesOf(a))[0]?.notificationId }),
        ),
      );
    expect(await target()).toMatchObject({ disposition: 'OPEN' });
    const cancel = { announcementId, reason: 'Yanlış metin' };
    dataOf(await change(admin, 'adminCancelAnnouncement', cancel));
    expect(await target()).toMatchObject({ disposition: 'UNAVAILABLE' });
    expect(await change(admin, 'adminCancelAnnouncement', cancel)).toEqual(INVALID_STATE);
    expect(
      (await audits(admin, 'ANNOUNCEMENT', announcementId)).map((log) => log.actionCode),
    ).toEqual(['CANCEL_ANNOUNCEMENT', 'PUBLISH_ANNOUNCEMENT', 'CREATE_ANNOUNCEMENT']);
  });

  it('are not distributed any more after a cancellation', async () => {
    const admin = await adminClient(1);
    await readyClient(1);
    const announcementId = await publishedAnnouncement(admin);
    dataOf(await change(admin, 'adminCancelAnnouncement', { announcementId, reason: 'x' }));
    expect(await round()).toMatchObject({ distributedCount: 0, notifiedCount: 0 });
    expect((await database.collection('notifications').get()).size).toBe(0);
    expect(await read(`announcements/${announcementId}`)).toMatchObject({
      status: 'CANCELLED',
      distributionStatus: 'CANCELLED',
    });
  });
});

describe('audit log', () => {
  it('pages newest first under every filter and has no private data', async () => {
    const admin = await adminClient(1);
    const user = await readyClient(1);
    dataOf(await setStatus(admin, user, 'SUSPENDED'));
    for (let index = 0; index < 11; index += 1) {
      await publishedAnnouncement(admin);
    }
    const page = async (filter: object, cursor: string | null) =>
      dataOf<AuditLogsData>(await ask(admin, 'adminGetAuditLogs', { ...filter, cursor }));
    const everything = { targetType: null, targetId: null };
    const first = await page(everything, null);
    const second = await page(everything, first.nextCursor);
    const logs = [...first.items, ...second.items];
    expect([first.items.length, second.items.length, second.nextCursor]).toEqual([20, 3, null]);
    expect(new Set(logs.map(({ logId }) => logId)).size).toBe(23);
    const times = logs.map(({ performedAt }) => performedAt);
    expect(times).toEqual(times.toSorted().toReversed());
    const announcements = { targetType: 'ANNOUNCEMENT', targetId: null };
    const some = await page(announcements, null);
    expect((await page(announcements, some.nextCursor)).items).toHaveLength(2);
    expect(await audits(admin, 'USER', user.user.uid)).toMatchObject([
      {
        logId: expect.stringMatching(/^[0-9a-f]{64}$/) as unknown,
        actorUserId: admin.user.uid,
        changes: { previousStatus: 'ACTIVE', nextStatus: 'SUSPENDED', reason: 'Kural ihlali' },
      },
    ]);
    expect(
      await ask(admin, 'adminGetAuditLogs', { ...everything, cursor: some.nextCursor }),
    ).toEqual(INVALID_INPUT);
    const [log] = logs;
    expect(log?.logId).toBe(key('admin-audit', admin.user.uid, log?.operationId ?? ''));
    expect(JSON.stringify(logs)).not.toMatch(/example\.test|karine_test|satır|token|password/i);
  });
});
