import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { deleteApp } from 'firebase-admin/app';
import { Timestamp } from 'firebase-admin/firestore';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { dayKeyAt, previousDayKey } from '../../src/core/keys/day-key.js';
import { seasonWeekAt } from '../../src/core/keys/season-week.js';
import type { AchievementOverviewData } from '../../src/features/achievements/domain/achievement-overview.js';
import type { BadgeId } from '../../src/features/achievements/domain/badge-catalog.js';
import { badgeDefinitions } from '../../src/features/achievements/domain/badge-catalog.js';
import { settleOverdueDuels } from '../../src/features/duel/application/settle-overdue-duels.js';
import type { DuelStateData } from '../../src/features/duel/domain/duel-data.js';
import type { RankedQueueData } from '../../src/features/duel/domain/ranked-queue.js';
import { closeDueSeasons } from '../../src/features/league/application/close-seasons.js';
import type { PracticeSessionData } from '../../src/features/practice/domain/practice-data.js';
import type { ProfileOverviewData } from '../../src/features/profile/domain/profile-overview.js';
import { emailOf, profileInput } from '../fixtures/accounts.js';
import {
  adminApp,
  database,
  readyClient,
  refusal,
  request,
  signUp,
  TestClient,
} from '../fixtures/client.js';
import { accountDocuments, DUEL_COURSE, duelCatalog } from '../fixtures/duel.js';
import { resetEmulators } from '../fixtures/emulator.js';
import type { Documents } from '../fixtures/home.js';
import { appConfig } from '../fixtures/home.js';
import { scoredWeek } from '../fixtures/league.js';
import {
  count,
  dataOf,
  ensure,
  join,
  nextOperation,
  openQuestion,
  read,
  servicesAt,
  solve,
  store,
  submitAnswer,
} from '../fixtures/league_client.js';
import { COURSE_A, finishedSession, practiceCatalog, SMALL } from '../fixtures/practice.js';
import { awardNoticePath, awardPath, courseCounters, pointEvent } from '../fixtures/profile.js';

const CONFIG = 'app_config/mobile';
const DAY_MS = 86_400_000;
const daysAgo = (days: number) => Timestamp.fromMillis(Date.now() - days * DAY_MS);

const profile = async (client: TestClient) =>
  dataOf<ProfileOverviewData>(await client.call('getMyProfileOverview', request(null, {})));
const achievements = async (client: TestClient) =>
  dataOf<AchievementOverviewData>(await client.call('getAchievementOverview', request(null, {})));
const rename = (client: TestClient, firstName: string, operation = nextOperation()) =>
  client.call('updateMyProfile', request(operation, { firstName, lastName: 'Yılmaz' }));
const earned = async (client: TestClient) =>
  (await achievements(client)).badges.filter((badge) => badge.earned).map(({ badgeId }) => badgeId);
const statisticsOf = ({ user: { uid } }: TestClient) => database.doc(`user_statistics/${uid}`);
const hasAward = async ({ user: { uid } }: TestClient, badgeId: BadgeId) =>
  (await read(awardPath(uid, badgeId))) !== undefined;

const startPractice = async (client: TestClient) =>
  dataOf<PracticeSessionData>(
    await client.call(
      'startPracticeSession',
      request(nextOperation(), { courseId: COURSE_A, topicId: SMALL, requestedCount: 5 }),
    ),
  );
const answer = (
  client: TestClient,
  { sessionId, currentIndex, currentQuestion }: PracticeSessionData,
  selectedOptionKey: string | null,
  operation = nextOperation(),
) =>
  client.call(
    'submitPracticeAnswer',
    request(operation, {
      sessionId,
      questionIndex: currentIndex,
      questionId: currentQuestion?.questionId,
      versionId: currentQuestion?.versionId,
      selectedOptionKey,
    }),
  );
const advance = (client: TestClient, { sessionId, currentIndex }: PracticeSessionData) =>
  client.call(
    'advancePracticeQuestion',
    request(nextOperation(), { sessionId, fromQuestionIndex: currentIndex }),
  );

async function matched(a: TestClient, b: TestClient): Promise<string> {
  for (const client of [a, b]) {
    dataOf(await ensure(client));
  }
  dataOf(await join(a, DUEL_COURSE));
  return dataOf<RankedQueueData>(await join(b, DUEL_COURSE)).matchedDuelId ?? '';
}

beforeEach(async () => {
  await resetEmulators();
  const at = Timestamp.now();
  await store({
    [CONFIG]: appConfig(at),
    ...badgeDefinitions(at),
    ...practiceCatalog(at),
    ...duelCatalog(at),
  });
});

afterEach(async () => {
  await TestClient.disposeAll();
});

afterAll(async () => {
  await resetEmulators();
  await deleteApp(adminApp);
});

describe('own profile', () => {
  // TC-PROFILE-001/002/016, TC-ACH-001
  it('gives every user only the own data, and nobody else any', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    await store(courseCounters(b.user.uid, COURSE_A, [1, 0, 0], Timestamp.now()));
    await statisticsOf(b).update({ 'practice.correctCount': 1 });
    const own = await profile(a);
    expect(own.profile).toEqual({
      ...profileInput(1),
      email: emailOf(1),
      avatarPath: null,
      leagueTier: 'SULH',
      title: 'STAJYER',
      membershipPlan: 'FREE',
    });
    expect(own.practice).toMatchObject({ totalCount: 0, accuracyPercent: null });
    expect((await profile(b)).practice).toMatchObject({ totalCount: 1, accuracyPercent: 100 });
    const { badges } = await achievements(a);
    expect(badges).toHaveLength(6);
    expect(badges.every((badge) => !badge.earned && badge.progressValue === 0)).toBe(true);

    // The address stays in Firebase Authentication.
    for (const path of [`users/${a.user.uid}`, `public_profiles/${a.user.uid}`]) {
      expect(JSON.stringify(await read(path))).not.toContain('@');
    }
    const unverified = await signUp(3);
    await unverified.createProfile(3, profileInput(3));
    for (const name of ['getMyProfileOverview', 'getAchievementOverview']) {
      expect(await a.call(name, request(null, { userId: b.user.uid }))).toEqual(
        refusal('INVALID_INPUT', 'invalid-argument'),
      );
      expect(await new TestClient().call(name, request(null, {}))).toEqual(
        refusal('AUTH_REQUIRED', 'unauthenticated'),
      );
      expect(await unverified.call(name, request(null, {}))).toEqual(
        refusal('EMAIL_NOT_VERIFIED', 'permission-denied'),
      );
    }
  });

  // TC-PROFILE-003/004
  it('changes the name once for parallel repeats and keeps the newest', async () => {
    const client = await readyClient(1);
    const { uid } = client.user;
    const publicProfile = await read(`public_profiles/${uid}`);
    const operation = nextOperation();
    const responses = await Promise.all([1, 2, 3].map(() => rename(client, 'Zeynep', operation)));
    for (const response of responses) {
      expect(dataOf(response)).toMatchObject({ firstName: 'Zeynep', lastName: 'Yılmaz' });
    }
    dataOf(await rename(client, 'Defne'));
    expect(dataOf(await rename(client, 'Zeynep', operation))).toMatchObject({ firstName: 'Defne' });
    expect((await profile(client)).profile).toMatchObject({
      firstName: 'Defne',
      username: profileInput(1).username,
    });
    expect(await read(`public_profiles/${uid}`)).toEqual(publicProfile);
    await database.doc(CONFIG).update({ maintenanceEnabled: true });
    expect(await rename(client, 'Elif')).toEqual(refusal('MAINTENANCE', 'failed-precondition'));
    // Reading stays possible.
    expect((await profile(client)).profile.firstName).toBe('Defne');
    expect(await achievements(client)).toHaveProperty('badges');
  });
});

describe('awards', () => {
  // TC-ACH-002/003/006
  it('follows real practice answers, also when they race', async () => {
    const client = await readyClient(1);
    const { uid } = client.user;
    await statisticsOf(client).update({
      distinctCorrectCount: 99,
      currentStreak: 6,
      lastActivityDayKey: previousDayKey(dayKeyAt(new Date())),
    });
    let session = await startPractice(client);
    const operation = nextOperation();
    await Promise.all([1, 2, 3].map(() => answer(client, session, 'A', operation)));
    expect(await earned(client)).toEqual(['CONSISTENT_LAWYER', 'LAW_SCHOLAR']);
    expect((await profile(client)).titleProgress).toMatchObject({
      currentTitle: 'AVUKAT',
      distinctCorrectCount: 100,
    });
    for (const choice of ['B', null]) {
      session = dataOf<PracticeSessionData>(await advance(client, session));
      dataOf(await answer(client, session, choice));
    }
    await Promise.all([advance(client, session), advance(client, session)]);
    expect(await earned(client)).toEqual(['FIRST_FILE', 'CONSISTENT_LAWYER', 'LAW_SCHOLAR']);
    expect(await count('user_badges')).toBe(3);
    expect(await count('notifications')).toBe(4);
    expect(await read(awardNoticePath(uid, 'TITLE_EARNED', 'AVUKAT'))).toMatchObject({
      targetType: 'PROFILE',
      targetId: null,
      readAt: null,
    });
    const overview = await profile(client);
    expect(overview.practice).toMatchObject({
      correctCount: 1,
      wrongCount: 1,
      blankCount: 1,
      accuracyPercent: 33,
      completedSessionCount: 1,
    });
    expect(overview.streak.currentDays).toBe(7);
  });

  // TC-ACH-004/005/007/008
  it('waits for the verdict of a duel and counts the fifth ranked win', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    await store(
      Object.assign(
        {},
        ...[9, 8, 7, 6].map((days) =>
          pointEvent(a.user.uid, `earlier-${String(days)}`, 'WIN', daysAgo(days)),
        ),
      ) as Documents,
    );
    await statisticsOf(a).update({ distinctCorrectCount: 499 });
    await database.doc(`public_profiles/${a.user.uid}`).update({ title: 'AVUKAT' });
    const duelId = await matched(a, b);
    await solve(a, duelId, 'AAAAA');
    const before = await achievements(a);
    expect(before.titleProgress.distinctCorrectCount).toBe(499);
    expect(before.badges.map(({ badgeId, progressValue }) => [badgeId, progressValue])).toEqual(
      expect.arrayContaining([
        ['PRECEDENT', 0],
        ['CASE_LAW_STREAK', 4],
      ]),
    );
    await solve(b, duelId, 'BBBB');
    const last = dataOf<DuelStateData>(await openQuestion(b, duelId, 4));
    const { duel: services } = servicesAt(() => new Date());
    await Promise.all([submitAnswer(b, last, 'B'), settleOverdueDuels(services)]);
    expect(await hasAward(a, 'PRECEDENT')).toBe(true);
    expect(await hasAward(a, 'CASE_LAW_STREAK')).toBe(true);
    expect((await achievements(a)).titleProgress).toMatchObject({
      currentTitle: 'KIDEMLI_AVUKAT',
      distinctCorrectCount: 504,
    });
    expect(await earned(b)).toEqual([]);
    const overview = await profile(a);
    expect(overview.ranked).toMatchObject({ wins: 1, totalCount: 1, winRatePercent: 100 });
    expect(overview.friendly.totalCount).toBe(0);
    expect(overview.practice.totalCount).toBe(0);
  });

  // TC-ACH-013
  it('gives the promotion badge with the closing of the week', async () => {
    const client = await readyClient(1);
    const { uid } = client.user;
    const last = seasonWeekAt(new Date(Date.now() - 7 * DAY_MS));
    const at = Timestamp.fromMillis(last.startsAt.getTime() + DAY_MS);
    const rivals = Array.from({ length: 5 }, (_, index) => `rival-${String(index)}`);
    const week = {
      seasonId: last.seasonId,
      startsAt: Timestamp.fromDate(last.startsAt),
      endsAt: Timestamp.fromDate(last.endsAt),
    };
    const accounts = rivals.map((rival, index) => accountDocuments(rival, 50 + index, at));
    await store({
      ...(Object.assign({}, ...accounts) as Documents),
      ...scoredWeek(
        'ISTINAF',
        [uid, ...rivals].map((id, index) => ({ uid: id, wins: index === 0 ? 4 : 0 })),
        week,
        at,
      ),
    });
    await database.doc(`public_profiles/${uid}`).update({ leagueTier: 'ISTINAF' });
    expect((await achievements(client)).badges.at(-1)).toMatchObject({ progressValue: 2 });
    const { league } = servicesAt(() => new Date());
    await Promise.all([closeDueSeasons(league), closeDueSeasons(league)]);
    expect((await achievements(client)).badges.at(-1)).toMatchObject({
      badgeId: 'APPEAL_PATH',
      earned: true,
      progressPercent: 100,
    });
    expect(await count('user_badges')).toBe(1);
  });
});

describe('local scripts', () => {
  const run = async (script: string) =>
    (await promisify(execFile)('npm', ['run', '--silent', script], { env: process.env })).stdout;

  // Starts four processes one after another.
  it('seeds the catalogue and gives older results their badge once', async () => {
    const client = await readyClient(1);
    const { uid } = client.user;
    await store(finishedSession(uid, 'older-session', [1], daysAgo(3)));
    await database.doc('badge_definitions/FIRST_FILE').delete();
    expect(await run('seed:local')).toContain('1 created, 6 left unchanged');
    expect(await run('seed:local')).toContain('0 created, 7 left unchanged');
    expect(await run('backfill:achievements:local')).toContain('users 1, changed 1, failed 0');
    const award = await read(awardPath(uid, 'FIRST_FILE'));
    expect(award).toMatchObject({ sourceEventId: 'older-session' });
    expect((award?.['awardedAt'] as Timestamp).toMillis()).toBeLessThan(Date.now() - 2 * DAY_MS);
    expect(await run('backfill:achievements:local')).toContain('users 1, changed 0, failed 0');
    expect(await read(awardPath(uid, 'FIRST_FILE'))).toEqual(award);
  }, 90_000);
});
