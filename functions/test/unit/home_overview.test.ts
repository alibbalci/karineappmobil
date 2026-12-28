import { describe, expect, it } from 'vitest';

import type { ReadyAccount } from '../../src/core/auth/ready-account.js';
import type { VerifiedIdentity } from '../../src/core/auth/verified-identity.js';
import { AppError } from '../../src/core/errors/app-error.js';
import { getHomeOverview } from '../../src/features/home/application/get-home-overview.js';
import type { HomeReader } from '../../src/features/home/application/home-store.js';
import type { HomeOverviewData } from '../../src/features/home/domain/home-overview.js';
import { seasonWeekAt } from '../../src/features/home/domain/league-standing.js';
import type { Instant, StoredRecord } from '../../src/features/home/domain/stored-record.js';
import { instantOf } from '../../src/features/home/domain/stored-record.js';
import { parseGetHomeOverview } from '../../src/features/home/presentation/home-requests.js';
import { completeRecords, T0_SEC } from '../fixtures/accounts.js';
import type { Documents, Fields, Standing } from '../fixtures/home.js';
import {
  appConfig,
  courseDocuments,
  FRIEND,
  groupDocuments,
  groupIdOf,
  HOME_T0,
  invitation,
  membershipIdOf,
  notification,
  practiceSession,
  progress,
  progressPath,
  questionDocuments,
  questionIdOf,
  season,
  SEASON_ID,
  topicIdOf,
  versionIdOf,
} from '../fixtures/home.js';

const UID = 'uid-a';
const COURSE = 'anayasa-hukuku';
const identity: VerifiedIdentity = { uid: UID, emailVerified: true, authTimeSec: T0_SEC };
const AT = instantOf(HOME_T0);
const later = (milliseconds: number): Instant =>
  instantOf(new Date(HOME_T0.getTime() + milliseconds));
const BASE: Documents = { 'app_config/mobile': appConfig(AT) };

const request = (overrides: Fields = {}) => ({
  contractVersion: 1,
  operationId: null,
  client: { platform: 'ANDROID', buildNumber: 5 },
  payload: {},
  ...overrides,
});

interface Scenario {
  readonly documents?: Documents;
  readonly user?: Fields;
  readonly leagueTier?: string;
  readonly now?: Date;
  readonly data?: unknown;
  readonly guard?: () => ReadyAccount;
}

/**
 * Serves whole collections, so the domain has to reject what a query would
 * have filtered out.
 */
function readerOf(scenario: Scenario): HomeReader {
  const documents: Documents = { ...BASE, ...scenario.documents };
  const { user, publicProfile } = completeRecords(UID, 1, AT);
  const read = (path: string) => Promise.resolve(documents[path] ?? null);
  const list = (collection: string): StoredRecord[] =>
    Object.entries(documents)
      .filter(([path]) => path.slice(0, path.lastIndexOf('/')) === collection)
      .map(([path, fields]) => ({ id: path.slice(collection.length + 1), fields }));
  const all = (collection: string) => Promise.resolve(list(collection));
  const byIds = (collection: string, ids: readonly string[]) =>
    Promise.resolve(
      new Map(
        list(collection).flatMap(({ id, fields }) => (ids.includes(id) ? [[id, fields]] : [])),
      ),
    );
  return {
    readyAccount: () =>
      Promise.resolve().then(
        scenario.guard ??
          (() => ({
            user: { ...user, ...scenario.user },
            publicProfile: { ...publicProfile, leagueTier: scenario.leagueTier ?? 'SULH' },
          })),
      ),
    appConfig: () => read('app_config/mobile'),
    unreadNotifications: () => all('notifications'),
    pendingDuels: () => all('duels'),
    practiceSession: (id) => read(`practice_sessions/${id}`),
    activeCourses: () => all('courses'),
    activeTopics: () => all('topics'),
    publishedQuestions: () => all('questions'),
    questionVersions: (ids) => byIds('question_versions', ids),
    solutionLinks: (ids) => byIds('question_solutions', ids),
    questionProgress: (uid, ids) => byIds(`users/${uid}/question_progress`, ids),
    leagueSeason: (id) => read(`league_seasons/${id}`),
    leagueMembership: (id) => read(`league_memberships/${id}`),
    leagueGroup: (id) => read(`league_groups/${id}`),
    leagueGroupMembers: async (groupId) =>
      (await all('league_memberships')).filter(({ fields }) => fields['groupId'] === groupId),
  };
}

const overview = (scenario: Scenario = {}): Promise<HomeOverviewData> =>
  getHomeOverview(
    { readSnapshot: (work) => work(readerOf(scenario)) },
    identity,
    scenario.now ?? HOME_T0,
    () => parseGetHomeOverview(scenario.data ?? request()),
  );

/** The refusal code, or a marker when the call unexpectedly succeeds. */
const refusal = (scenario: Scenario): Promise<string> =>
  overview(scenario).then(
    () => 'accepted',
    (error: unknown) => (error instanceof AppError ? error.code : 'defect'),
  );

const change = (documents: Documents, path: string, overrides: Fields): Documents => ({
  ...documents,
  [path]: { ...documents[path], ...overrides },
});

function catalog(questionCount: number, answered: number): Documents {
  const documents = courseDocuments(COURSE, 1, AT);
  for (let number = 1; number <= questionCount; number += 1) {
    Object.assign(documents, questionDocuments(COURSE, number, AT));
    if (number <= answered) {
      documents[progressPath(UID, COURSE, number)] = progress(1, AT);
    }
  }
  return documents;
}

const progressOf = async (documents: Documents) => {
  const [course] = (await overview({ documents })).courses;
  return [course?.distinctAnsweredCount, course?.eligibleQuestionCount, course?.progressPercent];
};

describe('access order', () => {
  it('returns only the contract fields for a new account (API-HOME-TC-003/006)', async () => {
    expect(await overview()).toEqual({
      firstName: 'Ada',
      unreadNotificationCount: 0,
      activePractice: null,
      courses: [],
      leagueCard: {
        state: 'PENDING_MEMBERSHIP',
        leagueTier: 'SULH',
        seasonId: null,
        lp: null,
        rank: null,
        groupSize: null,
        promotionZone: null,
        incomingInviteCount: 0,
      },
    });
  });

  it('judges the account before the request, and the request before the config', async () => {
    const suspended = () => {
      throw new AppError('ACCOUNT_SUSPENDED');
    };
    const documents = { 'app_config/mobile': appConfig(AT, { maintenanceEnabled: true }) };
    expect(await refusal({ guard: suspended, data: null, documents })).toBe('ACCOUNT_SUSPENDED');
    expect(await refusal({ data: request({ contractVersion: 2 }), documents })).toBe(
      'INVALID_CONTRACT_VERSION',
    );
  });

  it('accepts only an empty payload and a null operation', async () => {
    for (const overrides of [
      { payload: { uid: 'uid-b' } },
      { payload: { role: 'APP_ADMIN' } },
      { operationId: '00000000-0000-4000-8000-000000000001' },
      { client: { platform: 'WEB', buildNumber: 1 } },
      { client: { platform: 'IOS', buildNumber: 0 } },
      { extra: true },
    ]) {
      expect(await refusal({ data: request(overrides) })).toBe('INVALID_INPUT');
    }
  });

  it('puts an unusable config before update, and update before maintenance', async () => {
    const withConfig = (config: Fields, platform = 'ANDROID') =>
      refusal({
        documents: { 'app_config/mobile': config },
        data: request({ client: { platform, buildNumber: 5 } }),
      });
    expect(await withConfig(appConfig(AT, { androidMinBuild: 6, maintenanceEnabled: true }))).toBe(
      'UPDATE_REQUIRED',
    );
    expect(await withConfig(appConfig(AT, { iosMinBuild: 6 }), 'IOS')).toBe('UPDATE_REQUIRED');
    expect(await withConfig(appConfig(AT, { iosMinBuild: 6 }))).toBe('accepted');
    expect(await withConfig(appConfig(AT, { androidMinBuild: 5 }))).toBe('accepted');
    expect(await withConfig(appConfig(AT, { maintenanceEnabled: true }))).toBe('MAINTENANCE');
    for (const broken of [
      {},
      appConfig(AT, { androidMinBuild: 0 }),
      appConfig(AT, { iosMinBuild: '1' }),
      appConfig(AT, { maintenanceEnabled: 'no' }),
      appConfig(AT, { maintenanceMessage: 1 }),
      appConfig(AT, { configVersion: null }),
      appConfig('today'),
    ]) {
      expect(await withConfig(broken)).toBe('TEMPORARILY_UNAVAILABLE');
    }
    const missing = readerOf({});
    const store = { ...missing, appConfig: () => Promise.resolve(null) };
    await expect(
      getHomeOverview({ readSnapshot: (work) => work(store) }, identity, HOME_T0, () =>
        parseGetHomeOverview(request()),
      ),
    ).rejects.toMatchObject({ code: 'TEMPORARILY_UNAVAILABLE' });
  });
});

describe('course progress', () => {
  it('shows 50 of 200 as 25 percent (TC-HOME-001, API-HOME-TC-001)', async () => {
    const documents = catalog(200, 50);
    expect(await progressOf(documents)).toEqual([50, 200, 25]);

    // A new wrong answer counts (TC-HOME-002); a repeat does not (TC-HOME-003).
    expect(
      await progressOf({ ...documents, [progressPath(UID, COURSE, 51)]: progress(1, AT) }),
    ).toEqual([51, 200, 25]);
    expect(
      await progressOf({ ...documents, [progressPath(UID, COURSE, 1)]: progress(9, AT) }),
    ).toEqual([50, 200, 25]);
    // Neither a duel answer nor a blank one counts (TC-HOME-004).
    expect(
      await progressOf({ ...documents, [progressPath(UID, COURSE, 51)]: progress(0, AT, 3) }),
    ).toEqual([50, 200, 25]);
    expect(
      await progressOf({ ...documents, [progressPath('uid-b', COURSE, 51)]: progress(1, AT) }),
    ).toEqual([50, 200, 25]);
  });

  it('removes a withdrawn question from both counts, 49 of 199', async () => {
    const documents = catalog(200, 50);
    expect(
      await progressOf(
        change(documents, `questions/${questionIdOf(COURSE, 1)}`, { status: 'WITHDRAWN' }),
      ),
    ).toEqual([49, 199, 24]);
    expect(
      await progressOf(
        change(documents, `question_versions/${versionIdOf(COURSE, 1)}`, { withdrawnAt: AT }),
      ),
    ).toEqual([49, 199, 24]);
    expect(
      await progressOf(
        change(documents, `questions/${questionIdOf(COURSE, 1)}`, { topicId: 'inactive' }),
      ),
    ).toEqual([49, 199, 24]);
  });

  it('keeps an answered question answered after a new version', async () => {
    const documents = catalog(2, 1);
    const questionId = questionIdOf(COURSE, 1);
    Object.assign(documents, {
      [`questions/${questionId}`]: {
        ...documents[`questions/${questionId}`],
        currentVersionId: 'version-2',
      },
      'question_versions/version-2': { questionId, withdrawnAt: null },
      'question_solutions/version-2': { questionId },
    });
    expect(await progressOf(documents)).toEqual([1, 2, 50]);
  });

  it('reaches 100 only when everything is answered and 0 for an empty pool', async () => {
    expect(await progressOf(catalog(200, 200))).toEqual([200, 200, 100]);
    expect(await progressOf(catalog(200, 199))).toEqual([199, 200, 99]);
    expect(await progressOf(catalog(0, 0))).toEqual([0, 0, 0]);
    // An unworked course stays listed (TC-HOME-005, API-HOME-TC-002).
    expect(await progressOf(catalog(3, 0))).toEqual([0, 3, 0]);
  });

  it('lists active courses by order, then by UTF-8 ID', async () => {
    const documents = {
      ...courseDocuments('b-ders', 2, AT),
      ...courseDocuments('a-ders', 2, AT),
      ...courseDocuments('z-ders', 1, AT),
      ...courseDocuments('kapali', 0, AT, false),
    };
    const { courses } = await overview({ documents });
    expect(courses.map(({ courseId }) => courseId)).toEqual(['z-ders', 'a-ders', 'b-ders']);
  });

  it('ignores inactive topics', async () => {
    const documents = change(catalog(3, 1), `topics/${topicIdOf(COURSE)}`, { isActive: false });
    expect(await progressOf(documents)).toEqual([0, 0, 0]);
  });

  it('refuses broken publications and counters', async () => {
    const documents = catalog(2, 1);
    const version = `question_versions/${versionIdOf(COURSE, 1)}`;
    const solution = `question_solutions/${versionIdOf(COURSE, 1)}`;
    const without = (path: string) =>
      Object.fromEntries(Object.entries(documents).filter(([name]) => name !== path));
    for (const broken of [
      without(version),
      without(solution),
      change(documents, version, { questionId: 'other' }),
      change(documents, solution, { questionId: 'other' }),
      change(documents, version, { withdrawnAt: 'yesterday' }),
      change(documents, `questions/${questionIdOf(COURSE, 1)}`, { currentVersionId: null }),
      change(documents, progressPath(UID, COURSE, 1), { practiceAnsweredCount: -1 }),
      change(documents, progressPath(UID, COURSE, 1), { practiceAnsweredCount: 1.5 }),
      change(documents, `courses/${COURSE}`, { displayOrder: '1' }),
      change(documents, `courses/${COURSE}`, { name: '' }),
    ]) {
      expect(await refusal({ documents: broken })).toBe('INTERNAL_ERROR');
    }
  });
});

describe('active practice', () => {
  const PATH = 'practice_sessions/session-1';
  const user = { activePracticeSessionId: 'session-1' };
  const withSession = (count: number, overrides: Fields): Documents => ({
    ...catalog(10, 0),
    [PATH]: practiceSession(UID, COURSE, count, AT, overrides),
  });

  it('summarizes the own active session (API-HOME-TC-004)', async () => {
    const documents = withSession(5, { currentIndex: 2, correctCount: 1, blankCount: 1 });
    expect((await overview({ documents, user })).activePractice).toEqual({
      sessionId: 'session-1',
      courseId: COURSE,
      topicId: null,
      actualCount: 5,
      excludedCount: 0,
      evaluatedCount: 5,
      answeredCount: 2,
      currentIndex: 2,
    });
    // Without the pointer nothing is resumed.
    expect((await overview({ documents })).activePractice).toBeNull();
  });

  it('subtracts reconciled withdrawals', async () => {
    const documents = change(
      withSession(3, { excludedQuestionIndexes: [1], currentIndex: 2, topicId: 'topic-1' }),
      `question_versions/${versionIdOf(COURSE, 2)}`,
      { withdrawnAt: AT },
    );
    expect((await overview({ documents, user })).activePractice).toMatchObject({
      topicId: 'topic-1',
      actualCount: 3,
      excludedCount: 1,
      evaluatedCount: 2,
    });
  });

  it('refuses every pointer or session that does not agree', async () => {
    const valid = withSession(5, {});
    const session = valid[PATH] ?? {};
    const refs = session['questionRefs'] as unknown[];
    const cases: Fields[] = [
      { userId: 'uid-b' },
      { status: 'COMPLETED' },
      { finishedAt: AT },
      { cancellationReason: 'CONTENT_WITHDRAWN' },
      { actualCount: 4 },
      { actualCount: 0, questionRefs: [], questionVersionIds: [] },
      { requestedCount: 7 },
      { questionRefs: [refs[0], refs[0], refs[2], refs[3], refs[4]] },
      { questionRefs: 'none' },
      { questionVersionIds: ['x'] },
      { questionVersionIds: [...(session['questionVersionIds'] as unknown[])].reverse() },
      { excludedQuestionIndexes: [2, 1] },
      { excludedQuestionIndexes: [1, 1] },
      { excludedQuestionIndexes: [5] },
      { excludedQuestionIndexes: [0, 1, 2, 3, 4] },
      { currentIndex: 5 },
      { currentIndex: -1 },
      { correctCount: 3, wrongCount: 3 },
      { blankCount: null },
      { courseId: null },
      { topicId: 7 },
      // Excluded although the version was never withdrawn.
      { excludedQuestionIndexes: [1] },
    ];
    for (const overrides of cases) {
      expect(await refusal({ documents: change(valid, PATH, overrides), user })).toBe(
        'INTERNAL_ERROR',
      );
    }
    expect(await refusal({ user })).toBe('INTERNAL_ERROR');
    // Withdrawn, but the session was not reconciled yet.
    const path = `question_versions/${versionIdOf(COURSE, 2)}`;
    expect(await refusal({ documents: change(valid, path, { withdrawnAt: AT }), user })).toBe(
      'INTERNAL_ERROR',
    );
    expect(await refusal({ documents: change(valid, path, { questionId: 'x' }), user })).toBe(
      'INTERNAL_ERROR',
    );
  });
});

describe('own counters', () => {
  it('counts own unread notifications until the exact expiry', async () => {
    const documents = {
      'notifications/1': notification(UID, later(1), AT),
      'notifications/2': notification(UID, later(86_400_000), AT),
      'notifications/expiring-now': notification(UID, AT, AT),
      'notifications/expired': notification(UID, later(-1), AT),
      'notifications/read': notification(UID, later(1000), AT, AT),
      'notifications/foreign': notification('uid-b', later(1000), AT),
    };
    expect((await overview({ documents })).unreadNotificationCount).toBe(2);
  });

  const invites = async (documents: Documents) =>
    (await overview({ documents })).leagueCard.incomingInviteCount;

  it('counts only valid incoming invitations (API-HOME-TC-005, TC-HOME-011/012)', async () => {
    expect(await invites({})).toBe(0);
    const documents = {
      'duels/1': invitation(UID, later(1), AT),
      'duels/2': invitation(UID, later(1000), AT),
      'duels/expired': invitation(UID, later(-1), AT),
      'duels/expiring-now': invitation(UID, AT, AT),
      'duels/outgoing': invitation(UID, later(1000), AT, { initiatorId: UID }),
      'duels/active': invitation(UID, later(1000), AT, { status: 'ACTIVE' }),
      'duels/ranked': invitation(UID, later(1000), AT, { type: 'RANKED', initiatorId: null }),
      'duels/foreign': invitation('uid-b', later(1000), AT),
      'duels/alone': invitation(UID, later(1000), AT, { participantIds: [UID] }),
      'duels/stranger': invitation(UID, later(1000), AT, { initiatorId: 'uid-c' }),
    };
    expect(await invites(documents)).toBe(2);
  });

  it('is not cut at one lobby page', async () => {
    const documents = Object.fromEntries(
      Array.from({ length: 21 }, (_, index) => [
        `duels/${String(index)}`,
        invitation(UID, later(1000), AT),
      ]),
    );
    expect(await invites(documents)).toBe(21);
  });
});

describe('league card', () => {
  const week = seasonWeekAt(HOME_T0);
  const openSeason = {
    [`league_seasons/${SEASON_ID}`]: season(instantOf(week.startsAt), instantOf(week.endsAt)),
  };
  const standing = (uid: string, lp: number, overrides: Partial<Standing<Instant>> = {}) => ({
    uid,
    lp,
    lpReachedAt: AT,
    ...overrides,
  });
  const others = (count: number, lp: number) =>
    Array.from({ length: count }, (_, index) => standing(`uid-x${String(index)}`, lp));
  const cardOf = async (standings: readonly Standing<Instant>[], tier = 'SULH') =>
    (await overview({ documents: { ...openSeason, ...groupDocuments(tier, standings, AT) } }))
      .leagueCard;

  it('starts the week on Monday 00:00 in Istanbul', () => {
    expect(week).toEqual({
      seasonId: '2026-12-21',
      startsAt: new Date('2026-12-20T21:00:00.000Z'),
      endsAt: new Date('2026-12-27T21:00:00.000Z'),
    });
    const idAt = (time: string) => seasonWeekAt(new Date(time)).seasonId;
    expect(idAt('2026-12-20T20:59:59.999Z')).toBe('2026-12-14');
    expect(idAt('2026-12-20T21:00:00.000Z')).toBe('2026-12-21');
    expect(idAt('2026-12-27T20:59:59.999Z')).toBe('2026-12-21');
    expect(idAt('2026-12-27T21:00:00.000Z')).toBe('2026-12-28');
    expect(idAt('2027-01-01T12:00:00.000Z')).toBe('2026-12-28');
  });

  it('stays pending without a membership or while the season closes', async () => {
    const pending = (seasonId: string | null) => ({
      state: 'PENDING_MEMBERSHIP',
      leagueTier: 'ASLIYE',
      seasonId,
      lp: null,
      rank: null,
      groupSize: null,
      promotionZone: null,
      incomingInviteCount: 0,
    });
    const leagueTier = 'ASLIYE';
    const group = groupDocuments('ASLIYE', [standing(UID, 9)], AT);
    const cardFor = async (documents: Documents) =>
      (await overview({ documents, leagueTier })).leagueCard;
    expect(await cardFor(group)).toEqual(pending(null));
    expect(await cardFor(openSeason)).toEqual(pending(SEASON_ID));
    for (const status of ['CLOSING', 'CLOSED']) {
      const path = `league_seasons/${SEASON_ID}`;
      expect(await cardFor({ ...change(openSeason, path, { status }), ...group })).toEqual(
        pending(SEASON_ID),
      );
    }
    expect((await overview({ leagueTier: 'UNKNOWN' })).leagueCard.leagueTier).toBeNull();
  });

  it('ranks by LP, wins, correct answers, time and UID (TC-HOME-014)', async () => {
    const own = { wins: 2, correctCount: 9, lpReachedAt: later(-1000) };
    const rankAgainst = async (rival: Standing<Instant>) =>
      (await cardOf([standing(UID, 12, own), rival])).rank;
    expect(await rankAgainst(standing('uid-b', 13))).toBe(2);
    expect(await rankAgainst(standing('uid-b', 11, { wins: 9 }))).toBe(1);
    expect(await rankAgainst(standing('uid-b', 12, { ...own, wins: 3, correctCount: 0 }))).toBe(2);
    expect(await rankAgainst(standing('uid-b', 12, { ...own, correctCount: 10 }))).toBe(2);
    expect(await rankAgainst(standing('uid-b', 12, { ...own, lpReachedAt: later(-1001) }))).toBe(2);
    expect(await rankAgainst(standing('uid-b', 12, own))).toBe(1);
    expect(await rankAgainst(standing('uid-Z', 12, own))).toBe(2);
  });

  it('has a promotion zone from six members and one LP on', async () => {
    const card = (size: number, lp: number, rivalLp: number, tier?: string) =>
      cardOf([standing(UID, lp), ...others(size - 1, rivalLp)], tier);
    expect(await card(5, 7, 0)).toMatchObject({ groupSize: 5, promotionZone: 'NOT_APPLICABLE' });
    expect(await card(6, 7, 0)).toEqual({
      state: 'READY',
      leagueTier: 'SULH',
      seasonId: SEASON_ID,
      lp: 7,
      rank: 1,
      groupSize: 6,
      promotionZone: 'IN_ZONE',
      incomingInviteCount: 0,
    });
    expect(await card(8, 1, 0)).toMatchObject({ groupSize: 8, promotionZone: 'IN_ZONE' });
    expect(await card(8, 1, 5)).toMatchObject({ rank: 8, promotionZone: 'OUT_OF_ZONE' });
    expect(await card(8, 0, 0)).toMatchObject({ rank: 1, promotionZone: 'OUT_OF_ZONE' });
    expect(await card(8, 7, 0, 'GENEL_KURUL')).toMatchObject({ promotionZone: 'NOT_APPLICABLE' });
    const third = [standing(UID, 5), ...others(5, 0), standing('uid-p', 9), standing('uid-q', 9)];
    expect(await cardOf(third)).toMatchObject({ rank: 3, promotionZone: 'IN_ZONE' });
    const fourth = [...third.slice(0, 5), ...['p', 'q', 'r'].map((id) => standing(id, 9))];
    expect(await cardOf(fourth)).toMatchObject({ rank: 4, promotionZone: 'OUT_OF_ZONE' });
  });

  it('refuses inconsistent league records', async () => {
    const valid = {
      ...openSeason,
      ...groupDocuments('SULH', [standing(UID, 3), standing('uid-b', 2)], AT),
    };
    const seasonPath = `league_seasons/${SEASON_ID}`;
    const groupPath = `league_groups/${groupIdOf('SULH')}`;
    const ownPath = `league_memberships/${membershipIdOf(UID)}`;
    const rivalPath = `league_memberships/${membershipIdOf('uid-b')}`;
    const cases: [string, Fields][] = [
      [seasonPath, { status: 'PAUSED' }],
      [seasonPath, { startsAt: AT }],
      [seasonPath, { endsAt: AT }],
      [seasonPath, { timeZone: 'UTC' }],
      [groupPath, { memberCount: 3 }],
      [groupPath, { leagueTier: 'ASLIYE' }],
      [groupPath, { seasonId: '2026-12-14' }],
      [groupPath, { capacity: 9 }],
      [ownPath, { userId: 'uid-c' }],
      [ownPath, { leagueTier: 'ASLIYE' }],
      [ownPath, { groupId: 'missing' }],
      [ownPath, { lp: -1 }],
      [rivalPath, { userId: UID }],
      [rivalPath, { seasonId: '2026-12-14' }],
      [rivalPath, { wins: '1' }],
      [rivalPath, { lpReachedAt: null }],
    ];
    for (const [path, overrides] of cases) {
      expect(await refusal({ documents: change(valid, path, overrides) })).toBe('INTERNAL_ERROR');
    }
    const crowded = {
      ...openSeason,
      ...groupDocuments('SULH', [standing(UID, 3), ...others(8, 1)], AT),
    };
    expect(await refusal({ documents: crowded })).toBe('INTERNAL_ERROR');
  });

  it('keeps the invitation count independent of the league state', async () => {
    const documents = { 'duels/1': invitation(UID, later(1000), AT) };
    expect(FRIEND).not.toBe(UID);
    expect((await overview({ documents })).leagueCard).toMatchObject({
      state: 'PENDING_MEMBERSHIP',
      incomingInviteCount: 1,
    });
  });
});
