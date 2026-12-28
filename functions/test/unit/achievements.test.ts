import { describe, expect, it } from 'vitest';

import type { AchievementEvent } from '../../src/core/contract/achievement-events.js';
import { studyEvents } from '../../src/core/contract/achievement-events.js';
import { instantOf } from '../../src/core/contract/stored-record.js';
import { higherTitle, titleProgress } from '../../src/core/contract/title-progress.js';
import type { AppError } from '../../src/core/errors/app-error.js';
import { awardAchievements } from '../../src/features/achievements/application/award-achievements.js';
import { backfillAchievements } from '../../src/features/achievements/application/backfill-achievements.js';
import { getAchievementOverview } from '../../src/features/achievements/application/get-achievement-overview.js';
import { badgeDefinitions } from '../../src/features/achievements/domain/badge-catalog.js';
import { parseGetAchievementOverview } from '../../src/features/achievements/presentation/achievement-requests.js';
import { T0, T0_SEC } from '../fixtures/accounts.js';
import { accountDocuments, MemoryDuelStore } from '../fixtures/duel.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { appConfig, membershipIdOf } from '../fixtures/home.js';
import { finishedSession } from '../fixtures/practice.js';
import {
  awardNoticePath,
  awardPath,
  finishedSeat,
  MemoryAchievementStore,
  pointEvent,
  storedAward,
} from '../fixtures/profile.js';

const [A, B] = ['uid-a', 'uid-b'];
const DAY_MS = 86_400_000;
const AT = instantOf(T0);
const daysAgo = (days: number) => instantOf(new Date(T0.getTime() - days * DAY_MS));
const refuses = (code: string) => expect.objectContaining({ code }) as AppError;

class World {
  readonly data: MemoryDuelStore;
  readonly store: MemoryAchievementStore;
  now = T0;

  constructor(documents: Documents = {}) {
    this.data = new MemoryDuelStore({
      'app_config/mobile': appConfig(AT),
      ...badgeDefinitions(AT),
      ...accountDocuments(A, 1, AT),
      ...accountDocuments(B, 2, AT),
      ...documents,
    });
    this.store = new MemoryAchievementStore(this.data);
  }

  read(path: string): Fields {
    return this.data.documents[path] ?? {};
  }

  change(path: string, fields: Fields): void {
    this.data.documents[path] = { ...this.read(path), ...fields };
  }

  statistics(fields: Fields): void {
    this.change(`user_statistics/${A}`, fields);
  }

  overview(payload: unknown = {}) {
    const identity = { uid: A, emailVerified: true as const, authTimeSec: T0_SEC };
    const client = { platform: 'IOS', buildNumber: 1 };
    return getAchievementOverview(this.store, identity, this.now, () =>
      parseGetAchievementOverview({ contractVersion: 1, operationId: null, client, payload }),
    );
  }

  async badge(badgeId: string) {
    return (await this.overview()).badges.find((badge) => badge.badgeId === badgeId);
  }

  award(...events: AchievementEvent[]): Promise<number> {
    return this.store.write((reader) => awardAchievements(reader, A, events, this.now));
  }

  backfill() {
    return backfillAchievements({ store: this.store, clock: () => this.now, awardAchievements });
  }

  count(collection: string): number {
    return this.data.list(collection).length;
  }
}

const distinctCorrect = (value: number): AchievementEvent => ({
  metric: 'DISTINCT_CORRECT',
  value,
  sourceEventId: 'answer',
});

describe('titles', () => {
  it.each([
    [0, 'STAJYER', 'AVUKAT', 100, 100],
    [99, 'STAJYER', 'AVUKAT', 100, 1],
    [100, 'AVUKAT', 'KIDEMLI_AVUKAT', 500, 400],
    [499, 'AVUKAT', 'KIDEMLI_AVUKAT', 500, 1],
    [500, 'KIDEMLI_AVUKAT', 'HAKIM', 1000, 500],
    [999, 'KIDEMLI_AVUKAT', 'HAKIM', 1000, 1],
    [1000, 'HAKIM', null, null, null],
  ])('%i different correct answers mean %s', (count, title, next, threshold, remaining) => {
    expect(titleProgress(higherTitle('STAJYER', count) ?? 'STAJYER', count)).toEqual({
      distinctCorrectCount: count,
      currentTitle: title,
      nextTitle: next,
      nextThreshold: threshold,
      remainingDistinctCorrect: remaining,
    });
  });

  it('never falls and never accepts an unknown title', () => {
    expect(higherTitle('HAKIM', 120)).toBeNull();
    expect(titleProgress('AVUKAT', 98)).toMatchObject({
      currentTitle: 'AVUKAT',
      remainingDistinctCorrect: 402,
    });
    expect(() => titleProgress('AVUKAT ', 98)).toThrow(refuses('INTERNAL_ERROR'));
  });
});

describe('awards', () => {
  it('gives title, badge and one notice for each, exactly once', async () => {
    const world = new World();
    expect(await world.award(distinctCorrect(99))).toBe(0);
    expect(await world.award(distinctCorrect(100))).toBe(4);
    expect(world.read(`public_profiles/${A}`)).toMatchObject({ title: 'AVUKAT', updatedAt: AT });
    expect(world.read(awardPath(A, 'LAW_SCHOLAR'))).toEqual({
      userId: A,
      badgeId: 'LAW_SCHOLAR',
      awardedAt: AT,
      sourceEventId: 'answer',
    });
    expect(world.read(awardNoticePath(A, 'TITLE_EARNED', 'AVUKAT'))).toMatchObject({
      userId: A,
      type: 'TITLE_EARNED',
      targetType: 'PROFILE',
      targetId: null,
      readAt: null,
      createdAt: AT,
      expiresAt: daysAgo(-90),
    });
    expect(world.read(awardNoticePath(A, 'BADGE_EARNED', 'LAW_SCHOLAR'))).toMatchObject({
      type: 'BADGE_EARNED',
      targetType: 'BADGES',
      targetId: null,
    });
    expect(await world.award(distinctCorrect(101))).toBe(0);
    expect(await world.award(distinctCorrect(1000))).toBe(2);
    expect(world.read(`public_profiles/${A}`)['title']).toBe('HAKIM');
    expect(await world.award(distinctCorrect(500))).toBe(0);
    expect(world.count('user_badges')).toBe(1);
    expect(world.count('notifications')).toBe(3);
  });

  it('does not give a badge that is switched off, but keeps an earned one', async () => {
    const world = new World(storedAward(A, 'FIRST_FILE', AT));
    world.change('badge_definitions/PRECEDENT', { isActive: false });
    const event = { metric: 'DUEL_CORRECT', value: 5, sourceEventId: 'duel' } as const;
    expect(await world.award(event)).toBe(0);
    expect(await world.badge('FIRST_FILE')).toMatchObject({ earned: true });
  });

  it('turns only real changes of the statistics into events', () => {
    const before = new World().read(`user_statistics/${A}`);
    expect(studyEvents(before, { updatedAt: AT }, 'x')).toEqual([]);
    const change = { distinctCorrectCount: 1, currentStreak: 1, lastActivityDayKey: '2026-01-15' };
    expect(studyEvents(before, change, 'x')).toEqual([
      { metric: 'DISTINCT_CORRECT', value: 1, sourceEventId: 'x' },
      { metric: 'STUDY_STREAK', value: 1, sourceEventId: 'x' },
    ]);
  });
});

describe('overview', () => {
  it('shows a new user six locked badges in the fixed order', async () => {
    const { titleProgress: progress, badges } = await new World().overview();
    expect(progress).toMatchObject({ currentTitle: 'STAJYER', distinctCorrectCount: 0 });
    expect(badges.map(({ badgeId, name, targetValue }) => [badgeId, name, targetValue])).toEqual([
      ['FIRST_FILE', 'İlk Dosya', 1],
      ['PRECEDENT', 'Emsal Karar', 5],
      ['CASE_LAW_STREAK', 'İçtihat Serisi', 5],
      ['CONSISTENT_LAWYER', 'İstikrarlı Hukukçu', 7],
      ['LAW_SCHOLAR', 'Hukuk Kurdu', 100],
      ['APPEAL_PATH', 'Temyiz Yolunda', 3],
    ]);
    for (const badge of badges) {
      expect(badge).toMatchObject({
        earned: false,
        awardedAt: null,
        progressValue: 0,
        progressPercent: 0,
      });
    }
  });

  it('counts only the current progress of every metric', async () => {
    const world = new World({
      ...finishedSeat(A, 'duel-1', 3, 'RESOLVED', AT),
      ...finishedSeat(B, 'duel-2', 5, 'RESOLVED', AT),
      ...pointEvent(A, 'ranked-1', 'WIN', daysAgo(4)),
      ...pointEvent(A, 'ranked-2', 'DRAW', daysAgo(3)),
      ...pointEvent(A, 'ranked-3', 'WIN', daysAgo(2)),
      ...pointEvent(A, 'ranked-4', 'WIN', daysAgo(1)),
      ...pointEvent(B, 'ranked-5', 'LOSS', AT),
    });
    world.statistics({
      distinctCorrectCount: 67,
      currentStreak: 3,
      lastActivityDayKey: '2026-01-14',
    });
    world.change(`public_profiles/${A}`, { leagueTier: 'ISTINAF' });
    const { badges } = await world.overview();
    expect(badges.map(({ progressValue }) => progressValue)).toEqual([0, 3, 2, 3, 67, 2]);
    expect(badges.map(({ progressPercent }) => progressPercent)).toEqual([0, 60, 40, 42, 67, 66]);
    // A whole day without an answer ends the visible streak.
    world.now = new Date(T0.getTime() + DAY_MS);
    expect(await world.badge('CONSISTENT_LAWYER')).toMatchObject({ progressValue: 0 });
  });

  it('never reveals the score of a duel without a verdict', async () => {
    const seats = Array.from({ length: 21 }, (_, index) =>
      finishedSeat(A, `active-${String(index).padStart(2, '0')}`, 5, 'ACTIVE', AT),
    );
    const world = new World(Object.assign({}, ...seats) as Documents);
    expect(await world.badge('PRECEDENT')).toMatchObject({ progressValue: 0, earned: false });
    // One behind the first page of twenty still counts.
    Object.assign(world.data.documents, finishedSeat(A, 'late', 5, 'RESOLVED', AT));
    expect(await world.badge('PRECEDENT')).toMatchObject({ progressValue: 5, earned: false });
  });

  it('keeps an earned badge complete whatever happens later', async () => {
    const world = new World(storedAward(A, 'CASE_LAW_STREAK', daysAgo(9)));
    Object.assign(world.data.documents, pointEvent(A, 'lost', 'LOSS', AT));
    expect(await world.badge('CASE_LAW_STREAK')).toMatchObject({
      earned: true,
      awardedAt: '2026-01-06T09:00:00.000Z',
      progressValue: 5,
      progressPercent: 100,
    });
  });

  it('refuses payloads, old builds and broken records, but not maintenance', async () => {
    const world = new World();
    await expect(world.overview({ userId: B })).rejects.toEqual(refuses('INVALID_INPUT'));
    world.change('app_config/mobile', { maintenanceEnabled: true });
    await world.overview();
    world.change('app_config/mobile', { iosMinBuild: 2 });
    await expect(world.overview()).rejects.toEqual(refuses('UPDATE_REQUIRED'));
    world.change('app_config/mobile', { iosMinBuild: 1 });
    for (const [path, fields] of [
      ['badge_definitions/PRECEDENT', { threshold: 4 }],
      [`public_profiles/${A}`, { title: null }],
      [`user_statistics/${A}`, { distinctCorrectCount: -1 }],
    ] as const) {
      const before = world.read(path);
      world.change(path, fields);
      await expect(world.overview()).rejects.toEqual(refuses('INTERNAL_ERROR'));
      world.change(path, before);
    }
    delete world.data.documents['badge_definitions/APPEAL_PATH'];
    await expect(world.overview()).rejects.toEqual(refuses('INTERNAL_ERROR'));
  });
});

describe('backfill', () => {
  const activity = (dayKey: string, at: unknown): Documents => ({
    [`users/${A}/daily_activity/${dayKey}`]: {
      practiceAnsweredCount: 1,
      duelAnsweredCount: 0,
      firstActivityAt: at,
      lastActivityAt: at,
    },
  });

  it('gives what older records prove, at the time they prove it', async () => {
    const wins = [9, 8, 7, 6, 5, 4].map((days) =>
      pointEvent(A, `ranked-${String(days)}`, 'WIN', daysAgo(days)),
    );
    const days = [8, 7, 6, 5, 4, 3, 2].map((count) =>
      activity(`2026-01-${String(15 - count).padStart(2, '0')}`, daysAgo(count)),
    );
    const world = new World(
      Object.assign(
        {
          ...finishedSession(A, 'session-late', [1], daysAgo(1)),
          ...finishedSession(A, 'session-first', [1], daysAgo(3)),
          ...finishedSeat(A, 'duel-late', 5, 'RESOLVED', daysAgo(1)),
          ...finishedSeat(A, 'duel-first', 5, 'RESOLVED', daysAgo(2)),
          ...finishedSeat(A, 'duel-open', 5, 'ACTIVE', daysAgo(5)),
          [`league_memberships/${membershipIdOf(A, '2026-01-05')}`]: {
            seasonId: '2026-01-05',
            groupId: 'group',
            userId: A,
            leagueTier: 'ISTINAF',
            lp: 3,
            wins: 1,
            draws: 0,
            losses: 0,
            correctCount: 5,
            lpReachedAt: daysAgo(6),
            joinedAt: daysAgo(9),
            updatedAt: daysAgo(3),
            finalRank: 1,
            transition: 'PROMOTED',
            nextTier: 'YARGITAY',
            finalizedAt: daysAgo(3),
          },
        },
        ...wins,
        ...days,
      ) as Documents,
    );
    world.statistics({ distinctCorrectCount: 500 });
    expect(await world.backfill()).toEqual({ userCount: 2, changedCount: 1, failedCount: 0 });
    const awards = Object.fromEntries(
      world.data
        .list('user_badges')
        .map(({ fields }) => [fields['badgeId'], [fields['awardedAt'], fields['sourceEventId']]]),
    ) as Record<string, unknown>;
    expect(awards).toMatchObject({
      FIRST_FILE: [daysAgo(3), 'session-first'],
      PRECEDENT: [daysAgo(2), 'duel-first'],
      CASE_LAW_STREAK: [daysAgo(5), expect.any(String) as string],
      CONSISTENT_LAWYER: [daysAgo(2), '2026-01-13'],
      LAW_SCHOLAR: [AT, A],
      APPEAL_PATH: [daysAgo(3), '2026-01-05'],
    });
    expect(world.read(`public_profiles/${A}`)['title']).toBe('KIDEMLI_AVUKAT');
    const documents = { ...world.data.documents };
    expect(await world.backfill()).toMatchObject({ changedCount: 0, failedCount: 0 });
    expect(world.data.documents).toEqual(documents);
  });

  it('gives nothing without proof and goes on after a broken user', async () => {
    const world = new World({
      ...finishedSession(B, 'session-left', [1], AT, { status: 'ABANDONED' }),
      ...activity('2026-01-01', AT),
      ...activity('2026-01-03', AT),
    });
    world.statistics({ distinctCorrectCount: -1 });
    expect(await world.backfill()).toEqual({ userCount: 2, changedCount: 0, failedCount: 1 });
    world.statistics({ distinctCorrectCount: 0 });
    world.change(`users/${B}`, { status: 'SUSPENDED' });
    expect(await world.backfill()).toMatchObject({ changedCount: 0, failedCount: 0 });
    expect(world.count('user_badges')).toBe(0);
  });
});
