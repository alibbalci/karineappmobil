import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { deleteApp } from 'firebase-admin/app';
import { Timestamp } from 'firebase-admin/firestore';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { key } from '../../src/core/keys/key.js';
import { awardAchievements } from '../../src/features/achievements/application/award-achievements.js';
import {
  readAccountHealth,
  readReadyAccount,
} from '../../src/features/auth/data/firestore-account-store.js';
import { settleOverdueDuels } from '../../src/features/duel/application/settle-overdue-duels.js';
import { createFirestoreDuelStore } from '../../src/features/duel/data/firestore-duel-store.js';
import type {
  DuelHistoryData,
  DuelLobbyData,
  DuelLobbyItemData,
  DuelOpponentData,
  DuelReviewData,
  DuelStateData,
} from '../../src/features/duel/domain/duel-data.js';
import { participantIdOf } from '../../src/features/duel/domain/duel-record.js';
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
import { DUEL_COURSE, duelCatalog, duelUuid, SMALL_COURSE, storedDuel } from '../fixtures/duel.js';
import { resetEmulators } from '../fixtures/emulator.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { appConfig, versionIdOf } from '../fixtures/home.js';

const CONFIG = 'app_config/mobile';
const HOUR_MS = 3_600_000;
const inHours = (hours: number) => Timestamp.fromMillis(Date.now() + hours * HOUR_MS);

const denied = refusal('ACCESS_DENIED', 'permission-denied');
const invalidState = refusal('INVALID_STATE', 'failed-precondition');
const unavailable = refusal('OPPONENT_UNAVAILABLE', 'not-found');
const duplicate = refusal('DUPLICATE_DUEL', 'already-exists');

let operations = 0;
const nextOperation = () => operationUuid(5000 + ++operations);

const dataOf = <T>(response: unknown): T => {
  expect(response).toHaveProperty('data');
  return (response as { data: T }).data;
};
const isRefused = (response: unknown): boolean =>
  typeof response === 'object' && response !== null && 'transport' in response;

const find = (client: TestClient, index: number) =>
  client.call('findDuelOpponent', request(null, { username: profileInput(index).username }));
const invite = (
  client: TestClient,
  opponent: TestClient,
  index: number,
  { courseId = DUEL_COURSE, operation = nextOperation() } = {},
) =>
  client.call(
    'createDuelInvitation',
    request(operation, {
      opponentUserId: opponent.user.uid,
      opponentUsername: profileInput(index).username,
      courseId,
    }),
  );
const respond = (
  client: TestClient,
  duelId: string,
  decision = 'ACCEPT',
  operation = nextOperation(),
) => client.call('respondToDuelInvitation', request(operation, { duelId, decision }));
const cancel = (client: TestClient, duelId: string) =>
  client.call('cancelDuelInvitation', request(nextOperation(), { duelId }));
const state = (client: TestClient, duelId: string) =>
  client.call('getDuelState', request(null, { duelId }));
const open = (
  client: TestClient,
  duelId: string,
  expectedQuestionIndex: number,
  operation = nextOperation(),
) => client.call('openDuelQuestion', request(operation, { duelId, expectedQuestionIndex }));
const submit = (
  client: TestClient,
  { duelId, currentIndex, currentQuestion }: DuelStateData,
  selectedOptionKey: string,
  operation = nextOperation(),
) =>
  client.call(
    'submitDuelAnswer',
    request(operation, {
      duelId,
      questionIndex: currentIndex,
      questionId: currentQuestion?.questionId,
      versionId: currentQuestion?.versionId,
      selectedOptionKey,
    }),
  );
const sync = (client: TestClient, duelId: string) =>
  client.call('syncDuelState', request(nextOperation(), { duelId }));
const result = (client: TestClient, duelId: string) =>
  client.call('getDuelResult', request(null, { duelId }));
const review = (client: TestClient, duelId: string) =>
  client.call('getDuelReview', request(null, { duelId }));
const lobby = (client: TestClient, incomingCursor: string | null = null) =>
  client.call('getDuelLobby', request(null, { incomingCursor }));
const history = (client: TestClient, cursor: string | null = null) =>
  client.call('getDuelHistory', request(null, { cursor }));

const invited = async (client: TestClient, opponent: TestClient, index: number) =>
  dataOf<DuelLobbyItemData>(await invite(client, opponent, index)).duelId;

async function solve(client: TestClient, duelId: string, choices: string): Promise<void> {
  for (const [index, choice] of [...choices].entries()) {
    const opened = dataOf<DuelStateData>(await open(client, duelId, index));
    dataOf(await submit(client, opened, choice));
  }
}

async function store(documents: Documents): Promise<void> {
  const batch = database.batch();
  for (const [path, fields] of Object.entries(documents)) {
    batch.set(database.doc(path), fields);
  }
  await batch.commit();
}

const read = async (path: string): Promise<Fields | undefined> =>
  (await database.doc(path).get()).data();
const count = async (collection: string): Promise<number> =>
  (await database.collection(collection).count().get()).data().count;
const slots = async ({ user: { uid } }: TestClient) =>
  (await read(`users/${uid}`))?.['activeFriendlyDuelIds'];
const participantPath = (duelId: string, { user: { uid } }: TestClient) =>
  `duel_participants/${participantIdOf(duelId, uid)}`;

const services = {
  store: createFirestoreDuelStore(database, {
    readReadyAccount,
    readAccountHealth: (...target) => readAccountHealth(adminAuth, ...target),
  }),
  clock: () => new Date(),
  awardAchievements,
  // Friendly duels never need the league.
  enrollMember: () => Promise.reject(new Error('not expected')),
};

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

describe('invitations', () => {
  it('finds only usable accounts by their exact username', async () => {
    const [a, b, unverified, disabled] = await Promise.all([
      readyClient(1),
      readyClient(2),
      signUp(3),
      readyClient(4),
    ]);
    await unverified.createProfile(3, profileInput(3));
    await adminAuth.updateUser(disabled.user.uid, { disabled: true });
    expect(dataOf<DuelOpponentData>(await find(a, 2))).toEqual({
      userId: b.user.uid,
      username: profileInput(2).username,
      avatarPath: null,
      leagueTier: 'SULH',
      title: 'STAJYER',
    });
    for (const index of [1, 3, 4, 9]) {
      expect(await find(a, index)).toEqual(unavailable);
    }
    expect(await invite(a, disabled, 4)).toEqual(unavailable);
    // The failed searches were counted as well.
    const windows = (await read(`users/${a.user.uid}`))?.['abuseWindows'] as Fields;
    expect((windows['opponentLookup'] as Fields)['count']).toBeGreaterThanOrEqual(1);
  });

  it('limits searches and new invitations, and says when to come back', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const windowOf = (seconds: number) => Math.floor(Date.now() / 1000 / seconds) * seconds;
    const user = database.doc(`users/${a.user.uid}`);
    // Close to the limit already, in this window and in the next one.
    const nearLimit = async (name: string, seconds: number, used: number) => {
      const windowStartSec = windowOf(seconds);
      await user.update({ [`abuseWindows.${name}`]: { windowStartSec, count: used } });
      return windowStartSec;
    };
    for (;;) {
      const start = await nearLimit('opponentLookup', 60, 19);
      const responses = [await find(a, 9), await find(a, 2)];
      if (windowOf(60) === start) {
        expect(responses).toEqual([unavailable, refusal('RATE_LIMITED', 'resource-exhausted')]);
        const { details } = responses[1] as { details: { retryAfterSeconds: number } };
        expect(details.retryAfterSeconds).toBeGreaterThanOrEqual(1);
        expect(details.retryAfterSeconds).toBeLessThanOrEqual(60);
        break;
      }
    }
    await nearLimit('duelInvite', 3600, 9);
    const operation = nextOperation();
    const tenth = dataOf<DuelLobbyItemData>(await invite(a, b, 2, { operation }));
    dataOf(await invite(a, b, 2, { operation }));
    dataOf(await cancel(a, tenth.duelId));
    expect(await invite(a, b, 2)).toEqual(refusal('RATE_LIMITED', 'resource-exhausted'));
  });

  it('creates one invitation with five shared questions and one notice', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    expect(await invite(a, b, 2, { courseId: SMALL_COURSE })).toEqual(
      refusal('NO_DUEL_QUESTIONS', 'failed-precondition'),
    );
    const operation = nextOperation();
    const first = await invite(a, b, 2, { operation });
    const item = dataOf<DuelLobbyItemData>(first);
    expect(dataOf(await invite(a, b, 2, { operation }))).toEqual(item);
    const stored = await read(`duels/${item.duelId}`);
    expect(stored?.['questionRefs']).toHaveLength(5);
    expect(new Set(stored?.['questionVersionIds'] as string[]).size).toBe(5);
    expect([await count('duels'), await count('duel_participants')]).toEqual([1, 2]);
    expect(await count('notifications')).toBe(1);
    expect([await slots(a), await slots(b)]).toEqual([[item.duelId], []]);
    expect(dataOf(await b.call('getHomeOverview', request(null, {})))).toMatchObject({
      unreadNotificationCount: 1,
      leagueCard: { incomingInviteCount: 1 },
    });
    expect(dataOf<DuelLobbyData>(await lobby(b)).incomingInvites).toMatchObject([
      { duelId: item.duelId, canAccept: true, opponent: { userId: a.user.uid } },
    ]);
  });

  it('keeps one running duel when both invite each other at once', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const responses = await Promise.all([invite(a, b, 2), invite(b, a, 1)]);
    expect(responses.filter(isRefused)).toEqual([duplicate]);
    expect(await count('duels')).toBe(1);
    const all = [...((await slots(a)) as string[]), ...((await slots(b)) as string[])];
    expect(all).toHaveLength(1);
  });

  it('gives a race of accept, reject and withdraw to one of them', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const duelId = await invited(a, b, 2);
    const responses = await Promise.all([
      respond(b, duelId),
      respond(b, duelId, 'REJECT'),
      cancel(a, duelId),
    ]);
    const refused = responses.filter(isRefused);
    expect(refused).toEqual([invalidState, invalidState]);
    const status = (await read(`duels/${duelId}`))?.['status'];
    const expected = status === 'ACTIVE' ? [[duelId], [duelId]] : [[], []];
    expect([await slots(a), await slots(b)]).toEqual(expected);
  });

  it('refuses a fourth accepted duel and keeps the invitation', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const others = [11, 12, 13].map(duelUuid);
    const deadline = { status: 'ACTIVE', acceptedAt: Timestamp.now() };
    for (const duelId of others) {
      await store(
        storedDuel(duelId, [b.user.uid, `ghost-${duelId}`], Timestamp.now(), inHours(24), {
          ...deadline,
          completionDeadlineAt: inHours(24),
        }),
      );
    }
    await database.doc(`users/${b.user.uid}`).update({ activeFriendlyDuelIds: others });
    const duelId = await invited(a, b, 2);
    expect(await respond(b, duelId)).toEqual(
      refusal('FRIENDLY_LIMIT_REACHED', 'failed-precondition'),
    );
    expect(await read(`duels/${duelId}`)).toMatchObject({ status: 'PENDING_ACCEPTANCE' });
    dataOf(await respond(b, duelId, 'REJECT'));
  });

  it('ends an expired invitation although the caller is refused', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const duelId = await invited(a, b, 2);
    await database.doc(`duels/${duelId}`).update({ invitationExpiresAt: Timestamp.now() });
    expect(await respond(b, duelId)).toEqual(refusal('INVITATION_EXPIRED', 'failed-precondition'));
    expect(await read(`duels/${duelId}`)).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: 'INVITE_EXPIRED',
    });
    expect(await slots(a)).toEqual([]);
    expect(await respond(b, duelId)).toEqual(refusal('INVITATION_EXPIRED', 'failed-precondition'));
    dataOf(await invite(a, b, 2));
  });
});

describe('playing', () => {
  it('plays a whole duel from the invitation to the reviews', async () => {
    const [a, b, c] = await Promise.all([readyClient(1), readyClient(2), readyClient(3)]);
    const duelId = await invited(a, b, 2);
    expect(await open(b, duelId, 0)).toEqual(invalidState);
    const operation = nextOperation();
    const opened = dataOf<DuelStateData>(await open(a, duelId, 0, operation));
    expect(dataOf(await open(a, duelId, 0, operation))).toEqual(opened);
    expect(
      Date.parse(opened.questionDeadlineAt ?? '') - Date.parse(opened.questionStartedAt ?? ''),
    ).toBe(30_000);
    const lock = nextOperation();
    const locked = dataOf(await submit(a, opened, 'A', lock));
    expect(locked).toEqual({
      duelId,
      questionIndex: 0,
      locked: true,
      selectedOptionKey: 'A',
      answeredCount: 1,
      ownStatus: 'IN_PROGRESS',
      nextQuestionIndex: 1,
    });
    expect(dataOf(await submit(a, opened, 'A', lock))).toEqual(locked);
    expect(await submit(a, opened, 'B')).toEqual(
      refusal('ANSWER_ALREADY_LOCKED', 'failed-precondition'),
    );
    for (const [index, choice] of [
      [1, 'A'],
      [2, 'A'],
      [3, 'A'],
      [4, 'B'],
    ] as const) {
      const next = dataOf<DuelStateData>(await open(a, duelId, index));
      dataOf(await submit(a, next, choice));
    }
    expect(dataOf(await state(a, duelId))).toMatchObject({ ownStatus: 'COMPLETED' });
    expect(await result(a, duelId)).toEqual(refusal('RESULT_NOT_READY', 'failed-precondition'));
    dataOf(await respond(b, duelId));
    await solve(b, duelId, 'ABABB');
    expect(dataOf(await result(a, duelId))).toMatchObject({
      outcome: 'WIN',
      own: { correctCount: 4, wrongCount: 1 },
      opponent: { correctCount: 2, wrongCount: 3 },
      lpDelta: 0,
      seasonId: null,
    });
    expect(dataOf(await result(b, duelId))).toMatchObject({ outcome: 'LOSS' });
    const own = dataOf<DuelReviewData>(await review(b, duelId)).answers;
    expect(own.map(({ selectedOptionKey }) => selectedOptionKey).join('')).toBe('ABABB');
    expect(dataOf<DuelHistoryData>(await history(b)).items).toMatchObject([
      { duelId, outcome: 'LOSS', opponent: { username: profileInput(1).username } },
    ]);
    expect(await read(`user_statistics/${a.user.uid}`)).toMatchObject({
      friendly: { wins: 1, draws: 0, losses: 0 },
      ranked: { wins: 0, draws: 0, losses: 0 },
      distinctCorrectCount: 4,
      currentStreak: 1,
    });
    expect([await slots(a), await slots(b)]).toEqual([[], []]);
    expect(await count('league_point_events')).toBe(0);
    expect(await count('league_memberships')).toBe(0);
    // Invitation, acceptance and one verdict for each player.
    expect(await count('notifications')).toBe(4);
    for (const call of [state, result, review, sync, cancel]) {
      expect(await call(c, duelId)).toEqual(denied);
    }
    expect(await submit(c, opened, 'A')).toEqual(denied);
    expect(await history(c, duelId)).toEqual(refusal('INVALID_INPUT', 'invalid-argument'));
  });

  it('settles two final answers at the same moment exactly once', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const duelId = await invited(a, b, 2);
    dataOf(await respond(b, duelId));
    await Promise.all([solve(a, duelId, 'AAAA'), solve(b, duelId, 'AAAA')]);
    const [lastA, lastB] = await Promise.all([open(a, duelId, 4), open(b, duelId, 4)]);
    await Promise.all([
      submit(a, dataOf<DuelStateData>(lastA), 'A'),
      submit(b, dataOf<DuelStateData>(lastB), 'A'),
      settleOverdueDuels(services),
    ]);
    expect(await count('duel_answers')).toBe(10);
    for (const { user } of [a, b]) {
      expect(await read(`user_statistics/${user.uid}`)).toMatchObject({
        friendly: { wins: 0, draws: 1, losses: 0 },
        distinctCorrectCount: 5,
      });
      const eventId = key('notification-event', 'DUEL_RESULT', duelId);
      expect(await read(`notifications/${key('notification', user.uid, eventId)}`)).toBeDefined();
    }
    // Two notices for each: the verdict and the badge for five of five.
    expect(await count('user_badges')).toBe(2);
    expect(await count('notifications')).toBe(6);
  });

  it('times a question out with the worker, twice and with the script', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const duelId = await invited(a, b, 2);
    const opened = dataOf<DuelStateData>(await open(a, duelId, 0));
    const deadline = Timestamp.now();
    await database.doc(participantPath(duelId, a)).update({ currentQuestionDeadlineAt: deadline });
    expect(dataOf(await state(a, duelId))).toMatchObject({
      questionPhase: 'QUESTION_EXPIRED',
      currentQuestion: null,
    });
    // Maintenance never stops the clock.
    await database.doc(CONFIG).update({ maintenanceEnabled: true });
    await Promise.all([settleOverdueDuels(services), settleOverdueDuels(services)]);
    await database.doc(CONFIG).update({ maintenanceEnabled: false });
    expect(await read(participantPath(duelId, a))).toMatchObject({
      currentIndex: 1,
      blankCount: 1,
      currentQuestionDeadlineAt: null,
    });
    const answers = await database.collection('duel_answers').get();
    expect(answers.docs.map((document) => document.get('lockedAt') as Timestamp)).toEqual([
      deadline,
    ]);
    expect(await submit(a, opened, 'A')).toEqual(
      refusal('QUESTION_TIME_EXPIRED', 'failed-precondition'),
    );
    await database.doc(`duels/${duelId}`).update({ invitationExpiresAt: Timestamp.now() });
    const { stdout } = await promisify(execFile)(
      'npm',
      ['run', '--silent', 'worker:duel:local', '--', '--once'],
      { env: process.env },
    );
    expect(stdout).toContain('settled 1, reminders 0, failed 0');
    expect(await read(`duels/${duelId}`)).toMatchObject({ cancellationReason: 'INVITE_EXPIRED' });
  });

  it('refuses an answer after the deadline and stores the blank one', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const duelId = await invited(a, b, 2);
    const opened = dataOf<DuelStateData>(await open(a, duelId, 0));
    await database
      .doc(participantPath(duelId, a))
      .update({ currentQuestionDeadlineAt: Timestamp.now() });
    const operation = nextOperation();
    const late = refusal('QUESTION_TIME_EXPIRED', 'failed-precondition');
    expect(await submit(a, opened, 'A', operation)).toEqual(late);
    expect(await submit(a, opened, 'A', operation)).toEqual(late);
    expect(await count('duel_answers')).toBe(1);
    expect(dataOf(await sync(a, duelId))).toMatchObject({
      questionPhase: 'BETWEEN_QUESTIONS',
      currentIndex: 1,
      answeredCount: 1,
    });
  });

  it('gives a forfeit at the shared deadline', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const duelId = await invited(a, b, 2);
    dataOf(await respond(b, duelId));
    await solve(a, duelId, 'BBBBB');
    await solve(b, duelId, 'AA');
    await database.doc(`duels/${duelId}`).update({ completionDeadlineAt: Timestamp.now() });
    expect(await open(b, duelId, 2)).toEqual(invalidState);
    expect(dataOf(await result(b, duelId))).toMatchObject({
      resolutionType: 'FORFEIT',
      outcome: 'LOSS',
      own: { answeredCount: 2, correctCount: 2 },
    });
    expect(await settleOverdueDuels(services)).toEqual({ settledCount: 0, failedCount: 0 });
  });

  it('cancels a duel with withdrawn content or a lost account', async () => {
    const [a, b, c] = await Promise.all([readyClient(1), readyClient(2), readyClient(3)]);
    const withdrawn = await invited(a, b, 2);
    const orphaned = await invited(a, c, 3);
    dataOf(await respond(c, orphaned));
    await adminAuth.deleteUser(c.user.uid);
    expect(dataOf(await sync(a, orphaned))).toMatchObject({ duelStatus: 'CANCELLED' });
    expect(dataOf(await result(a, orphaned))).toMatchObject({
      cancellationReason: 'ACCOUNT_DELETED',
    });
    await database
      .doc(`question_versions/${versionIdOf(DUEL_COURSE, 5)}`)
      .update({ withdrawnAt: Timestamp.now() });
    expect(await state(a, withdrawn)).toEqual(refusal('CONTENT_WITHDRAWN', 'failed-precondition'));
    expect(dataOf(await sync(a, withdrawn))).toMatchObject({ duelStatus: 'CANCELLED' });
    expect(await slots(a)).toEqual([]);
  });
});

describe('access', () => {
  const callsOf = (caller: TestClient, opponent: TestClient, opened: DuelStateData) => {
    const { duelId } = opened;
    return {
      starting: [
        () => find(caller, 2),
        () => invite(caller, opponent, 2),
        () => respond(caller, duelId),
      ],
      existing: [
        () => lobby(caller),
        () => respond(caller, duelId, 'REJECT'),
        () => cancel(caller, duelId),
        () => state(caller, duelId),
        () => open(caller, duelId, 0),
        () => submit(caller, opened, 'A'),
        () => sync(caller, duelId),
        () => result(caller, duelId),
        () => review(caller, duelId),
        () => history(caller),
      ],
    };
  };

  it('guards every callable before any data', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const opened = dataOf<DuelStateData>(await open(a, await invited(a, b, 2), 0));
    const expectAll = async (caller: TestClient, expected: unknown) => {
      const { starting, existing } = callsOf(caller, b, opened);
      for (const call of [...starting, ...existing]) {
        expect(await call()).toEqual(expected);
      }
    };
    await expectAll(new TestClient(), refusal('AUTH_REQUIRED', 'unauthenticated'));
    const unverified = await signUp(3);
    await expectAll(unverified, refusal('PROFILE_REQUIRED', 'failed-precondition'));
    await unverified.createProfile(3, profileInput(3));
    await expectAll(unverified, refusal('EMAIL_NOT_VERIFIED', 'permission-denied'));
    const user = database.doc(`users/${a.user.uid}`);
    await user.update({ status: 'SUSPENDED' });
    await expectAll(a, refusal('ACCOUNT_SUSPENDED', 'permission-denied'));
    await user.update({ status: 'ACTIVE' });
    const config = database.doc(CONFIG);
    await config.update({ androidMinBuild: 2, maintenanceEnabled: true });
    await expectAll(a, refusal('UPDATE_REQUIRED', 'failed-precondition'));
    await config.update({ androidMinBuild: 1, maintenanceEnabled: 'no' });
    await expectAll(a, refusal('TEMPORARILY_UNAVAILABLE', 'unavailable'));
    expect(await count('duel_answers')).toBe(0);
  });

  it('separates accepted from waiting duels in maintenance', async () => {
    const [a, b, c] = await Promise.all([readyClient(1), readyClient(2), readyClient(3)]);
    const accepted = await invited(a, b, 2);
    dataOf(await respond(b, accepted));
    const waiting = await invited(a, c, 3);
    const opened = dataOf<DuelStateData>(await open(a, waiting, 0));
    await database.doc(CONFIG).update({ maintenanceEnabled: true });
    const maintenance = refusal('MAINTENANCE', 'failed-precondition');
    for (const call of callsOf(a, b, opened).starting) {
      expect(await call()).toEqual(maintenance);
    }
    expect(await respond(c, waiting)).toEqual(maintenance);
    expect(await open(a, waiting, 0)).toEqual(maintenance);
    expect(await submit(a, opened, 'A')).toEqual(maintenance);
    await solve(a, accepted, 'AAAAA');
    await solve(b, accepted, 'AAAAB');
    expect(dataOf(await result(a, accepted))).toMatchObject({ outcome: 'WIN' });
    dataOf(await review(a, accepted));
    dataOf(await lobby(a));
    dataOf(await respond(c, waiting, 'REJECT'));
    expect(dataOf<DuelHistoryData>(await history(a)).items).toHaveLength(2);
  });

  it('pages incoming invitations and history with their own cursors', async () => {
    const [a, b] = await Promise.all([readyClient(1), readyClient(2)]);
    const documents: Documents = {};
    for (let index = 1; index <= 21; index += 1) {
      const pair = [b.user.uid, a.user.uid] as const;
      const createdAt = inHours(-index / 10);
      Object.assign(documents, storedDuel(duelUuid(index), pair, createdAt, inHours(1)));
      Object.assign(
        documents,
        storedDuel(duelUuid(100 + index), pair, createdAt, inHours(1), {
          status: 'CANCELLED',
          cancellationReason: 'INVITE_REJECTED',
          resolvedAt: createdAt,
        }),
      );
    }
    await store(documents);
    const first = dataOf<DuelLobbyData>(await lobby(a));
    expect(first.incomingInvites).toHaveLength(20);
    expect(first.incomingNextCursor).toBe(duelUuid(20));
    const second = dataOf<DuelLobbyData>(await lobby(a, first.incomingNextCursor));
    expect(second.incomingInvites.map(({ duelId }) => duelId)).toEqual([duelUuid(21)]);
    expect(second.incomingNextCursor).toBeNull();
    const page = dataOf<DuelHistoryData>(await history(a));
    expect(page.nextCursor).toBe(duelUuid(120));
    const rest = dataOf<DuelHistoryData>(await history(a, page.nextCursor));
    expect(rest).toMatchObject({ items: [{ duelId: duelUuid(121) }], nextCursor: null });
    expect(await lobby(a, duelUuid(99))).toEqual(refusal('INVALID_INPUT', 'invalid-argument'));
  });
});
