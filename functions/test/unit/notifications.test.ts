import { describe, expect, it } from 'vitest';

import type { NotificationType } from '../../src/core/contract/notification-record.js';
import {
  notificationIdOf,
  notificationPath,
  RETENTION_MS,
  TARGET_TYPES,
} from '../../src/core/contract/notification-record.js';
import { instantOf } from '../../src/core/contract/stored-record.js';
import type { AppError } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import { remindDeadlines } from '../../src/features/duel/application/remind-deadlines.js';
import { resolveDuelTarget } from '../../src/features/duel/application/resolve-duel-target.js';
import { answerIdOf, participantIdOf } from '../../src/features/duel/domain/duel-record.js';
import { resolveLeagueTarget } from '../../src/features/league/application/resolve-league-target.js';
import { getNotificationTarget } from '../../src/features/notifications/application/get-notification-target.js';
import {
  getNotifications,
  getNotificationUnreadCount,
} from '../../src/features/notifications/application/get-notifications.js';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../../src/features/notifications/application/mark-notifications-read.js';
import type { NotificationContext } from '../../src/features/notifications/application/notification-request.js';
import {
  parseGetNotifications,
  parseGetNotificationTarget,
  parseGetNotificationUnreadCount,
  parseMarkAllNotificationsRead,
  parseMarkNotificationRead,
} from '../../src/features/notifications/presentation/notification-requests.js';
import { operationUuid, T0, T0_SEC } from '../fixtures/accounts.js';
import {
  accountDocuments,
  duelCatalog,
  duelUuid,
  MemoryDuelStore,
  storedDuel,
} from '../fixtures/duel.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { appConfig, groupDocuments, membershipIdOf, SEASON_ID } from '../fixtures/home.js';
import {
  ANNOUNCEMENT,
  announcement,
  MemoryNotificationStore,
  notice,
  noticeIdOf,
} from '../fixtures/notifications.js';

const [A, B] = ['uid-a', 'uid-b'];
const AT = instantOf(T0);
const HOUR = 3_600_000;
const DUEL = duelUuid(1);
const after = (milliseconds: number) => new Date(T0.getTime() + milliseconds);
const refuses = (code: string) => expect.objectContaining({ code }) as AppError;
const own = (type: NotificationType, id: string, at = T0, overrides: Fields = {}) =>
  notice(A, type, id, at, instantOf, overrides);
/** `count` badge notices of one user, a second apart, the first one oldest. */
const many = (count: number, first = 0): Documents =>
  Object.assign(
    {},
    ...Array.from({ length: count }, (_, index) =>
      own('BADGE_EARNED', `B${String(first + index)}`, after(-HOUR + (first + index) * 1000)),
    ),
  ) as Documents;
const unavailable = {
  targetId: null,
  disposition: 'UNAVAILABLE',
  messageCode: 'NOTIFICATION_TARGET_UNAVAILABLE',
};

class World {
  readonly data: MemoryDuelStore;
  readonly store: MemoryNotificationStore;
  now = T0;

  constructor(documents: Documents = {}) {
    this.data = new MemoryDuelStore({
      'app_config/mobile': appConfig(AT),
      ...accountDocuments(A, 1, AT),
      ...accountDocuments(B, 2, AT),
      ...documents,
    });
    this.store = new MemoryNotificationStore(this.data);
  }

  read(path: string): Fields {
    return this.data.documents[path] ?? {};
  }

  change(path: string, fields: Fields): void {
    this.data.documents[path] = { ...this.read(path), ...fields };
  }

  contextOf(uid: string): NotificationContext {
    return {
      store: this.store,
      identity: { uid, emailVerified: true, authTimeSec: T0_SEC },
      now: this.now,
      resolveDuelTarget,
      resolveLeagueTarget,
    };
  }

  #request(payload: unknown, operation: number | null = null) {
    return {
      contractVersion: 1,
      operationId: operation === null ? null : operationUuid(operation),
      client: { platform: 'IOS', buildNumber: 1 },
      payload,
    };
  }

  list(cursor: unknown = null, uid = A) {
    return getNotifications(this.contextOf(uid), () =>
      parseGetNotifications(this.#request({ cursor })),
    );
  }

  async unread(uid = A) {
    const { unreadCount } = await getNotificationUnreadCount(this.contextOf(uid), () =>
      parseGetNotificationUnreadCount(this.#request({})),
    );
    return unreadCount;
  }

  mark(notificationId: string, operation = 1, uid = A) {
    return markNotificationRead(this.contextOf(uid), () =>
      parseMarkNotificationRead(this.#request({ notificationId }, operation)),
    );
  }

  markAll(operation = 1, uid = A) {
    return markAllNotificationsRead(this.contextOf(uid), () =>
      parseMarkAllNotificationsRead(this.#request({}, operation)),
    );
  }

  target(type: NotificationType, id: string, uid = A) {
    return this.targetOf(noticeIdOf(A, type, id), uid);
  }

  targetOf(notificationId: string, uid = A) {
    return getNotificationTarget(this.contextOf(uid), () =>
      parseGetNotificationTarget(this.#request({ notificationId })),
    );
  }

  operation(index: number): Fields {
    return this.read(`api_operations/${key('api-operation', A, operationUuid(index))}`);
  }
}

describe('list', () => {
  // API-NOTIF-TC-001
  it('gives exactly the fields of the contract, newest first', async () => {
    const world = new World({
      ...own('BADGE_EARNED', 'FIRST_FILE', after(-HOUR), { readAt: AT }),
      ...own('DUEL_INVITE', DUEL),
      ...notice(B, 'DUEL_INVITE', DUEL, T0, instantOf),
    });
    expect(await world.list()).toEqual({
      items: [
        {
          notificationId: noticeIdOf(A, 'DUEL_INVITE', DUEL),
          type: 'DUEL_INVITE',
          title: 'Yerel test bildirimi',
          body: `Yerel test metni: ${DUEL}`,
          targetType: 'DUEL',
          targetId: DUEL,
          readAt: null,
          createdAt: T0.toISOString(),
          expiresAt: after(RETENTION_MS).toISOString(),
        },
        expect.objectContaining({
          type: 'BADGE_EARNED',
          targetId: null,
          readAt: T0.toISOString(),
        }),
      ],
      nextCursor: null,
      unreadCount: 1,
    });
    expect(await new World().list()).toEqual({ items: [], nextCursor: null, unreadCount: 0 });
  });

  it('pages 20 at a time without a gap or a repetition, also at equal times', async () => {
    const same = Object.assign(
      {},
      ...Array.from({ length: 41 }, (_, index) => own('BADGE_EARNED', `S${String(index)}`)),
    ) as Documents;
    const world = new World(same);
    const seen: string[] = [];
    const sizes: number[] = [];
    let cursor: string | null = null;
    do {
      const page: Awaited<ReturnType<World['list']>> = await world.list(cursor);
      sizes.push(page.items.length);
      seen.push(...page.items.map(({ notificationId }) => notificationId));
      cursor = page.nextCursor;
    } while (cursor !== null);
    expect(sizes).toEqual([20, 20, 1]);
    expect(new Set(seen).size).toBe(41);
    expect(seen).toEqual([...seen].sort().reverse());
  });

  it('ends without a cursor when the last page is exactly full', async () => {
    expect(await new World(many(20)).list()).toMatchObject({ nextCursor: null, unreadCount: 20 });
  });

  // TC-NOTIF-002, API-NOTIF-TC-003
  it('hides a notice from the exact moment of its expiry', async () => {
    const world = new World(own('DUEL_INVITE', DUEL));
    const id = noticeIdOf(A, 'DUEL_INVITE', DUEL);
    world.now = after(RETENTION_MS - 1);
    expect(await world.unread()).toBe(1);
    world.now = after(RETENTION_MS);
    expect(await world.list()).toEqual({ items: [], nextCursor: null, unreadCount: 0 });
    expect(await world.unread()).toBe(0);
    await expect(world.mark(id)).rejects.toEqual(refuses('RESOURCE_NOT_FOUND'));
    await expect(world.targetOf(id)).rejects.toEqual(refuses('RESOURCE_NOT_FOUND'));
    await expect(world.list(id)).rejects.toEqual(refuses('INVALID_INPUT'));
    expect(world.read(notificationPath(id))['readAt']).toBeNull();
  });

  it('refuses a cursor that is not an own visible notice', async () => {
    const world = new World(notice(B, 'DUEL_INVITE', DUEL, T0, instantOf));
    for (const cursor of ['x', 5, '0'.repeat(64), noticeIdOf(B, 'DUEL_INVITE', DUEL)]) {
      await expect(world.list(cursor)).rejects.toEqual(refuses('INVALID_INPUT'));
    }
  });

  it('never shows stored data that breaks its contract', async () => {
    const id = noticeIdOf(A, 'DUEL_INVITE', DUEL);
    for (const broken of [
      { expiresAt: instantOf(after(RETENTION_MS + 1)) },
      { title: '' },
      { eventId: 'another' },
      { targetId: 7 },
    ]) {
      const world = new World(own('DUEL_INVITE', DUEL));
      world.change(notificationPath(id), broken);
      await expect(world.list()).rejects.toEqual(refuses('INTERNAL_ERROR'));
    }
  });

  it('stays usable during maintenance but not for an old build', async () => {
    const world = new World(own('BADGE_EARNED', 'FIRST_FILE'));
    world.change('app_config/mobile', { maintenanceEnabled: true });
    expect(await world.unread()).toBe(1);
    expect(await world.markAll()).toMatchObject({ status: 'COMPLETED', unreadCount: 0 });
    world.change('app_config/mobile', { iosMinBuild: 2 });
    await expect(world.list()).rejects.toEqual(refuses('UPDATE_REQUIRED'));
    await expect(world.list(null, 'uid-none')).rejects.toEqual(refuses('PROFILE_REQUIRED'));
  });
});

describe('mark one', () => {
  const id = noticeIdOf(A, 'DUEL_INVITE', DUEL);

  // TC-NOTIF-003/004, API-NOTIF-TC-004
  it('keeps the first reading time for every repetition', async () => {
    const world = new World({ ...own('DUEL_INVITE', DUEL), ...own('BADGE_EARNED', 'FIRST_FILE') });
    const first = { notificationId: id, readAt: T0.toISOString(), unreadCount: 1 };
    expect(await world.mark(id)).toEqual(first);
    expect(world.operation(1)).toMatchObject({
      functionName: 'markNotificationRead',
      status: 'SUCCEEDED',
      resourceType: 'NOTIFICATION',
      resourceId: id,
      resultMeta: {},
    });
    const stored = structuredClone(world.data.documents);
    world.now = after(HOUR);
    expect(await world.mark(id)).toEqual(first);
    expect(world.data.documents).toEqual(stored);
    expect(await world.mark(id, 2)).toEqual(first);
    expect(world.read(notificationPath(id))['readAt']).toEqual(AT);
  });

  it('refuses another payload for the same operation and foreign notices', async () => {
    const world = new World({
      ...own('DUEL_INVITE', DUEL),
      ...own('BADGE_EARNED', 'FIRST_FILE'),
    });
    await world.mark(id);
    const other = noticeIdOf(A, 'BADGE_EARNED', 'FIRST_FILE');
    await expect(world.mark(other)).rejects.toEqual(refuses('OPERATION_ID_REUSED'));
    await expect(world.markAll(1)).rejects.toEqual(refuses('OPERATION_ID_REUSED'));
    for (const missing of ['0'.repeat(64), id]) {
      await expect(world.mark(missing, 3, B)).rejects.toEqual(refuses('RESOURCE_NOT_FOUND'));
    }
    await expect(world.mark('kısa', 4)).rejects.toEqual(refuses('INVALID_INPUT'));
    expect(await world.unread()).toBe(1);
  });
});

describe('mark all', () => {
  // TC-NOTIF-005, API-NOTIF-TC-005/006
  it.each([
    [0, 1],
    [1, 1],
    [200, 1],
    [201, 2],
    [401, 3],
  ])('marks %i notices in %i batches', async (count, batches) => {
    const world = new World({ ...many(count), ...notice(B, 'DUEL_INVITE', DUEL, T0, instantOf) });
    for (let batch = 1; batch <= batches; batch += 1) {
      const markedCount = Math.min(batch * 200, count);
      expect(await world.markAll()).toEqual({
        status: batch === batches ? 'COMPLETED' : 'PENDING',
        markedCount,
        unreadCount: count - markedCount,
      });
      expect(world.operation(1)).toMatchObject({
        status: batch === batches ? 'SUCCEEDED' : 'PENDING',
        resourceId: null,
        resultMeta: { cutoffAt: T0.toISOString(), markedCount },
        completedAt: batch === batches ? AT : null,
      });
    }
    expect(await world.unread(B)).toBe(1);
  });

  it('never reaches past the moment it was first accepted', async () => {
    const world = new World(many(201));
    expect(await world.markAll()).toMatchObject({ status: 'PENDING', markedCount: 200 });
    world.now = after(HOUR);
    Object.assign(world.data.documents, own('DUEL_INVITE', DUEL, after(1)));
    expect(await world.markAll()).toEqual({
      status: 'COMPLETED',
      markedCount: 201,
      unreadCount: 1,
    });
    // An old event that arrives late stays unread for the finished operation.
    Object.assign(world.data.documents, own('BADGE_EARNED', 'LATE', after(-HOUR)));
    const stored = structuredClone(world.data.documents);
    expect(await world.markAll()).toEqual({
      status: 'COMPLETED',
      markedCount: 201,
      unreadCount: 2,
    });
    expect(world.data.documents).toEqual(stored);
    expect(await world.markAll(2)).toEqual({
      status: 'COMPLETED',
      markedCount: 2,
      unreadCount: 0,
    });
  });

  it('counts a notice that was opened between two batches only once', async () => {
    const world = new World(many(201));
    await world.markAll();
    // The oldest one is what the first batch left.
    const left = noticeIdOf(A, 'BADGE_EARNED', 'B0');
    expect(await world.mark(left, 2)).toMatchObject({ unreadCount: 0 });
    world.now = after(HOUR);
    expect(await world.markAll()).toMatchObject({ status: 'COMPLETED', markedCount: 200 });
    expect(world.read(notificationPath(left))['readAt']).toEqual(AT);
  });

  it('leaves expired notices untouched', async () => {
    const world = new World(own('BADGE_EARNED', 'OLD', after(-RETENTION_MS)));
    expect(await world.markAll()).toEqual({ status: 'COMPLETED', markedCount: 0, unreadCount: 0 });
    const path = notificationPath(noticeIdOf(A, 'BADGE_EARNED', 'OLD'));
    expect(world.read(path)['readAt']).toBeNull();
  });

  it('refuses a stored progress that makes no sense', async () => {
    const world = new World(many(201));
    await world.markAll();
    const path = `api_operations/${key('api-operation', A, operationUuid(1))}`;
    for (const broken of [
      { resultMeta: { cutoffAt: 'gestern', markedCount: 200 } },
      { status: 'FAILED' },
    ]) {
      world.change(path, broken);
      await expect(world.markAll()).rejects.toEqual(refuses('INTERNAL_ERROR'));
    }
  });
});

describe('target', () => {
  const duelWorld = (type: NotificationType, overrides: Fields = {}, pair = [B, A] as const) =>
    new World({
      ...storedDuel(DUEL, pair as [string, string], AT, instantOf(after(HOUR)), overrides),
      ...own(type, DUEL),
    });
  const active = { status: 'ACTIVE', acceptedAt: AT, completionDeadlineAt: instantOf(after(HOUR)) };
  const cancelled = (cancellationReason: string) => ({
    status: 'CANCELLED',
    cancellationReason,
    resolvedAt: AT,
  });
  const resolved = { ...active, status: 'RESOLVED', resolutionType: 'NORMAL', resolvedAt: AT };
  const openDuel = { targetType: 'DUEL', targetId: DUEL, disposition: 'OPEN', messageCode: null };
  const expired = {
    targetType: 'DUEL',
    targetId: DUEL,
    disposition: 'LOBBY_FALLBACK',
    messageCode: 'DUEL_INVITE_EXPIRED',
  };
  const noDuel = { targetType: 'DUEL', ...unavailable };

  // TC-NOTIF-007..010, API-NOTIF-TC-007/008
  it.each([
    ['DUEL_INVITE', {}, openDuel],
    ['DUEL_INVITE', active, openDuel],
    ['DUEL_INVITE', resolved, openDuel],
    ['DUEL_INVITE', cancelled('INVITE_EXPIRED'), expired],
    ['DUEL_INVITE', cancelled('INVITE_REJECTED'), noDuel],
    ['DUEL_INVITE_ACCEPTED', active, openDuel],
    ['DUEL_INVITE_REJECTED', cancelled('INVITE_REJECTED'), noDuel],
    ['DUEL_DEADLINE_REMINDER', active, openDuel],
    ['DUEL_DEADLINE_REMINDER', { ...active, ...cancelled('BOTH_INCOMPLETE') }, noDuel],
    ['DUEL_RESULT', resolved, openDuel],
    ['DUEL_RESULT', active, noDuel],
    ['DUEL_RESULT', { ...active, ...cancelled('BOTH_INCOMPLETE') }, noDuel],
  ] as const)('%s leads to %o as %o', async (type, state, expected) => {
    const world = duelWorld(type, state);
    const stored = structuredClone(world.data.documents);
    expect(await world.target(type, DUEL)).toEqual(expected);
    expect(world.data.documents).toEqual(stored);
  });

  it('sees an invitation expire before the worker does', async () => {
    const world = duelWorld('DUEL_INVITE');
    world.now = after(HOUR - 1);
    expect(await world.target('DUEL_INVITE', DUEL)).toEqual(openDuel);
    world.now = after(HOUR);
    expect(await world.target('DUEL_INVITE', DUEL)).toEqual(expired);
  });

  it('gives no access that the duel itself does not give', async () => {
    const foreign = duelWorld('DUEL_INVITE', {}, [B, 'uid-c']);
    expect(await foreign.target('DUEL_INVITE', DUEL)).toEqual(noDuel);
    const missing = new World(own('DUEL_INVITE', DUEL));
    expect(await missing.target('DUEL_INVITE', DUEL)).toEqual(noDuel);
    await expect(foreign.target('DUEL_INVITE', DUEL, B)).rejects.toEqual(
      refuses('RESOURCE_NOT_FOUND'),
    );
  });

  it('opens the closed week only while it still says the same', async () => {
    const membership = `league_memberships/${membershipIdOf(A)}`;
    const world = new World({
      ...groupDocuments('ASLIYE', [{ uid: A, lp: 3, lpReachedAt: AT }], AT),
      ...own('LEAGUE_PROMOTED', SEASON_ID),
      ...own('LEAGUE_DEMOTED', SEASON_ID),
    });
    const noLeague = { targetType: 'LEAGUE', ...unavailable };
    expect(await world.target('LEAGUE_PROMOTED', SEASON_ID)).toEqual(noLeague);
    world.change(membership, {
      finalRank: 1,
      transition: 'PROMOTED',
      nextTier: 'ISTINAF',
      finalizedAt: AT,
    });
    expect(await world.target('LEAGUE_PROMOTED', SEASON_ID)).toEqual({
      targetType: 'LEAGUE',
      targetId: SEASON_ID,
      disposition: 'OPEN',
      messageCode: null,
    });
    expect(await world.target('LEAGUE_DEMOTED', SEASON_ID)).toEqual(noLeague);
  });

  it('leads titles and badges to the own profile without a guess', async () => {
    const world = new World({ ...own('TITLE_EARNED', 'AVUKAT'), ...own('BADGE_EARNED', 'B1') });
    const open = { targetId: null, disposition: 'OPEN', messageCode: null };
    expect(await world.target('TITLE_EARNED', 'AVUKAT')).toEqual({
      targetType: 'PROFILE',
      ...open,
    });
    expect(await world.target('BADGE_EARNED', 'B1')).toEqual({ targetType: 'BADGES', ...open });
  });

  // TC-NOTIF-016/017, API-NOTIF-TC-011
  it('opens an announcement only while it is published', async () => {
    const targetOf = (document: Documents) =>
      new World({ ...document, ...own('APP_ANNOUNCEMENT', ANNOUNCEMENT) }).target(
        'APP_ANNOUNCEMENT',
        ANNOUNCEMENT,
      );
    expect(await targetOf(announcement(AT))).toEqual({
      targetType: 'ANNOUNCEMENT',
      targetId: ANNOUNCEMENT,
      disposition: 'OPEN',
      messageCode: null,
    });
    for (const document of [
      {},
      announcement(AT, { status: 'DRAFT', publishedAt: null }),
      announcement(AT, { status: 'CANCELLED' }),
      announcement(AT, { audience: 'PREMIUM' }),
      announcement(AT, { publishedAt: null }),
    ]) {
      expect(await targetOf(document)).toEqual({ targetType: 'ANNOUNCEMENT', ...unavailable });
    }
  });

  it('never follows a type or a target that does not fit', async () => {
    const id = noticeIdOf(A, 'DUEL_INVITE', DUEL);
    for (const broken of [
      { type: 'FUTURE_EVENT' },
      { type: 'toString' },
      { targetType: 'PROFILE' },
      { targetId: null },
      { targetId: duelUuid(2) },
      { targetId: '../users/uid-b' },
    ]) {
      const world = duelWorld('DUEL_INVITE');
      world.change(notificationPath(id), broken);
      expect(await world.targetOf(id)).toMatchObject(unavailable);
      expect(await world.list()).toMatchObject({ unreadCount: 1 });
    }
    expect(TARGET_TYPES.BADGE_EARNED).toBe('BADGES');
  });
});

describe('deadline reminder', () => {
  const DEADLINE = after(24 * HOUR);
  const active = {
    status: 'ACTIVE',
    acceptedAt: AT,
    completionDeadlineAt: instantOf(DEADLINE),
  };
  const reminderOf = (uid: string, duelId = DUEL) =>
    notificationPath(noticeIdOf(uid, 'DUEL_DEADLINE_REMINDER', duelId));
  const worldOf = (...duelIds: string[]) =>
    new World({
      ...duelCatalog(AT),
      ...(Object.assign(
        {},
        ...duelIds.map((id) => storedDuel(id, [A, B], AT, instantOf(DEADLINE), active)),
      ) as Documents),
    });
  const remind = (world: World, now: Date, state: Parameters<typeof remindDeadlines>[1]) => {
    world.now = now;
    return remindDeadlines({ store: world.data, clock: () => world.now }, state);
  };
  const start = () => ({ position: null });
  const before = (milliseconds: number) => new Date(DEADLINE.getTime() - milliseconds);
  const reminded = (remindedCount: number) => ({ remindedCount, failedCount: 0 });

  // TC-NOTIF-011..014, API-NOTIF-TC-009
  it('starts exactly one hour before the deadline and stops at it', async () => {
    for (const [now, count] of [
      [before(HOUR + 1), 0],
      [before(HOUR), 2],
      [before(1), 2],
      [DEADLINE, 0],
    ] as const) {
      expect(await remind(worldOf(DUEL), now, start())).toEqual(reminded(count));
    }
  });

  it('reminds each player once and never changes the first notice', async () => {
    const world = worldOf(DUEL);
    await remind(world, before(HOUR), start());
    const eventId = key('notification-event', 'DUEL_DEADLINE_REMINDER', DUEL);
    expect(reminderOf(A)).toBe(notificationPath(notificationIdOf(A, eventId)));
    expect(world.read(reminderOf(A))).toEqual({
      userId: A,
      eventId,
      type: 'DUEL_DEADLINE_REMINDER',
      title: 'Düellonu tamamlamayı unutma',
      body: 'Düellonun bitişine bir saatten az kaldı.',
      targetType: 'DUEL',
      targetId: DUEL,
      readAt: null,
      createdAt: instantOf(before(HOUR)),
      expiresAt: instantOf(new Date(before(HOUR).getTime() + RETENTION_MS)),
    });
    world.change(reminderOf(A), { readAt: instantOf(before(HOUR)) });
    const stored = structuredClone(world.data.documents);
    expect(await remind(world, before(HOUR / 2), start())).toEqual(reminded(0));
    expect(world.data.documents).toEqual(stored);
  });

  it('skips who has finished, a lost account and a duel that is over', async () => {
    const finished = worldOf(DUEL);
    finished.change(`duel_participants/${participantIdOf(DUEL, A)}`, {
      status: 'COMPLETED',
      currentIndex: 4,
      blankCount: 5,
      startedAt: AT,
      completedAt: AT,
    });
    const refs = finished.read(`duels/${DUEL}`)['questionRefs'] as Fields[];
    refs.forEach((ref, questionIndex) => {
      finished.change(`duel_answers/${answerIdOf(DUEL, A, questionIndex)}`, {
        ...ref,
        duelId: DUEL,
        userId: A,
        questionIndex,
        selectedOptionKey: null,
        result: 'BLANK',
        questionStartedAt: AT,
        questionDeadlineAt: AT,
        lockedAt: AT,
      });
    });
    expect(await remind(finished, before(HOUR), start())).toEqual(reminded(1));
    expect(finished.read(reminderOf(A))).toEqual({});

    const lost = worldOf(DUEL);
    lost.data.healths.set(B, 'SUSPENDED');
    expect(await remind(lost, before(HOUR), start())).toEqual(reminded(0));
    const unverified = worldOf(DUEL);
    unverified.data.healths.set(B, 'INELIGIBLE');
    expect(await remind(unverified, before(HOUR), start())).toEqual(reminded(1));
    const withdrawn = worldOf(DUEL);
    const [version] = withdrawn.read(`duels/${DUEL}`)['questionVersionIds'] as string[];
    withdrawn.change(`question_versions/${version ?? ''}`, { withdrawnAt: AT });
    expect(await remind(withdrawn, before(HOUR), start())).toEqual(reminded(0));
  });

  it('gets past reminded and broken duels to all the others', async () => {
    const ids = Array.from({ length: 150 }, (_, index) => duelUuid(index + 1));
    const world = worldOf(...ids);
    delete world.data.documents[`duel_participants/${participantIdOf(ids[0] ?? '', A)}`];
    const state = start();
    expect(await remind(world, before(HOUR), state)).toEqual({
      remindedCount: 298,
      failedCount: 1,
    });
    expect(state.position).toBeNull();
    expect(world.read(reminderOf(B, ids.at(-1)))).toMatchObject({ userId: B });
  });
});
