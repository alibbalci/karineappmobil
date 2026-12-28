import { describe, expect, it } from 'vitest';

import { instantOf } from '../../src/core/contract/stored-record.js';
import type { AppError } from '../../src/core/errors/app-error.js';
import type { ProfileContext } from '../../src/features/profile/application/get-my-profile-overview.js';
import { getMyProfileOverview } from '../../src/features/profile/application/get-my-profile-overview.js';
import { updateMyProfile } from '../../src/features/profile/application/update-my-profile.js';
import {
  parseGetMyProfileOverview,
  parseUpdateMyProfile,
} from '../../src/features/profile/presentation/profile-requests.js';
import { emailOf, operationUuid, profileInput, T0, T0_SEC } from '../fixtures/accounts.js';
import { accountDocuments, MemoryDuelStore } from '../fixtures/duel.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { appConfig, courseDocuments } from '../fixtures/home.js';
import { courseCounters, MemoryProfileStore } from '../fixtures/profile.js';

const [A, B] = ['uid-a', 'uid-b'];
const HOUR = 3_600_000;
const AT = instantOf(T0);
const LATER = new Date(T0.getTime() + HOUR);
const USER = `users/${A}`;
const refuses = (code: string) => expect.objectContaining({ code }) as AppError;

class World {
  readonly data: MemoryDuelStore;
  readonly store: MemoryProfileStore;
  now = T0;

  constructor(documents: Documents = {}) {
    this.data = new MemoryDuelStore({
      'app_config/mobile': appConfig(AT),
      ...courseDocuments('ders-b', 2, AT),
      ...courseDocuments('ders-a', 2, AT),
      ...courseDocuments('ders-ilk', 1, AT),
      ...courseDocuments('ders-arsiv', 0, AT, false),
      ...courseDocuments('ders-arsiv-bos', 0, AT, false),
      ...accountDocuments(A, 1, AT),
      ...accountDocuments(B, 2, AT),
      ...documents,
    });
    this.store = new MemoryProfileStore(this.data);
  }

  read(path: string): Fields {
    return this.data.documents[path] ?? {};
  }

  change(path: string, fields: Fields): void {
    this.data.documents[path] = { ...this.read(path), ...fields };
  }

  statistics(name: string, fields: Fields): void {
    const path = `user_statistics/${A}`;
    this.change(path, { [name]: { ...(this.read(path)[name] as Fields), ...fields } });
  }

  get context(): ProfileContext {
    return {
      store: this.store,
      identity: { uid: A, emailVerified: true, authTimeSec: T0_SEC },
      now: this.now,
      readOwnEmail: (uid) => Promise.resolve(emailOf(uid === A ? 1 : 2)),
    };
  }

  #request(payload: unknown, operationId: string | null) {
    const client = { platform: 'IOS', buildNumber: 1 };
    return { contractVersion: 1, operationId, client, payload };
  }

  overview(payload: unknown = {}) {
    return getMyProfileOverview(this.context, () =>
      parseGetMyProfileOverview(this.#request(payload, null)),
    );
  }

  update(payload: unknown, operation = 1) {
    return updateMyProfile(this.context, () =>
      parseUpdateMyProfile(this.#request(payload, operationUuid(operation))),
    );
  }
}

const noDuels = {
  wins: 0,
  draws: 0,
  losses: 0,
  forfeitWins: 0,
  forfeitLosses: 0,
  totalCount: 0,
  winRatePercent: null,
};
const noAnswers = {
  correctCount: 0,
  wrongCount: 0,
  blankCount: 0,
  totalCount: 0,
  accuracyPercent: null,
};

describe('overview', () => {
  it('shows a new account real zeros and no rates', async () => {
    expect(await new World().overview()).toEqual({
      profile: {
        ...profileInput(1),
        email: emailOf(1),
        avatarPath: null,
        leagueTier: 'SULH',
        title: 'STAJYER',
        membershipPlan: 'FREE',
      },
      practice: { ...noAnswers, completedSessionCount: 0, abandonedSessionCount: 0 },
      friendly: noDuels,
      ranked: noDuels,
      streak: { currentDays: 0, lastActivityDayKey: null },
      titleProgress: {
        distinctCorrectCount: 0,
        currentTitle: 'STAJYER',
        nextTitle: 'AVUKAT',
        nextThreshold: 100,
        remainingDistinctCorrect: 100,
      },
      coursePerformance: ['ders-ilk', 'ders-a', 'ders-b'].map((courseId) => ({
        courseId,
        name: `Ders ${courseId}`,
        isActive: true,
        ...noAnswers,
      })),
    });
  });

  it('keeps the three modes apart and rounds every rate down', async () => {
    const world = new World({
      ...courseCounters(A, 'ders-a', [1, 1, 0], AT),
      ...courseCounters(A, 'ders-arsiv', [1, 0, 0], AT),
      ...courseCounters(B, 'ders-b', [9, 9, 9], AT),
    });
    world.statistics('practice', {
      correctCount: 2,
      wrongCount: 1,
      completedSessionCount: 1,
      abandonedSessionCount: 2,
    });
    world.statistics('friendly', { wins: 2, draws: 1, forfeitWins: 1 });
    world.statistics('ranked', { losses: 3, forfeitLosses: 2 });
    const overview = await world.overview();
    expect(overview.practice).toEqual({
      correctCount: 2,
      wrongCount: 1,
      blankCount: 0,
      totalCount: 3,
      accuracyPercent: 66,
      completedSessionCount: 1,
      abandonedSessionCount: 2,
    });
    // Forfeits are inside the wins and losses, not added to them.
    expect(overview.friendly).toMatchObject({ totalCount: 3, winRatePercent: 66, forfeitWins: 1 });
    expect(overview.ranked).toMatchObject({ totalCount: 3, winRatePercent: 0, forfeitLosses: 2 });
    expect(
      overview.coursePerformance.map(({ courseId, isActive, accuracyPercent }) => [
        courseId,
        isActive,
        accuracyPercent,
      ]),
    ).toEqual([
      ['ders-ilk', true, null],
      ['ders-a', true, 50],
      ['ders-b', true, null],
      ['ders-arsiv', false, 100],
    ]);
  });

  it('ends the visible streak at midnight in Istanbul after a day off', async () => {
    const world = new World();
    world.change(`user_statistics/${A}`, { currentStreak: 4, lastActivityDayKey: '2026-01-14' });
    world.now = new Date('2026-01-15T20:59:59.999Z');
    expect((await world.overview()).streak.currentDays).toBe(4);
    world.now = new Date('2026-01-15T21:00:00.000Z');
    expect((await world.overview()).streak).toEqual({
      currentDays: 0,
      lastActivityDayKey: '2026-01-14',
    });
  });

  it('fails instead of showing lost or broken projections as zero', async () => {
    const world = new World(courseCounters(A, 'ders-a', [1, 0, 0], AT));
    // The course knows an answer that the total does not, and the reverse.
    await expect(world.overview()).rejects.toEqual(refuses('INTERNAL_ERROR'));
    world.statistics('practice', { correctCount: 1 });
    await world.overview();
    delete world.data.documents[`users/${A}/course_statistics/ders-a`];
    await expect(world.overview()).rejects.toEqual(refuses('INTERNAL_ERROR'));
    world.statistics('practice', { correctCount: 0 });
    world.statistics('ranked', { forfeitWins: 1 });
    await expect(world.overview()).rejects.toEqual(refuses('INTERNAL_ERROR'));
    delete world.data.documents[`user_statistics/${A}`];
    await expect(world.overview()).rejects.toEqual(refuses('INTERNAL_ERROR'));
  });

  it('accepts no other user and stays open in maintenance', async () => {
    const world = new World();
    await expect(world.overview({ userId: B })).rejects.toEqual(refuses('INVALID_INPUT'));
    world.change('app_config/mobile', { maintenanceEnabled: true });
    await world.overview();
    world.change('app_config/mobile', { iosMinBuild: 2 });
    await expect(world.overview()).rejects.toEqual(refuses('UPDATE_REQUIRED'));
  });
});

describe('name edit', () => {
  it('changes only the two names, trimmed', async () => {
    const world = new World();
    const [user, profile] = [world.read(USER), world.read(`public_profiles/${A}`)];
    world.now = LATER;
    expect(await world.update({ firstName: '  Çağla Nur ', lastName: 'Öz' })).toEqual({
      firstName: 'Çağla Nur',
      lastName: 'Öz',
      updatedAt: LATER.toISOString(),
    });
    expect(world.read(USER)).toEqual({
      ...user,
      firstName: 'Çağla Nur',
      lastName: 'Öz',
      updatedAt: instantOf(LATER),
    });
    expect(world.read(`public_profiles/${A}`)).toEqual(profile);
    const [operation] = world.data.list('api_operations');
    expect(operation?.fields).toMatchObject({ resourceType: 'PROFILE', resourceId: A });
    expect(JSON.stringify(operation)).not.toContain('Çağla');
  });

  it('answers a repeated request without undoing a newer edit', async () => {
    const world = new World();
    const first = { firstName: 'Birinci', lastName: 'Test' };
    await world.update(first, 1);
    world.now = LATER;
    await world.update({ firstName: 'İkinci', lastName: 'Test' }, 2);
    // The same names with other spaces are the same request.
    expect(await world.update({ ...first, firstName: ' Birinci ' }, 1)).toMatchObject({
      firstName: 'İkinci',
      updatedAt: LATER.toISOString(),
    });
    expect(world.read(USER)['firstName']).toBe('İkinci');
    await expect(world.update({ firstName: 'Üçüncü', lastName: 'Test' }, 1)).rejects.toEqual(
      refuses('OPERATION_ID_REUSED'),
    );
  });

  it('refuses invalid names, extra fields and maintenance without a write', async () => {
    const world = new World();
    const before = { ...world.data.documents };
    await expect(world.update({ firstName: 'A', lastName: ' ' })).rejects.toMatchObject({
      code: 'INVALID_INPUT',
      fieldErrors: { firstName: 'INVALID_FORMAT', lastName: 'INVALID_FORMAT' },
    });
    const names = { firstName: 'Ada', lastName: 'Test' };
    for (const payload of [
      { firstName: 'Ada' },
      { ...names, username: 'yeni_ad' },
      { ...names, email: 'x@example.test' },
      { ...names, title: 'HAKIM' },
      { ...names, firstName: 'x'.repeat(51) },
      { ...names, lastName: 'A\nB' },
    ]) {
      await expect(world.update(payload)).rejects.toEqual(refuses('INVALID_INPUT'));
    }
    expect(world.data.documents).toEqual(before);
    world.change('app_config/mobile', { maintenanceEnabled: true });
    await expect(world.update(names)).rejects.toEqual(refuses('MAINTENANCE'));
  });
});
