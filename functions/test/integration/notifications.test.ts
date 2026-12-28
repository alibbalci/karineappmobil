import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { deleteApp } from 'firebase-admin/app';
import { Timestamp } from 'firebase-admin/firestore';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { NotificationType } from '../../src/core/contract/notification-record.js';
import { notificationPath, RETENTION_MS } from '../../src/core/contract/notification-record.js';
import { remindDeadlines } from '../../src/features/duel/application/remind-deadlines.js';
import type { DuelLobbyItemData } from '../../src/features/duel/domain/duel-data.js';
import type { HomeOverviewData } from '../../src/features/home/domain/home-overview.js';
import type {
  NotificationsData,
  NotificationTargetData,
  ReadAllData,
  ReadNotificationData,
  UnreadCountData,
} from '../../src/features/notifications/domain/notification-data.js';
import { profileInput } from '../fixtures/accounts.js';
import {
  adminApp,
  database,
  readyClient,
  refusal,
  request,
  signUp,
  TestClient,
} from '../fixtures/client.js';
import { DUEL_COURSE, duelCatalog, duelUuid } from '../fixtures/duel.js';
import { resetEmulators } from '../fixtures/emulator.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { appConfig } from '../fixtures/home.js';
import {
  count,
  dataOf,
  home,
  nextOperation,
  read,
  servicesAt,
  solve,
  store,
} from '../fixtures/league_client.js';
import {
  ANNOUNCEMENT,
  announcement,
  notice as storedNotice,
  noticeIdOf,
} from '../fixtures/notifications.js';

const CONFIG = 'app_config/mobile';
const HOUR_MS = 3_600_000;
const notFound = refusal('RESOURCE_NOT_FOUND', 'not-found');
const uidOf = ({ user }: TestClient) => user.uid;
const timeOf = (date: Date) => Timestamp.fromDate(date);
const ago = (milliseconds: number) => new Date(Date.now() - milliseconds);

const list = (client: TestClient, cursor: string | null = null) =>
  client.call('getNotifications', request(null, { cursor }));
const unread = (client: TestClient) => client.call('getNotificationUnreadCount', request(null, {}));
const mark = (client: TestClient, notificationId: string, operation = nextOperation()) =>
  client.call('markNotificationRead', request(operation, { notificationId }));
const markAll = (client: TestClient, operation = nextOperation()) =>
  client.call('markAllNotificationsRead', request(operation, {}));
const target = (client: TestClient, notificationId: string) =>
  client.call('getNotificationTarget', request(null, { notificationId }));

const pageOf = async (client: TestClient, cursor: string | null = null) =>
  dataOf<NotificationsData>(await list(client, cursor));
const unreadOf = async (client: TestClient) =>
  dataOf<UnreadCountData>(await unread(client)).unreadCount;
const homeUnreadOf = async (client: TestClient) =>
  dataOf<HomeOverviewData>(await home(client)).unreadNotificationCount;

const notice = (
  client: TestClient,
  type: NotificationType,
  id: string,
  at = ago(1000),
  overrides: Fields = {},
) => storedNotice(uidOf(client), type, id, at, timeOf, overrides);
const badges = (client: TestClient, size: number, at: (index: number) => Date): Documents =>
  Object.assign(
    {},
    ...Array.from({ length: size }, (_, index) =>
      notice(client, 'BADGE_EARNED', `B${String(index)}`, at(index)),
    ),
  ) as Documents;

/** An invitation through the real callable; gives its duel. */
const invite = async (sender: TestClient, recipient: TestClient, index: number) =>
  dataOf<DuelLobbyItemData>(
    await sender.call(
      'createDuelInvitation',
      request(nextOperation(), {
        opponentUserId: uidOf(recipient),
        opponentUsername: profileInput(index).username,
        courseId: DUEL_COURSE,
      }),
    ),
  ).duelId;
const respond = async (client: TestClient, duelId: string, decision = 'ACCEPT') =>
  dataOf(
    await client.call('respondToDuelInvitation', request(nextOperation(), { duelId, decision })),
  );

beforeEach(async () => {
  await resetEmulators();
  const at = Timestamp.now();
  await store({ [CONFIG]: appConfig(at), ...duelCatalog(at) });
});

afterEach(async () => {
  await TestClient.disposeAll();
});

afterAll(async () => {
  await resetEmulators();
  await deleteApp(adminApp);
});

describe('real events', () => {
  // TC-NOTIF-001/003/007/008, API-NOTIF-TC-001/004/007
  it('shows an invitation, reads it once and follows the duel to its end', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const duelId = await invite(a, b, 2);
    const inviteId = noticeIdOf(uidOf(b), 'DUEL_INVITE', duelId);
    const page = await pageOf(b);
    expect(page).toMatchObject({ nextCursor: null, unreadCount: 1 });
    expect(page.items).toMatchObject([
      { notificationId: inviteId, type: 'DUEL_INVITE', targetId: duelId, readAt: null },
    ]);
    expect(await homeUnreadOf(b)).toBe(1);
    expect(await pageOf(a)).toMatchObject({ items: [], unreadCount: 0 });
    for (const response of [mark(a, inviteId), target(a, inviteId)]) {
      expect(await response).toEqual(notFound);
    }
    expect(await list(a, inviteId)).toEqual(refusal('INVALID_INPUT', 'invalid-argument'));

    // Two devices at once, then a repetition: one reading time.
    const operation = nextOperation();
    const results = await Promise.all([mark(b, inviteId, operation), mark(b, inviteId)]);
    results.push(await mark(b, inviteId, operation));
    const times = results.map((response) => dataOf<ReadNotificationData>(response));
    expect(new Set(times.map(({ readAt }) => readAt)).size).toBe(1);
    expect(times.at(-1)).toMatchObject({ notificationId: inviteId, unreadCount: 0 });
    expect([await unreadOf(b), await homeUnreadOf(b)]).toEqual([0, 0]);

    const open = { targetType: 'DUEL', targetId: duelId, disposition: 'OPEN', messageCode: null };
    expect(dataOf(await target(b, inviteId))).toEqual(open);
    await respond(b, duelId);
    expect(dataOf(await target(b, inviteId))).toEqual(open);
    await Promise.all([solve(a, duelId, 'AAAAA'), solve(b, duelId, 'BBBBB')]);
    const resultId = noticeIdOf(uidOf(b), 'DUEL_RESULT', duelId);
    expect(dataOf(await target(b, resultId))).toEqual(open);
    expect((await pageOf(b)).items.map(({ type }) => type)).toEqual(['DUEL_RESULT', 'DUEL_INVITE']);
  }, 90_000);

  // TC-NOTIF-009, API-NOTIF-TC-008
  it('leads an expired invitation to the lobby before and after the worker', async () => {
    const [a, b, c] = await Promise.all([readyClient(1), readyClient(2), readyClient(3)]);
    const [expired, rejected] = [await invite(a, b, 2), await invite(b, c, 3)];
    await respond(c, rejected, 'REJECT');
    await database.doc(`duels/${expired}`).update({ invitationExpiresAt: Timestamp.now() });
    const inviteId = noticeIdOf(uidOf(b), 'DUEL_INVITE', expired);
    const fallback = {
      targetType: 'DUEL',
      targetId: expired,
      disposition: 'LOBBY_FALLBACK',
      messageCode: 'DUEL_INVITE_EXPIRED',
    };
    expect(dataOf(await target(b, inviteId))).toEqual(fallback);
    const { stdout } = await promisify(execFile)(
      'npm',
      ['run', '--silent', 'worker:duel:local', '--', '--once'],
      { env: process.env },
    );
    expect(stdout).toContain('settled 1, reminders 0, failed 0');
    expect(dataOf(await target(b, inviteId))).toEqual(fallback);
    const rejectedId = noticeIdOf(uidOf(b), 'DUEL_INVITE_REJECTED', rejected);
    expect(dataOf(await target(b, rejectedId))).toEqual({
      targetType: 'DUEL',
      targetId: null,
      disposition: 'UNAVAILABLE',
      messageCode: 'NOTIFICATION_TARGET_UNAVAILABLE',
    });
  }, 90_000);

  // TC-NOTIF-011..014, API-NOTIF-TC-009
  it('reminds unfinished players once in the last hour', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const duelId = await invite(a, b, 2);
    await respond(b, duelId);
    await solve(a, duelId, 'AAAAA');
    const deadline = (await read(`duels/${duelId}`))?.['completionDeadlineAt'] as Timestamp;
    const at = (before: number) => servicesAt(() => new Date(deadline.toMillis() - before)).duel;
    const remind = (before: number) => remindDeadlines(at(before), { position: null });
    const none = { remindedCount: 0, failedCount: 0 };
    expect(await remind(HOUR_MS + 1)).toEqual(none);
    expect(await remind(0)).toEqual(none);
    const both = await Promise.all([remind(HOUR_MS), remind(HOUR_MS)]);
    expect(both.map(({ remindedCount }) => remindedCount).sort()).toEqual([0, 1]);
    expect(both.map(({ failedCount }) => failedCount)).toEqual([0, 0]);
    const path = (client: TestClient) =>
      notificationPath(noticeIdOf(uidOf(client), 'DUEL_DEADLINE_REMINDER', duelId));
    const stored = await read(path(b));
    expect(stored).toMatchObject({ title: 'Düellonu tamamlamayı unutma', readAt: null });
    expect(await read(path(a))).toBeUndefined();
    expect(await remind(1)).toEqual(none);
    expect(await read(path(b))).toEqual(stored);
  }, 90_000);
});

describe('stored history', () => {
  it('pages equal times without a gap and hides expired and foreign notices', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const at = ago(HOUR_MS);
    await store({
      ...badges(a, 41, () => at),
      ...notice(a, 'BADGE_EARNED', 'EXPIRED', ago(RETENTION_MS)),
      ...notice(b, 'BADGE_EARNED', 'FOREIGN'),
    });
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: NotificationsData = await pageOf(a, cursor);
      expect(page.unreadCount).toBe(41);
      seen.push(...page.items.map(({ notificationId }) => notificationId));
      cursor = page.nextCursor;
    } while (cursor !== null);
    expect(seen).toHaveLength(41);
    expect(seen).toEqual([...new Set(seen)].sort().reverse());
    expect([await unreadOf(a), await homeUnreadOf(a)]).toEqual([41, 41]);
    const expired = noticeIdOf(uidOf(a), 'BADGE_EARNED', 'EXPIRED');
    expect(await mark(a, expired)).toEqual(notFound);
    expect(await list(a, expired)).toEqual(refusal('INVALID_INPUT', 'invalid-argument'));
  });

  // TC-NOTIF-005, API-NOTIF-TC-005/006
  it('marks 201 notices in two batches while others interfere', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    await store({
      ...badges(a, 201, (index) => ago(HOUR_MS - index * 1000)),
      ...notice(b, 'BADGE_EARNED', 'FOREIGN'),
    });
    const operation = nextOperation();
    expect(dataOf(await markAll(a, operation))).toEqual({
      status: 'PENDING',
      markedCount: 200,
      unreadCount: 1,
    });
    await store(notice(a, 'DUEL_INVITE', duelUuid(1), new Date()));
    // The same request twice and the last notice opened, all at once.
    const last = noticeIdOf(uidOf(a), 'BADGE_EARNED', 'B0');
    const [first, second, single] = await Promise.all([
      markAll(a, operation),
      markAll(a, operation),
      mark(a, last),
    ]);
    const done = dataOf<ReadAllData>(first);
    expect(done.status).toBe('COMPLETED');
    expect([200, 201]).toContain(done.markedCount);
    expect(dataOf<ReadAllData>(second)).toMatchObject({
      status: 'COMPLETED',
      markedCount: done.markedCount,
    });
    const { readAt } = dataOf<ReadNotificationData>(single);
    expect((await read(notificationPath(last)))?.['readAt']).toEqual(timeOf(new Date(readAt)));
    expect(dataOf(await markAll(a, operation))).toEqual({ ...done, unreadCount: 1 });
    expect([await unreadOf(a), await homeUnreadOf(a), await unreadOf(b)]).toEqual([1, 1, 1]);
    expect(dataOf(await markAll(a))).toEqual({
      status: 'COMPLETED',
      markedCount: 1,
      unreadCount: 0,
    });
    expect(await mark(a, last, operation)).toEqual(
      refusal('OPERATION_ID_REUSED', 'failed-precondition'),
    );
    expect(await count('notifications')).toBe(203);
  }, 90_000);

  // TC-NOTIF-016..018, API-NOTIF-TC-011
  it('opens an announcement only for its receiver and only while published', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    await store({
      ...announcement(Timestamp.now()),
      ...notice(a, 'APP_ANNOUNCEMENT', ANNOUNCEMENT),
    });
    const id = noticeIdOf(uidOf(a), 'APP_ANNOUNCEMENT', ANNOUNCEMENT);
    const dispositionOf = async () =>
      dataOf<NotificationTargetData>(await target(a, id)).disposition;
    expect(await dispositionOf()).toBe('OPEN');
    expect(await target(b, id)).toEqual(notFound);
    await database.doc(`announcements/${ANNOUNCEMENT}`).update({ status: 'CANCELLED' });
    expect(await dispositionOf()).toBe('UNAVAILABLE');
    expect((await pageOf(a)).items).toHaveLength(1);
  });
});

describe('access', () => {
  const callsOf = (client: TestClient, id: string) => [
    () => list(client),
    () => unread(client),
    () => mark(client, id),
    () => markAll(client),
    () => target(client, id),
  ];

  // API-NOTIF-TC-002
  it('guards every callable before any data', async () => {
    const client = await readyClient(1);
    await store(notice(client, 'BADGE_EARNED', 'FIRST_FILE'));
    const id = noticeIdOf(uidOf(client), 'BADGE_EARNED', 'FIRST_FILE');
    const refusedBy = async (caller: TestClient, expected: unknown) => {
      for (const call of callsOf(caller, id)) {
        expect(await call()).toEqual(expected);
      }
    };
    await refusedBy(new TestClient(), refusal('AUTH_REQUIRED', 'unauthenticated'));
    await refusedBy(await signUp(2), refusal('PROFILE_REQUIRED', 'failed-precondition'));
    await database.doc(CONFIG).update({ androidMinBuild: 2 });
    await refusedBy(client, refusal('UPDATE_REQUIRED', 'failed-precondition'));
    expect((await read(notificationPath(id)))?.['readAt']).toBeNull();
    // Reading goes on during maintenance.
    await database.doc(CONFIG).update({ androidMinBuild: 1, maintenanceEnabled: true });
    for (const call of callsOf(client, id)) {
      dataOf(await call());
    }
    for (const [name, payload, operation] of [
      ['getNotifications', { cursor: null, userId: 'x' }, null],
      ['getNotificationUnreadCount', { userId: uidOf(client) }, null],
      ['markNotificationRead', { notificationId: '../users/x' }, nextOperation()],
      ['markAllNotificationsRead', { cutoffAt: '2026-01-01' }, nextOperation()],
      ['getNotificationTarget', {}, null],
    ] as const) {
      expect(await client.call(name, request(operation, payload))).toEqual(
        refusal('INVALID_INPUT', 'invalid-argument'),
      );
    }
    await database.doc(`users/${uidOf(client)}`).update({ status: 'SUSPENDED' });
    await refusedBy(client, refusal('ACCOUNT_SUSPENDED', 'permission-denied'));
  });
});
