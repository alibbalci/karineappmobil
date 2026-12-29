import { describe, expect, it } from 'vitest';

import type { Suspension } from '../../src/core/auth/suspension.js';
import { notificationIdOf, RETENTION_MS } from '../../src/core/contract/notification-record.js';
import { instantOf } from '../../src/core/contract/stored-record.js';
import { key } from '../../src/core/keys/key.js';
import { awardAchievements } from '../../src/features/achievements/application/award-achievements.js';
import type { CleanupStep } from '../../src/features/auth/application/clean-suspensions.js';
import {
  newAdminRoundState,
  runAdminRound,
} from '../../src/features/auth/application/run-admin-round.js';
import { initialAdminDocuments } from '../../src/features/auth/domain/admin-creation.js';
import { cancelSuspendedDuels } from '../../src/features/duel/application/cancel-suspended-duels.js';
import { cancelSuspendedPractice } from '../../src/features/practice/application/cancel-suspended-practice.js';
import { profileInput, T0 } from '../fixtures/accounts.js';
import { MemoryAdminStore, MemoryAuth } from '../fixtures/admin_store.js';
import {
  accountDocuments,
  DUEL_COURSE,
  duelCatalog,
  duelUuid,
  MemoryDuelStore,
  storedDuel,
} from '../fixtures/duel.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { practiceSession } from '../fixtures/home.js';
import { MemoryPracticeStore } from '../fixtures/practice.js';

const AT = instantOf(T0);
const NOW = new Date(T0.getTime() + 60_000);
const HOUR = 3_600_000;
const uidOf = (index: number) => `uid-${String(index).padStart(3, '0')}`;
const [A, B, C] = [uidOf(1), uidOf(2), uidOf(3)];
const OPERATION = 'a'.repeat(64);
const SESSION = 'session-1';
const ANNOUNCEMENT = '50000000-0000-4000-8000-000000000001';
const suspension: Suspension = { uid: A, operationKey: OPERATION };

const pendingOperation = (userId = A, overrides: Fields = {}): Fields => ({
  functionName: 'adminSetUserStatus',
  status: 'PENDING',
  resourceType: 'USER',
  resourceId: userId,
  resultMeta: { nextStatus: 'SUSPENDED' },
  createdAt: AT,
  updatedAt: AT,
  completedAt: null,
  ...overrides,
});

const active = {
  status: 'ACTIVE',
  acceptedAt: AT,
  completionDeadlineAt: instantOf(new Date(T0.getTime() + 24 * HOUR)),
};
const ranked = { ...active, type: 'RANKED', initiatorId: null, invitationExpiresAt: null };

class World {
  readonly data: MemoryDuelStore;
  readonly store: MemoryAdminStore;
  readonly auth = new MemoryAuth();
  readonly state = newAdminRoundState();
  readonly practiceSteps: number[] = [];
  now = NOW;
  steps: CleanupStep[];

  constructor(userCount: number, documents: Documents = {}) {
    const users = Array.from({ length: userCount }, (_, index) =>
      accountDocuments(uidOf(index + 1), index + 1, AT),
    );
    this.data = new MemoryDuelStore({
      ...duelCatalog(AT),
      ...(Object.assign({}, ...users) as Documents),
      ...documents,
    });
    this.store = new MemoryAdminStore(this.data);
    const duels = { store: this.data, clock: () => this.now, awardAchievements };
    this.steps = [
      (target) => this.practice(target),
      (target, isInTime) => cancelSuspendedDuels(duels, target, isInTime),
    ];
  }

  /** The practice store keeps its own copy, so the result is copied back. */
  async practice(target: Suspension): Promise<number | null> {
    const store = new MemoryPracticeStore(this.data.documents, () => ({
      user: {},
      publicProfile: {},
    }));
    const count = await cancelSuspendedPractice({ store, clock: () => this.now }, target);
    this.data.documents = store.documents;
    return count;
  }

  read = (path: string): Fields => this.data.documents[path] ?? {};
  change(path: string, fields: Fields): void {
    this.data.documents[path] = { ...this.read(path), ...fields };
  }

  round(clock = () => this.now) {
    return runAdminRound(
      { store: this.store, clock, readAuthRecords: this.auth.read, steps: this.steps },
      this.state,
    );
  }

  get notices() {
    return this.data.list('notifications').map(({ fields }) => fields);
  }
}

/** A suspended player with everything that can be open. */
function suspendedWorld(): World {
  const expires = instantOf(new Date(T0.getTime() + 24 * HOUR));
  const world = new World(6, {
    ...storedDuel(duelUuid(1), [A, B], AT, expires, active),
    ...storedDuel(duelUuid(2), [A, C], AT, expires),
    ...storedDuel(duelUuid(3), [uidOf(4), A], AT, expires),
    ...storedDuel(duelUuid(4), [A, uidOf(5)], AT, expires, ranked),
    ...storedDuel(duelUuid(5), [B, C], AT, expires, active),
    [`practice_sessions/${SESSION}`]: practiceSession(A, DUEL_COURSE, 5, AT),
    [`match_queue/${A}`]: {
      requestId: 'request-1',
      courseId: DUEL_COURSE,
      leagueTier: 'SULH',
      status: 'WAITING',
      requestedAt: AT,
      expiresAt: expires,
      matchedDuelId: null,
    },
    [`users/${A}/device_tokens/phone`]: { enabled: true, updatedAt: AT },
    [`users/${B}/device_tokens/phone`]: { enabled: true, updatedAt: AT },
    'push_token_bindings/token-a': { userId: A },
    'push_token_bindings/token-b': { userId: B },
    [`api_operations/${OPERATION}`]: pendingOperation(),
  });
  world.change(`users/${A}`, {
    status: 'SUSPENDED',
    accountStatusOperationId: OPERATION,
    activePracticeSessionId: SESSION,
    activeRankedDuelId: duelUuid(4),
    activeFriendlyDuelIds: [duelUuid(1), duelUuid(2)],
  });
  world.change(`users/${B}`, { activeFriendlyDuelIds: [duelUuid(1), duelUuid(5)] });
  world.change(`users/${uidOf(4)}`, { activeFriendlyDuelIds: [duelUuid(3)] });
  world.change(`users/${uidOf(5)}`, { activeRankedDuelId: duelUuid(4) });
  return world;
}

describe('suspension clean-up (SEC-LIFE-TC-006, 007, 010)', () => {
  it('ends everything open, frees the opponents and gives nobody a gain', async () => {
    const world = suspendedWorld();
    const statistics = [A, B, uidOf(5)].map((uid) => world.read(`user_statistics/${uid}`));
    expect(await world.round()).toMatchObject({ cleanedCount: 1, failedCount: 0 });
    for (const number of [1, 2, 3, 4]) {
      expect(world.read(`duels/${duelUuid(number)}`)).toMatchObject({
        status: 'CANCELLED',
        cancellationReason: 'ACCOUNT_SUSPENDED',
        winnerId: null,
        resolvedAt: instantOf(NOW),
      });
    }
    expect(world.read(`duels/${duelUuid(5)}`)['status']).toBe('ACTIVE');
    expect(world.read(`practice_sessions/${SESSION}`)).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: 'ACCOUNT_SUSPENDED',
      finishedAt: instantOf(NOW),
      currentIndex: 0,
    });
    expect(world.read(`match_queue/${A}`)['status']).toBe('CANCELLED');
    expect(world.read(`users/${A}`)).toMatchObject({
      status: 'SUSPENDED',
      activePracticeSessionId: null,
      activeRankedDuelId: null,
      activeFriendlyDuelIds: [],
    });
    expect(world.read(`users/${B}`)['activeFriendlyDuelIds']).toEqual([duelUuid(5)]);
    expect(world.read(`users/${uidOf(4)}`)['activeFriendlyDuelIds']).toEqual([]);
    expect(world.read(`users/${uidOf(5)}`)['activeRankedDuelId']).toBeNull();
    expect(world.read(`users/${A}/device_tokens/phone`)['enabled']).toBe(false);
    expect(world.read(`users/${B}/device_tokens/phone`)['enabled']).toBe(true);
    expect(Object.keys(world.data.documents)).not.toContain('push_token_bindings/token-a');
    expect(Object.keys(world.data.documents)).toContain('push_token_bindings/token-b');
    expect([A, B, uidOf(5)].map((uid) => world.read(`user_statistics/${uid}`))).toEqual(statistics);
    expect(world.notices).toEqual([]);
    expect(world.read(`api_operations/${OPERATION}`)).toMatchObject({
      status: 'SUCCEEDED',
      completedAt: instantOf(NOW),
      createdAt: AT,
    });
    const stored = structuredClone(world.data.documents);
    expect(await world.round()).toMatchObject({ cleanedCount: 0, staleCount: 0 });
    expect(world.data.documents).toEqual(stored);
  });

  it('changes nothing for an outdated suspension, also halfway', async () => {
    for (const change of [
      { status: 'ACTIVE' },
      { accountStatusOperationId: 'b'.repeat(64) },
      { status: 'DELETING' },
    ]) {
      const world = suspendedWorld();
      world.change(`users/${A}`, change);
      const stored = structuredClone(world.data.documents);
      expect(await world.round()).toMatchObject({ staleCount: 1, cleanedCount: 0 });
      expect(world.data.documents).toEqual(stored);
      const services = { store: world.data, clock: () => NOW, awardAchievements };
      expect(await cancelSuspendedDuels(services, suspension, () => true)).toBeNull();
    }
    const world = suspendedWorld();
    world.steps.push(() => {
      world.change(`users/${A}`, { status: 'ACTIVE' });
      return Promise.resolve(0);
    });
    expect(await world.round()).toMatchObject({ staleCount: 1 });
    expect(world.read(`api_operations/${OPERATION}`)['status']).toBe('PENDING');
  });

  it('stays pending after a failure, goes on later and holds nobody else up', async () => {
    const world = suspendedWorld();
    const participant = Object.keys(world.data.documents).find(
      (path) =>
        path.startsWith('duel_participants/') &&
        world.read(path)['duelId'] === duelUuid(2) &&
        world.read(path)['userId'] === C,
    );
    const saved = world.read(participant ?? '');
    world.change(participant ?? '', { correctCount: 3 });
    world.change('api_operations/z', pendingOperation(C));
    world.change(`users/${C}`, { status: 'SUSPENDED', accountStatusOperationId: 'z' });
    expect(await world.round()).toMatchObject({ failedCount: 2, cleanedCount: 0 });
    // The others are cancelled although one duel is broken.
    expect(world.read(`duels/${duelUuid(1)}`)['status']).toBe('CANCELLED');
    expect(world.read(`duels/${duelUuid(5)}`)['status']).toBe('CANCELLED');
    expect(world.read(`duels/${duelUuid(2)}`)['status']).toBe('PENDING_ACCEPTANCE');
    expect(world.read(`api_operations/${OPERATION}`)['status']).toBe('PENDING');
    world.data.documents[participant ?? ''] = saved;
    expect(await world.round()).toMatchObject({ failedCount: 0, cleanedCount: 2 });
  });

  it('reports a pointer without open work instead of calling it done', async () => {
    const world = suspendedWorld();
    world.change(`users/${A}`, { activePracticeSessionId: 'another-session' });
    expect(await world.round()).toMatchObject({ failedCount: 1, cleanedCount: 0 });
    expect(world.read(`users/${A}`)['activePracticeSessionId']).toBe('another-session');
    expect(world.read(`api_operations/${OPERATION}`)['status']).toBe('PENDING');
  });

  it('works through many invitations in bounded steps and stops in time', async () => {
    const expires = instantOf(new Date(T0.getTime() + 24 * HOUR));
    const world = suspendedWorld();
    for (let index = 10; index < 70; index += 1) {
      const sender = uidOf(index);
      Object.assign(
        world.data.documents,
        accountDocuments(sender, index, AT),
        storedDuel(duelUuid(index), [sender, A], AT, expires),
      );
    }
    let tick = 0;
    const slowClock = () => new Date(NOW.getTime() + 2000 * tick++);
    expect(await world.round(slowClock)).toMatchObject({ cleanedCount: 0, failedCount: 0 });
    const openCount = () =>
      world.data.list('duels').filter(({ fields }) => fields['status'] === 'PENDING_ACCEPTANCE')
        .length;
    expect(openCount()).toBeGreaterThan(0);
    expect(await world.round()).toMatchObject({ cleanedCount: 1 });
    expect(openCount()).toBe(0);
  });
});

describe('announcement distribution', () => {
  const published = (overrides: Fields = {}): Documents => ({
    [`announcements/${ANNOUNCEMENT}`]: {
      title: 'Başlık',
      body: 'Metin',
      audience: 'ALL_ACTIVE_USERS',
      status: 'PUBLISHED',
      createdBy: 'uid-admin',
      createdAt: AT,
      updatedAt: AT,
      publishedAt: AT,
      distributionStatus: 'PENDING',
      distributionCursor: null,
      cancelledAt: null,
      ...overrides,
    },
  });
  const stateOf = (world: World) => world.read(`announcements/${ANNOUNCEMENT}`);
  const eventId = key('notification-event', 'APP_ANNOUNCEMENT', ANNOUNCEMENT);

  it('notifies every eligible user once, over several pages', async () => {
    const world = new World(60, published());
    world.change('users/uid-admin', initialAdminDocuments('uid-admin', profileInput(900), AT).user);
    world.change(`users/${uidOf(2)}`, { status: 'SUSPENDED' });
    world.change(`users/${uidOf(3)}`, { status: 'DELETING' });
    world.change(`users/${uidOf(4)}`, { createdAt: instantOf(NOW) });
    world.change(`account_deletions/${uidOf(5)}`, { phase: 'ACCEPTED' });
    world.auth.overrides
      .set(uidOf(6), { emailVerified: false })
      .set(uidOf(7), { disabled: true })
      .set(uidOf(8), null);
    const known = `notifications/${notificationIdOf(uidOf(9), eventId)}`;
    world.change(known, { userId: uidOf(9), title: 'Eski', readAt: AT });
    expect(await world.round()).toMatchObject({ distributedCount: 1, notifiedCount: 52 });
    expect(world.notices).toHaveLength(53);
    expect(world.read(known)).toEqual({ userId: uidOf(9), title: 'Eski', readAt: AT });
    expect(world.read(`notifications/${notificationIdOf(uidOf(60), eventId)}`)).toEqual({
      userId: uidOf(60),
      eventId,
      type: 'APP_ANNOUNCEMENT',
      title: 'Başlık',
      body: 'Metin',
      targetType: 'ANNOUNCEMENT',
      targetId: ANNOUNCEMENT,
      readAt: null,
      createdAt: AT,
      expiresAt: instantOf(new Date(T0.getTime() + RETENTION_MS)),
    });
    expect(stateOf(world)).toMatchObject({
      distributionStatus: 'COMPLETED',
      publishedAt: AT,
      updatedAt: AT,
    });
    expect(Math.max(...world.store.writeSizes)).toBeLessThanOrEqual(26);
    const stored = structuredClone(world.data.documents);
    expect(await world.round()).toMatchObject({ distributedCount: 0, notifiedCount: 0 });
    expect(world.data.documents).toEqual(stored);
  });

  it('needs an empty page after a full last one', async () => {
    const world = new World(25, published());
    expect(await world.round()).toMatchObject({ distributedCount: 1, notifiedCount: 25 });
    expect(stateOf(world)).toMatchObject({
      distributionStatus: 'COMPLETED',
      distributionCursor: uidOf(25),
    });
  });

  it('passes nobody over when Auth fails', async () => {
    const world = new World(3, published());
    world.auth.isDown = true;
    expect(await world.round()).toMatchObject({ failedCount: 1, notifiedCount: 0 });
    expect(stateOf(world)).toMatchObject({ distributionCursor: null });
    world.auth.isDown = false;
    expect(await world.round()).toMatchObject({ failedCount: 0, notifiedCount: 3 });
  });

  it('stops at a cancellation and leaves a faster worker its position', async () => {
    const world = new World(60, published());
    let writes = 0;
    world.store.beforeWrite = () => {
      writes += 1;
      if (writes === 2) {
        world.change(`announcements/${ANNOUNCEMENT}`, {
          status: 'CANCELLED',
          distributionStatus: 'CANCELLED',
          cancelledAt: AT,
        });
      }
    };
    expect(await world.round()).toMatchObject({ notifiedCount: 25 });
    expect(world.notices).toHaveLength(25);
    expect(stateOf(world)['distributionStatus']).toBe('CANCELLED');

    const shared = new World(60, published());
    let isFirst = true;
    shared.store.beforeWrite = () => {
      if (isFirst) {
        isFirst = false;
        shared.change(`announcements/${ANNOUNCEMENT}`, { distributionCursor: uidOf(25) });
      }
    };
    expect(await shared.round()).toMatchObject({ notifiedCount: 35, distributedCount: 1 });
  });

  it('checks each user again when it writes', async () => {
    const world = new World(3, published());
    world.auth.onRead = () => {
      world.change(`users/${A}`, { status: 'SUSPENDED' });
      world.change(`account_deletions/${B}`, { phase: 'ACCEPTED' });
    };
    expect(await world.round()).toMatchObject({ notifiedCount: 1 });
    expect(world.notices.map(({ userId }) => userId)).toEqual([C]);
  });

  it('completes an expired announcement without a late notification', async () => {
    const world = new World(30, published());
    world.now = new Date(T0.getTime() + RETENTION_MS);
    expect(await world.round()).toMatchObject({ distributedCount: 1, notifiedCount: 0 });
    expect(stateOf(world)['distributionStatus']).toBe('COMPLETED');
    expect(world.notices).toEqual([]);
  });
});
