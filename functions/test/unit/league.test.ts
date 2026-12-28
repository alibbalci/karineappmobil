import { describe, expect, it } from 'vitest';

import { LP_OF } from '../../src/core/contract/league-points.js';
import { transitionOf } from '../../src/core/contract/league-ranking.js';
import type { LeagueTier } from '../../src/core/contract/league-records.js';
import { runPolling } from '../../src/core/contract/polling-loop.js';
import { instantOf } from '../../src/core/contract/stored-record.js';
import type { AppError } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import { seasonWeekAt } from '../../src/core/keys/season-week.js';
import { awardAchievements } from '../../src/features/achievements/application/award-achievements.js';
import { closeDueSeasons } from '../../src/features/league/application/close-seasons.js';
import { enrollInternally } from '../../src/features/league/application/enroll-member.js';
import type { LeagueContext } from '../../src/features/league/application/league-use-cases.js';
import {
  ensureLeagueMembership,
  getLeagueHistory,
  getLeagueOverview,
} from '../../src/features/league/application/league-use-cases.js';
import {
  parseEnsureLeagueMembership,
  parseGetLeagueHistory,
  parseGetLeagueOverview,
} from '../../src/features/league/presentation/league-requests.js';
import { operationUuid, profileInput, T0, T0_SEC } from '../fixtures/accounts.js';
import { accountDocuments, MemoryDuelStore } from '../fixtures/duel.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { appConfig, groupIdOf, membershipIdOf } from '../fixtures/home.js';
import type { Score } from '../fixtures/league.js';
import { MemoryLeagueStore, scoredWeek } from '../fixtures/league.js';
import { awardNoticePath } from '../fixtures/profile.js';

const DAY = 86_400_000;
const WEEK = seasonWeekAt(T0);
const NEXT_WEEK = seasonWeekAt(WEEK.endsAt);
const AT = instantOf(T0);
const uidOf = (index: number) => `uid-${String(index).padStart(2, '0')}`;
const refuses = (code: string) => expect.objectContaining({ code }) as AppError;
const stored = ({ seasonId, startsAt, endsAt }: typeof WEEK) => ({
  seasonId,
  startsAt: instantOf(startsAt),
  endsAt: instantOf(endsAt),
});

/** The league calls of twelve ready users, with a movable clock. */
class World {
  readonly data: MemoryDuelStore;
  readonly store: MemoryLeagueStore;
  now = T0;
  #operations = 0;

  constructor(documents: Documents = {}) {
    const accounts = Array.from({ length: 12 }, (_, index) =>
      accountDocuments(uidOf(index + 1), index + 1, AT),
    );
    this.data = new MemoryDuelStore({
      'app_config/mobile': appConfig(AT),
      ...(Object.assign({}, ...accounts) as Documents),
      ...documents,
    });
    this.store = new MemoryLeagueStore(this.data);
  }

  read(path: string): Fields {
    return this.data.documents[path] ?? {};
  }

  change(path: string, fields: Fields): void {
    this.data.documents[path] = { ...this.read(path), ...fields };
  }

  membership(uid: string, seasonId = WEEK.seasonId): Fields {
    return this.read(`league_memberships/${membershipIdOf(uid, seasonId)}`);
  }

  tierOf(uid: string): unknown {
    return this.read(`public_profiles/${uid}`)['leagueTier'];
  }

  nextOperation(): string {
    return operationUuid(++this.#operations);
  }

  contextOf(uid: string): LeagueContext {
    return {
      store: this.store,
      identity: { uid, emailVerified: true, authTimeSec: T0_SEC },
      clock: () => this.now,
    };
  }

  #request(payload: unknown, operationId: string | null, buildNumber = 1) {
    return { contractVersion: 1, operationId, client: { platform: 'IOS', buildNumber }, payload };
  }

  ensure(uid: string, operation = this.nextOperation()) {
    return ensureLeagueMembership(this.contextOf(uid), () =>
      parseEnsureLeagueMembership(this.#request({}, operation)),
    );
  }

  overview(uid: string) {
    return getLeagueOverview(this.contextOf(uid), () =>
      parseGetLeagueOverview(this.#request({}, null)),
    );
  }

  history(uid: string, cursor: string | null = null) {
    return getLeagueHistory(this.contextOf(uid), () =>
      parseGetLeagueHistory(this.#request({ cursor }, null)),
    );
  }

  close() {
    return closeDueSeasons({ store: this.store, clock: () => this.now, awardAchievements });
  }
}

const pending = {
  state: 'PENDING_MEMBERSHIP',
  groupId: null,
  groupSize: null,
  ownRank: null,
  lp: null,
  promotionZone: null,
  rows: [],
};

describe('enrollment', () => {
  it('gives a new user SULH, 0 LP and one place (TC-LEAGUE-001, API-LEAGUE-TC-001)', async () => {
    const world = new World();
    const uid = uidOf(1);
    expect(await world.overview(uid)).toEqual({
      ...pending,
      seasonId: WEEK.seasonId,
      startsAt: WEEK.startsAt.toISOString(),
      endsAt: WEEK.endsAt.toISOString(),
      leagueTier: 'SULH',
    });
    const operation = world.nextOperation();
    const overview = await world.ensure(uid, operation);
    expect(overview).toEqual({
      state: 'READY',
      seasonId: '2026-01-12',
      startsAt: '2026-01-11T21:00:00.000Z',
      endsAt: '2026-01-18T21:00:00.000Z',
      leagueTier: 'SULH',
      groupId: groupIdOf('SULH', WEEK.seasonId),
      groupSize: 1,
      ownRank: 1,
      lp: 0,
      promotionZone: 'NOT_APPLICABLE',
      rows: [
        {
          rank: 1,
          isSelf: true,
          userId: uid,
          username: profileInput(1).username,
          avatarPath: null,
          title: 'STAJYER',
          lp: 0,
          wins: 0,
        },
      ],
    });
    expect(world.read(`league_seasons/${WEEK.seasonId}`)).toEqual({
      startsAt: instantOf(WEEK.startsAt),
      endsAt: instantOf(WEEK.endsAt),
      timeZone: 'Europe/Istanbul',
      status: 'OPEN',
      createdAt: AT,
      closedAt: null,
    });
    expect(world.read(`league_groups/${groupIdOf('SULH', WEEK.seasonId)}`)).toEqual({
      seasonId: WEEK.seasonId,
      leagueTier: 'SULH',
      groupNumber: 1,
      capacity: 8,
      memberCount: 1,
      status: 'OPEN',
      createdAt: AT,
      closedAt: null,
    });
    expect(world.membership(uid)).toEqual({
      seasonId: WEEK.seasonId,
      groupId: groupIdOf('SULH', WEEK.seasonId),
      userId: uid,
      leagueTier: 'SULH',
      lp: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      correctCount: 0,
      lpReachedAt: AT,
      joinedAt: AT,
      updatedAt: AT,
      finalRank: null,
      transition: null,
      nextTier: null,
      finalizedAt: null,
    });
    // The same operation, a new one and a read all find the same place.
    for (const again of [world.ensure(uid, operation), world.ensure(uid), world.overview(uid)]) {
      expect(await again).toEqual(overview);
    }
    expect(world.data.list('league_memberships')).toHaveLength(1);
  });

  it('opens the next group for a ninth member (API-LEAGUE-TC-002, TC-LEAGUE-018)', async () => {
    const world = new World();
    for (let index = 1; index <= 9; index += 1) {
      world.now = new Date(T0.getTime() + index);
      await world.ensure(uidOf(index));
    }
    const first = await world.overview(uidOf(8));
    expect(first).toMatchObject({ groupSize: 8, ownRank: 8, promotionZone: 'OUT_OF_ZONE' });
    expect(first.rows.map(({ rank }) => rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const ninth = await world.overview(uidOf(9));
    expect(ninth).toMatchObject({ groupSize: 1, ownRank: 1 });
    expect(ninth.groupId).toBe(key('league-group', WEEK.seasonId, 'SULH', 2));
    expect(await world.ensure(uidOf(10))).toMatchObject({ groupId: ninth.groupId, groupSize: 2 });
    // Nobody changes the group during the week.
    expect((await world.ensure(uidOf(8))).groupId).toBe(first.groupId);
  });

  it('waits for the closing of the last week and then starts at zero', async () => {
    const world = new World();
    const uid = uidOf(1);
    await world.ensure(uid);
    world.now = NEXT_WEEK.startsAt;
    const operation = world.nextOperation();
    const waiting = { ...pending, seasonId: NEXT_WEEK.seasonId, leagueTier: 'SULH' };
    expect(await world.ensure(uid, operation)).toMatchObject(waiting);
    // Somebody new cannot open the new week either.
    expect(await world.ensure(uidOf(2))).toMatchObject(waiting);
    expect(world.data.list('league_seasons')).toHaveLength(1);
    await world.close();
    expect(await world.ensure(uidOf(2))).toMatchObject({ state: 'READY', groupSize: 1 });
    // A finished operation never enrolls later (PDD-LEAGUE-001 4).
    expect(await world.ensure(uid, operation)).toMatchObject(waiting);
    expect(await world.ensure(uid)).toMatchObject({
      state: 'READY',
      seasonId: NEXT_WEEK.seasonId,
      lp: 0,
      groupSize: 2,
    });
    expect(world.membership(uid)['finalRank']).toBe(1);
  });

  it('follows the last evaluated week, also after a pause (API-LEAGUE-TC-009)', async () => {
    const scores = Array.from({ length: 6 }, (_, index) => ({
      uid: uidOf(index + 1),
      wins: 6 - index,
    }));
    const world = new World(scoredWeek('ASLIYE', scores, stored(WEEK), AT));
    world.now = new Date(WEEK.endsAt.getTime() + 15 * DAY);
    await world.close();
    expect(await world.ensure(uidOf(1))).toMatchObject({ leagueTier: 'ISTINAF', lp: 0 });
    expect(await world.ensure(uidOf(4))).toMatchObject({ leagueTier: 'ASLIYE' });
    expect(await world.ensure(uidOf(6))).toMatchObject({ leagueTier: 'SULH' });
    expect(world.data.list('league_seasons').map(({ id }) => id)).toEqual([
      '2026-01-12',
      '2026-02-02',
    ]);
  });

  it('refuses before any effect, and only enrolls outside maintenance', async () => {
    const world = new World();
    const uid = uidOf(1);
    await world.ensure(uid);
    world.change('app_config/mobile', { maintenanceEnabled: true });
    expect(await world.ensure(uid)).toMatchObject({ state: 'READY' });
    expect(await world.overview(uidOf(2))).toMatchObject(pending);
    await expect(world.ensure(uidOf(2))).rejects.toEqual(refuses('MAINTENANCE'));
    world.change('app_config/mobile', { iosMinBuild: 2 });
    for (const call of [world.ensure(uid), world.overview(uid), world.history(uid)]) {
      await expect(call).rejects.toEqual(refuses('UPDATE_REQUIRED'));
    }
    await expect(world.overview('uid-unknown')).rejects.toEqual(refuses('PROFILE_REQUIRED'));
    expect(world.data.list('league_memberships')).toHaveLength(1);
  });

  it('accepts only the exact payloads', () => {
    const request = (payload: unknown, operationId: string | null) => ({
      contractVersion: 1,
      operationId,
      client: { platform: 'IOS', buildNumber: 1 },
      payload,
    });
    for (const call of [
      () => parseEnsureLeagueMembership(request({}, null)),
      () => parseEnsureLeagueMembership(request({ leagueTier: 'YARGITAY' }, operationUuid(1))),
      () => parseGetLeagueOverview(request({ groupId: 'x' }, null)),
      () => parseGetLeagueOverview(request({}, operationUuid(1))),
      () => parseGetLeagueHistory(request({ cursor: 'x' }, null)),
      () => parseGetLeagueHistory(request({}, null)),
    ]) {
      expect(call).toThrow(refuses('INVALID_INPUT'));
    }
  });

  it('enrolls for the worker only an active account that has no place', async () => {
    const world = new World();
    const services = { store: world.store, clock: () => world.now };
    world.data.healths.set(uidOf(2), 'SUSPENDED');
    for (const uid of [uidOf(1), uidOf(1), uidOf(2), 'uid-unknown']) {
      await enrollInternally(services, uid);
    }
    expect(world.data.list('league_memberships').map(({ fields }) => fields['userId'])).toEqual([
      uidOf(1),
    ]);
  });

  it('refuses a broken group instead of showing it', async () => {
    const world = new World();
    await world.ensure(uidOf(1));
    delete world.data.documents[`public_profiles/${uidOf(2)}`];
    const before = { ...world.data.documents };
    for (const [path, fields] of [
      [`league_groups/${groupIdOf('SULH', WEEK.seasonId)}`, { memberCount: 2 }],
      [`league_groups/${groupIdOf('SULH', WEEK.seasonId)}`, { status: 'PAUSED' }],
      [`league_memberships/${membershipIdOf(uidOf(1), WEEK.seasonId)}`, { finalRank: 1 }],
      [`league_memberships/${membershipIdOf(uidOf(1), WEEK.seasonId)}`, { losses: null }],
      [`public_profiles/${uidOf(1)}`, { title: null }],
    ] as const) {
      world.change(path, fields);
      await expect(world.overview(uidOf(1))).rejects.toEqual(refuses('INTERNAL_ERROR'));
      Object.assign(world.data.documents, before);
    }
  });
});

describe('ranking', () => {
  it('shows the same order to every member, with public fields only', async () => {
    const scores: Score[] = [
      { uid: uidOf(1), wins: 2, draws: 2 },
      { uid: uidOf(2), wins: 3 },
      { uid: uidOf(3), wins: 2, draws: 2, correctCount: 9 },
      { uid: uidOf(4), wins: 1, draws: 5 },
    ];
    const world = new World(scoredWeek('SULH', scores, stored(WEEK), AT));
    const order = [2, 3, 1, 4].map(uidOf);
    for (const { uid } of scores) {
      const { rows, ownRank, lp } = await world.overview(uid);
      expect(rows.map(({ userId }) => userId)).toEqual(order);
      expect(rows.filter(({ isSelf }) => isSelf)).toMatchObject([
        { userId: uid, rank: ownRank, lp },
      ]);
    }
    // TC-LEAGUE-006: many points never change the tier during the week.
    expect(await world.overview(uidOf(2))).toMatchObject({ lp: 9, leagueTier: 'SULH' });
    world.change(`public_profiles/${uidOf(2)}`, { username: 'aaa_renamed' });
    const { rows } = await world.overview(uidOf(1));
    expect(rows[0]).toEqual({
      rank: 1,
      isSelf: false,
      userId: uidOf(2),
      username: 'aaa_renamed',
      avatarPath: null,
      title: 'STAJYER',
      lp: 9,
      wins: 3,
    });
  });

  it('decides the transition by size, rank, points and tier (TC-LEAGUE-009..013)', () => {
    const next = (tier: LeagueTier, size: number, lps: readonly number[]) =>
      lps.map((lp, index) => transitionOf(tier, size, { rank: index + 1, lp }).nextTier);
    expect(next('ASLIYE', 8, [9, 8, 7, 6, 5, 4, 3, 2])).toEqual([
      ...['ISTINAF', 'ISTINAF', 'ISTINAF'],
      ...['ASLIYE', 'ASLIYE', 'ASLIYE'],
      ...['SULH', 'SULH'],
    ]);
    expect(next('ASLIYE', 6, [3, 0, 0, 0, 0, 0])).toEqual([
      ...['ISTINAF', 'ASLIYE', 'ASLIYE', 'ASLIYE'],
      ...['SULH', 'SULH'],
    ]);
    expect(next('ASLIYE', 5, [9, 8, 7, 6, 5])).toEqual(Array(5).fill('ASLIYE'));
    expect(next('SULH', 6, [3, 3, 3, 0, 0, 0]).slice(3)).toEqual(Array(3).fill('SULH'));
    expect(next('GENEL_KURUL', 6, [9, 9, 9, 9, 9, 9])).toEqual([
      ...Array<string>(4).fill('GENEL_KURUL'),
      ...['YARGITAY', 'YARGITAY'],
    ]);
    expect(LP_OF).toEqual({ WIN: 3, DRAW: 1, LOSS: 0 });
  });
});

describe('weekly closing', () => {
  const eight = Array.from({ length: 8 }, (_, index) => ({
    uid: uidOf(index + 1),
    wins: Math.max(0, 6 - index),
  }));

  it('finishes every member once and tells who moved (TC-LEAGUE-003..005, 021)', async () => {
    const world = new World(scoredWeek('ASLIYE', eight, stored(WEEK), AT));
    for (const { uid } of eight) {
      world.change(`public_profiles/${uid}`, { leagueTier: 'ASLIYE' });
    }
    world.now = new Date(WEEK.endsAt.getTime() - 1);
    expect(await world.close()).toEqual({
      closedSeasonCount: 0,
      closedGroupCount: 0,
      failedCount: 0,
    });
    world.now = WEEK.endsAt;
    expect(await world.close()).toEqual({
      closedSeasonCount: 1,
      closedGroupCount: 1,
      failedCount: 0,
    });
    const at = instantOf(WEEK.endsAt);
    expect(eight.map(({ uid }) => world.membership(uid)['finalRank'])).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);
    expect(eight.map(({ uid }) => world.tierOf(uid))).toEqual([
      ...Array<string>(3).fill('ISTINAF'),
      ...Array<string>(3).fill('ASLIYE'),
      ...Array<string>(2).fill('SULH'),
    ]);
    expect(world.membership(uidOf(1))).toMatchObject({
      lp: 18,
      transition: 'PROMOTED',
      nextTier: 'ISTINAF',
      finalizedAt: at,
    });
    expect(world.membership(uidOf(4))).toMatchObject({ transition: 'STAYED', nextTier: 'ASLIYE' });
    expect(world.read(`league_seasons/${WEEK.seasonId}`)).toMatchObject({
      status: 'CLOSED',
      closedAt: at,
    });
    expect(world.read(`league_groups/${groupIdOf('ASLIYE', WEEK.seasonId)}`)).toMatchObject({
      status: 'CLOSED',
      memberCount: 8,
    });
    const notices = world.data.list('notifications');
    expect(notices.map(({ fields }) => fields['type']).sort()).toEqual([
      'LEAGUE_DEMOTED',
      'LEAGUE_DEMOTED',
      'LEAGUE_PROMOTED',
      'LEAGUE_PROMOTED',
      'LEAGUE_PROMOTED',
    ]);
    const eventId = key('notification-event', 'LEAGUE_PROMOTED', WEEK.seasonId);
    expect(world.read(`notifications/${key('notification', uidOf(1), eventId)}`)).toEqual({
      userId: uidOf(1),
      eventId,
      type: 'LEAGUE_PROMOTED',
      title: 'Terfi ettin',
      body: 'Haftayı terfi hattında bitirdin ve bir üst lige yükseldin.',
      targetType: 'LEAGUE',
      targetId: WEEK.seasonId,
      readAt: null,
      createdAt: at,
      expiresAt: instantOf(new Date(WEEK.endsAt.getTime() + 90 * DAY)),
    });
    // API-LEAGUE-TC-011: nothing changes when the worker runs again.
    const after = structuredClone(world.data.documents);
    world.now = new Date(world.now.getTime() + 60_000);
    await world.close();
    expect(world.data.documents).toEqual(after);
  });

  // TC-ACH-013
  it('gives the badge of YARGITAY only to who is really promoted there', async () => {
    const world = new World(scoredWeek('ISTINAF', eight, stored(WEEK), AT));
    for (const { uid } of eight) {
      world.change(`public_profiles/${uid}`, { leagueTier: 'ISTINAF' });
    }
    world.now = WEEK.endsAt;
    await world.close();
    await world.close();
    expect(world.data.list('user_badges').map(({ fields }) => fields)).toEqual(
      [1, 2, 3].map((index) => ({
        userId: uidOf(index),
        badgeId: 'APPEAL_PATH',
        awardedAt: instantOf(WEEK.endsAt),
        sourceEventId: WEEK.seasonId,
      })),
    );
    expect(world.data.documents).toHaveProperty([
      awardNoticePath(uidOf(1), 'BADGE_EARNED', 'APPEAL_PATH'),
    ]);
  });

  it('keeps everybody in a group of five (TC-LEAGUE-010, API-LEAGUE-TC-006)', async () => {
    const world = new World(scoredWeek('ASLIYE', eight.slice(0, 5), stored(WEEK), AT));
    world.now = WEEK.endsAt;
    await world.close();
    const results = eight.slice(0, 5).map(({ uid }) => world.membership(uid)['transition']);
    expect(results).toEqual(Array(5).fill('STAYED'));
    expect(world.data.list('notifications')).toHaveLength(0);
  });

  it('never repairs points that do not add up, and blocks only that week', async () => {
    const world = new World(scoredWeek('ASLIYE', eight, stored(WEEK), AT));
    const path = `league_memberships/${membershipIdOf(uidOf(1), WEEK.seasonId)}`;
    world.now = WEEK.endsAt;
    for (const [name, wrong] of [
      ['lp', 19],
      ['wins', 5],
      ['draws', 1],
      ['losses', 1],
      ['correctCount', 1],
    ] as const) {
      const right = world.read(path)[name];
      world.change(path, { [name]: wrong });
      expect(await world.close()).toMatchObject({ closedGroupCount: 0, failedCount: 1 });
      expect(world.membership(uidOf(2))['finalRank']).toBeNull();
      expect(await world.ensure(uidOf(9))).toMatchObject(pending);
      world.change(path, { [name]: right });
    }
    expect(world.read(`league_seasons/${WEEK.seasonId}`)['status']).toBe('CLOSING');
    expect(await world.close()).toMatchObject({ closedSeasonCount: 1, failedCount: 0 });
    world.change(`league_seasons/${WEEK.seasonId}`, { status: 'OPEN', timeZone: 'UTC' });
    expect(await world.close()).toMatchObject({ closedSeasonCount: 0, failedCount: 1 });
  });

  it('keeps the result of a deleted account without creating a profile', async () => {
    const world = new World(scoredWeek('ASLIYE', eight, stored(WEEK), AT));
    delete world.data.documents[`public_profiles/${uidOf(1)}`];
    world.now = WEEK.endsAt;
    await world.close();
    expect(world.membership(uidOf(1))['transition']).toBe('PROMOTED');
    expect(world.data.documents).not.toHaveProperty([`public_profiles/${uidOf(1)}`]);
    expect(world.data.list('notifications')).toHaveLength(4);
  });
});

describe('history', () => {
  it('pages own closed weeks, newest first, 20 at a time', async () => {
    const uid = uidOf(1);
    const documents: Documents = {};
    const weeks = Array.from({ length: 23 }, (_, index) =>
      seasonWeekAt(new Date(T0.getTime() + index * 7 * DAY)),
    );
    for (const [index, week] of weeks.entries()) {
      const at = instantOf(new Date(week.startsAt.getTime() + DAY));
      Object.assign(documents, scoredWeek('SULH', [{ uid, wins: index % 3 }], stored(week), at));
    }
    const world = new World(documents);
    // The running week and one that is still being closed never show up.
    const last = weeks[22]?.endsAt ?? T0;
    world.now = new Date(last.getTime() - 1);
    await world.close();
    world.change(`league_seasons/${weeks[21]?.seasonId ?? ''}`, { status: 'CLOSING' });
    const first = await world.history(uid);
    expect(first.items).toHaveLength(20);
    expect(first.items[0]).toEqual({
      seasonId: weeks[20]?.seasonId,
      startsAt: weeks[20]?.startsAt.toISOString(),
      endsAt: weeks[20]?.endsAt.toISOString(),
      leagueTier: 'SULH',
      lp: 6,
      finalRank: 1,
      transition: 'STAYED',
      nextTier: 'SULH',
      finalizedAt: world.now.toISOString(),
    });
    expect(first.nextCursor).toBe(membershipIdOf(uid, weeks[1]?.seasonId));
    const second = await world.history(uid, first.nextCursor);
    expect(second.items.map(({ seasonId }) => seasonId)).toEqual([weeks[0]?.seasonId]);
    expect(second.nextCursor).toBeNull();
    expect(await world.history(uidOf(2))).toEqual({ items: [], nextCursor: null });
    for (const [caller, cursor] of [
      [uidOf(2), first.nextCursor],
      [uid, membershipIdOf(uid, weeks[22]?.seasonId)],
      [uid, 'a'.repeat(64)],
    ] as const) {
      await expect(world.history(caller, cursor)).rejects.toEqual(refuses('INVALID_INPUT'));
    }
  });
});

describe('polling loop', () => {
  it('never overlaps rounds and stops at once during the pause', async () => {
    const stop = new AbortController();
    let rounds = 0;
    const round = () => {
      rounds += 1;
      if (rounds === 2) {
        setTimeout(() => {
          stop.abort();
        }, 0);
      }
      return Promise.resolve();
    };
    await runPolling(round, 5, stop.signal);
    expect(rounds).toBe(2);
    await runPolling(round, 60_000, stop.signal);
    expect(rounds).toBe(3);
  });
});
