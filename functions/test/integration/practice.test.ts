import { deleteApp } from 'firebase-admin/app';
import { Timestamp } from 'firebase-admin/firestore';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { key } from '../../src/core/keys/key.js';
import type {
  PracticeHistoryData,
  PracticeReviewData,
  PracticeSessionData,
  SubmitAnswerData,
} from '../../src/features/practice/domain/practice-data.js';
import { operationUuid, profileInput } from '../fixtures/accounts.js';
import {
  adminApp,
  database,
  readyClient,
  refusal,
  request,
  signUp,
  TestClient,
} from '../fixtures/client.js';
import { resetEmulators } from '../fixtures/emulator.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { appConfig, questionIdOf } from '../fixtures/home.js';
import {
  brokenCandidates,
  COURSE_A,
  COURSE_B,
  EMPTY,
  finishedSession,
  FULL,
  numbersOf,
  practiceCatalog,
  PRIORITY,
  progressOf,
  range,
  SMALL,
} from '../fixtures/practice.js';

const CONFIG = 'app_config/mobile';
const DAY_MS = 86_400_000;
const at = () => Timestamp.now();
const daysAgo = (days: number) => Timestamp.fromMillis(Date.now() - days * DAY_MS);
const sessionUuid = (index: number) =>
  `20000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;

const invalidState = refusal('INVALID_STATE', 'failed-precondition');
const withdrawn = refusal('CONTENT_WITHDRAWN', 'failed-precondition');

let operations = 0;
const nextOperation = () => operationUuid(1000 + ++operations);

const dataOf = <T>(response: unknown): T => {
  expect(response).toHaveProperty('data');
  return (response as { data: T }).data;
};

const start = (
  client: TestClient,
  topicId: string | null = SMALL,
  requestedCount = 10,
  operation = nextOperation(),
) =>
  client.call(
    'startPracticeSession',
    request(operation, { courseId: COURSE_A, topicId, requestedCount }),
  );
const session = (client: TestClient, sessionId: string) =>
  client.call('getPracticeSession', request(null, { sessionId }));
const submit = (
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
const advance = (
  client: TestClient,
  sessionId: string,
  fromQuestionIndex: number,
  operation = nextOperation(),
) => client.call('advancePracticeQuestion', request(operation, { sessionId, fromQuestionIndex }));
const abandon = (client: TestClient, sessionId: string, operation = nextOperation()) =>
  client.call('abandonPracticeSession', request(operation, { sessionId }));
const history = (client: TestClient, cursor: string | null) =>
  client.call('getPracticeHistory', request(null, { cursor }));
const review = (client: TestClient, sessionId: string) =>
  client.call('getPracticeReview', request(null, { sessionId }));

const started = async (client: TestClient, topicId: string | null = SMALL) =>
  dataOf<PracticeSessionData>(await start(client, topicId));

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
  (await database.collection(collection).get()).size;
const successes = (responses: readonly unknown[]) =>
  responses.filter((response) => Object.hasOwn(response as object, 'data')).length;

beforeEach(async () => {
  await resetEmulators();
  await store({ [CONFIG]: appConfig(at()), ...practiceCatalog(at()) });
});
afterEach(() => TestClient.disposeAll());
afterAll(async () => {
  await resetEmulators();
  await deleteApp(adminApp);
});

describe('starting', () => {
  // API-PRACTICE-TC-001/002/003
  it('uses only eligible questions of the selected scope', async () => {
    await store(brokenCandidates(at()));
    const client = await readyClient(1);
    expect(
      dataOf(await client.call('getPracticeCatalog', request(null, { courseId: null }))),
    ).toMatchObject({
      courses: [
        { courseId: COURSE_A, eligibleQuestionCount: 19 },
        { courseId: COURSE_B, eligibleQuestionCount: 5 },
      ],
    });
    expect(
      dataOf(await client.call('getPracticeCatalog', request(null, { courseId: COURSE_A }))),
    ).toMatchObject({
      courseId: COURSE_A,
      topics: [
        { topicId: SMALL, eligibleQuestionCount: 3 },
        { topicId: PRIORITY, eligibleQuestionCount: 6 },
        { eligibleQuestionCount: 10 },
        { topicId: EMPTY, eligibleQuestionCount: 0 },
      ],
      allTopicsEligibleQuestionCount: 19,
    });
    expect(await start(client, EMPTY)).toEqual(
      refusal('NO_ELIGIBLE_QUESTIONS', 'failed-precondition'),
    );
    const invalid = refusal('INVALID_INPUT', 'invalid-argument');
    expect(await start(client, SMALL, 7)).toEqual(invalid);
    expect(
      await client.call(
        'startPracticeSession',
        request(nextOperation(), { courseId: COURSE_B, topicId: SMALL, requestedCount: 5 }),
      ),
    ).toEqual(invalid);
    expect(await count('practice_sessions')).toBe(0);

    // Seven questions for a target of ten: nothing else fills the gap.
    for (const number of [11, 12, 13]) {
      await database
        .doc(`questions/${questionIdOf(COURSE_A, number)}`)
        .update({ status: 'WITHDRAWN' });
    }
    const data = await started(client, FULL);
    expect(data).toMatchObject({ requestedCount: 10, actualCount: 7, questionPhase: 'OPEN' });
  });

  // API-PRACTICE-TC-006/007, FX-PRACTICE-PRIORITY
  it('orders repetition by the stored history', async () => {
    const client = await readyClient(1);
    const { uid } = client.user;
    await store({
      ...finishedSession(uid, sessionUuid(1), [33, 36], daysAgo(1)),
      ...progressOf(34, 1, daysAgo(3), uid),
      ...progressOf(35, 1, daysAgo(2), uid),
      ...progressOf(36, 1, daysAgo(1), uid),
    });
    const { sessionId } = dataOf<PracticeSessionData>(await start(client, PRIORITY, 5));
    const refs = (await read(`practice_sessions/${sessionId}`))?.['questionRefs'];
    expect(
      numbersOf((refs as { questionId: string }[]).map(({ questionId }) => questionId)),
    ).toEqual(range(31, 35));
  });

  // API-PRACTICE-TC-004
  it('creates one active session for two simultaneous requests', async () => {
    const client = await readyClient(1);
    const responses = await Promise.all([start(client), start(client)]);
    expect(successes(responses)).toBe(1);
    expect(await count('practice_sessions')).toBe(1);
    const pointer = (await read(`users/${client.user.uid}`))?.['activePracticeSessionId'];
    const exists = await start(client);
    expect(exists).toEqual({
      transport: 'functions/failed-precondition',
      details: {
        appCode: 'ACTIVE_PRACTICE_EXISTS',
        operationId: expect.any(String) as string,
        fieldErrors: {},
        retryAfterSeconds: null,
        sessionId: pointer,
      },
    });
  });

  // API-PRACTICE-TC-005
  it('returns the first session for a repeated operation, even when it ended', async () => {
    const client = await readyClient(1);
    const operation = nextOperation();
    const [first, second] = await Promise.all([
      start(client, SMALL, 5, operation),
      start(client, SMALL, 5, operation),
    ]);
    const { sessionId } = dataOf<PracticeSessionData>(first);
    expect(dataOf(second)).toEqual(dataOf(first));
    await abandon(client, sessionId);
    expect(dataOf(await start(client, SMALL, 5, operation))).toMatchObject({
      sessionId,
      status: 'ABANDONED',
      currentQuestion: null,
    });
    const reused = refusal('OPERATION_ID_REUSED', 'failed-precondition');
    expect(await start(client, SMALL, 10, operation)).toEqual(reused);
    expect(await abandon(client, sessionId, operation)).toEqual(reused);
    expect(await count('practice_sessions')).toBe(1);
  });
});

describe('answering', () => {
  // API-PRACTICE-TC-008/009/011/012/013/014/015/021, E2E-TC-002
  it('solves 1 correct, 1 wrong and 1 blank with single counters', async () => {
    const client = await readyClient(1);
    const { uid } = client.user;
    const membership = { userId: uid, lp: 7 };
    await store({ 'league_memberships/fixture': membership });
    const first = await started(client);
    const { sessionId } = first;
    expect(JSON.stringify(first)).not.toMatch(/correctOptionKey|explanation/);
    expect(first).toMatchObject({ actualCount: 3, currentIndex: 0, lockedAnswer: null });
    expect(await advance(client, sessionId, 0)).toEqual(invalidState);

    const locked = dataOf<SubmitAnswerData>(await submit(client, first, 'A'));
    expect(locked.lockedAnswer).toMatchObject({ result: 'CORRECT', correctOptionKey: 'A' });
    const reopened = dataOf<PracticeSessionData>(await session(client, sessionId));
    expect(reopened).toMatchObject({ currentIndex: 0, questionPhase: 'LOCKED' });
    expect(reopened.lockedAnswer).toEqual(locked.lockedAnswer);

    const operation = nextOperation();
    const [second] = (
      await Promise.all([
        advance(client, sessionId, 0, operation),
        advance(client, sessionId, 0, operation),
      ])
    ).map((response) => dataOf<PracticeSessionData>(response));
    expect(second).toMatchObject({ currentIndex: 1, questionPhase: 'OPEN' });
    expect(await advance(client, sessionId, 0)).toEqual(invalidState);
    await submit(client, second as PracticeSessionData, 'B');
    const third = dataOf<PracticeSessionData>(await advance(client, sessionId, 1));
    const blank = dataOf<SubmitAnswerData>(await submit(client, third, null));
    expect(blank.lockedAnswer).toMatchObject({ result: 'BLANK', correctOptionKey: 'A' });
    expect(await abandon(client, sessionId)).toEqual(invalidState);

    const ends = await Promise.all([advance(client, sessionId, 2), advance(client, sessionId, 2)]);
    expect(successes(ends)).toBe(1);
    expect(ends).toContainEqual(invalidState);
    expect(await read(`users/${uid}`)).toMatchObject({ activePracticeSessionId: null });
    expect(await read(`user_statistics/${uid}`)).toMatchObject({
      practice: {
        correctCount: 1,
        wrongCount: 1,
        blankCount: 1,
        completedSessionCount: 1,
        abandonedSessionCount: 0,
      },
      distinctCorrectCount: 1,
      currentStreak: 1,
    });
    expect(await read(`users/${uid}/course_statistics/${COURSE_A}`)).toMatchObject({
      correctCount: 1,
      wrongCount: 1,
      blankCount: 1,
      distinctAnsweredCount: 2,
    });
    expect((await database.collection(`users/${uid}/question_progress`).get()).size).toBe(2);
    const [day] = (await database.collection(`users/${uid}/daily_activity`).get()).docs;
    expect(day?.data()).toMatchObject({ practiceAnsweredCount: 2, duelAnsweredCount: 0 });
    expect(await read('league_memberships/fixture')).toEqual(membership);

    expect(dataOf<PracticeReviewData>(await review(client, sessionId))).toMatchObject({
      status: 'COMPLETED',
      accuracyPercent: 33,
      answers: [
        { questionIndex: 0, lockedAnswer: { result: 'CORRECT' }, contentStatus: 'AVAILABLE' },
        { questionIndex: 1, lockedAnswer: { result: 'WRONG', selectedOptionKey: 'B' } },
        { questionIndex: 2, lockedAnswer: { result: 'BLANK', selectedOptionKey: null } },
      ],
    });
    // Home reads the same trusted data.
    expect(dataOf(await client.call('getHomeOverview', request(null, {})))).toMatchObject({
      activePractice: null,
      courses: [{ eligibleQuestionCount: 19, distinctAnsweredCount: 2 }, {}],
    });
  });

  // API-PRACTICE-TC-019 (online part)
  it('keeps the first of two racing answers', async () => {
    const client = await readyClient(1);
    const opened = await started(client);
    const responses = await Promise.all([submit(client, opened, 'A'), submit(client, opened, 'B')]);
    expect(successes(responses)).toBe(1);
    expect(responses).toContainEqual(refusal('ANSWER_ALREADY_LOCKED', 'failed-precondition'));

    const repeated = nextOperation();
    const next = dataOf<PracticeSessionData>(await advance(client, opened.sessionId, 0));
    const same = await Promise.all([
      submit(client, next, 'A', repeated),
      submit(client, next, 'A', repeated),
      submit(client, next, 'A'),
    ]);
    expect(successes(same)).toBe(3);
    expect(await count('practice_answers')).toBe(2);
    expect(dataOf(await session(client, opened.sessionId))).toMatchObject({ answeredCount: 2 });
    const statistics = await read(`user_statistics/${client.user.uid}`);
    const { correctCount, wrongCount } = statistics?.['practice'] as Record<string, number>;
    expect((correctCount ?? 0) + (wrongCount ?? 0)).toBe(2);
  });

  // API-PRACTICE-TC-010/016/020
  it('keeps the pinned version and the answers of an abandoned session', async () => {
    const client = await readyClient(1);
    const opened = await started(client);
    const { questionId = '', versionId = '' } = opened.currentQuestion ?? {};
    const other = { questionId: questionIdOf(COURSE_A, 11), versionId };
    expect(
      await submit(
        client,
        { ...opened, currentQuestion: { ...other, stem: '', options: [] } },
        'A',
      ),
    ).toEqual(invalidState);

    const newer = key('question-version', questionId, 'v2');
    await store({
      [`question_versions/${newer}`]: {
        ...(await read(`question_versions/${versionId}`)),
        stem: 'Yeni metin',
      },
      [`question_solutions/${newer}`]: {
        ...(await read(`question_solutions/${versionId}`)),
        correctOptionKey: 'B',
      },
    });
    await database.doc(`questions/${questionId}`).update({ currentVersionId: newer });
    expect(dataOf(await session(client, opened.sessionId))).toEqual(opened);
    expect(dataOf<SubmitAnswerData>(await submit(client, opened, 'A')).lockedAnswer.result).toBe(
      'CORRECT',
    );

    const ended = await Promise.all([
      abandon(client, opened.sessionId),
      abandon(client, opened.sessionId),
    ]);
    expect(successes(ended)).toBe(1);
    const reviewed = dataOf<PracticeReviewData>(await review(client, opened.sessionId));
    expect(reviewed).toMatchObject({ status: 'ABANDONED', accuracyPercent: null, blankCount: 0 });
    expect(reviewed.answers).toHaveLength(1);
    expect(await read(`user_statistics/${client.user.uid}`)).toMatchObject({
      practice: { abandonedSessionCount: 1, completedSessionCount: 0 },
    });
  });

  it('fails closed after a withdrawal and hides it in a finished session', async () => {
    const client = await readyClient(1);
    const opened = await started(client);
    const operation = nextOperation();
    await submit(client, opened, 'A', operation);
    const refs = (await read(`practice_sessions/${opened.sessionId}`))?.['questionVersionIds'];
    const last = database.doc(`question_versions/${(refs as string[])[2] ?? ''}`);
    await last.update({ withdrawnAt: at() });
    for (const response of [
      await session(client, opened.sessionId),
      await submit(client, opened, 'A', operation),
      await advance(client, opened.sessionId, 0),
      await abandon(client, opened.sessionId),
    ]) {
      expect(response).toEqual(withdrawn);
    }
    await last.update({ withdrawnAt: null });
    await abandon(client, opened.sessionId);
    const answered = database.doc(`question_versions/${(refs as string[])[0] ?? ''}`);
    await answered.update({ withdrawnAt: at() });
    expect(dataOf(await review(client, opened.sessionId))).toMatchObject({
      correctCount: 1,
      answers: [
        { stem: null, options: null, lockedAnswer: null, contentStatus: 'CONTENT_WITHDRAWN' },
      ],
    });
  });
});

describe('access', () => {
  // API-PRACTICE-TC-022
  it('never opens the session of another account', async () => {
    const [ada, bora] = [await readyClient(1), await readyClient(2)];
    const opened = await started(ada);
    const { sessionId } = opened;
    const denied = refusal('ACCESS_DENIED', 'permission-denied');
    const attempts = async () => [
      await session(bora, sessionId),
      await submit(bora, opened, 'A'),
      await advance(bora, sessionId, 0),
      await abandon(bora, sessionId),
      await review(bora, sessionId),
    ];
    expect(await attempts()).toEqual(Array(5).fill(denied));
    await submit(ada, opened, 'A');
    await abandon(ada, sessionId);
    expect(await attempts()).toEqual(Array(5).fill(denied));
    expect(await history(bora, sessionId)).toEqual(refusal('INVALID_INPUT', 'invalid-argument'));
    expect(await session(ada, sessionUuid(5))).toEqual(refusal('RESOURCE_NOT_FOUND', 'not-found'));
    expect(dataOf(await history(bora, null))).toEqual({ items: [], nextCursor: null });
    expect(await read(`user_statistics/${bora.user.uid}`)).toMatchObject({
      practice: { correctCount: 0, abandonedSessionCount: 0 },
    });
  });

  it('pages the own history with a stable order', async () => {
    const client = await readyClient(1);
    const { uid } = client.user;
    const sameMoment = daysAgo(3);
    const documents: Documents = {};
    for (const number of range(1, 21)) {
      const createdAt = number <= 4 ? sameMoment : daysAgo(3 + number);
      Object.assign(documents, finishedSession(uid, sessionUuid(number), [1], createdAt));
    }
    await store(documents);
    await started(client);
    const first = dataOf<PracticeHistoryData>(await history(client, null));
    expect(first.items.slice(0, 5).map(({ sessionId }) => sessionId)).toEqual(
      [4, 3, 2, 1, 5].map(sessionUuid),
    );
    expect(first.items).toHaveLength(20);
    expect(first.nextCursor).toBe(sessionUuid(20));
    const second = dataOf<PracticeHistoryData>(await history(client, first.nextCursor));
    expect(second.items.map(({ sessionId }) => sessionId)).toEqual([sessionUuid(21)]);
    expect(second.nextCursor).toBeNull();
  });

  it('guards every callable before any data or earlier result', async () => {
    const client = await readyClient(1);
    const { uid } = client.user;
    const operation = nextOperation();
    const opened = dataOf<PracticeSessionData>(await start(client, SMALL, 10, operation));
    const calls = (caller: TestClient) => [
      () => caller.call('getPracticeCatalog', request(null, { courseId: null })),
      () => start(caller, SMALL, 10, operation),
      () => session(caller, opened.sessionId),
      () => submit(caller, opened, 'A'),
      () => advance(caller, opened.sessionId, 0),
      () => abandon(caller, opened.sessionId),
      () => history(caller, null),
      () => review(caller, opened.sessionId),
    ];
    const expectAll = async (caller: TestClient, expected: unknown) => {
      for (const call of calls(caller)) {
        expect(await call()).toEqual(expected);
      }
    };
    await expectAll(new TestClient(), refusal('AUTH_REQUIRED', 'unauthenticated'));
    const unverified = await signUp(2);
    await expectAll(unverified, refusal('PROFILE_REQUIRED', 'failed-precondition'));
    await unverified.createProfile(2, profileInput(2));
    await expectAll(unverified, refusal('EMAIL_NOT_VERIFIED', 'permission-denied'));

    const user = database.doc(`users/${uid}`);
    const config = database.doc(CONFIG);
    await user.update({ status: 'SUSPENDED' });
    await expectAll(client, refusal('ACCOUNT_SUSPENDED', 'permission-denied'));
    await user.update({ status: 'ACTIVE', role: 'APP_ADMIN' });
    await expectAll(client, refusal('ROLE_NOT_ALLOWED', 'permission-denied'));
    await user.update({ role: 'USER' });
    await config.update({ androidMinBuild: 2, maintenanceEnabled: true });
    await expectAll(client, refusal('UPDATE_REQUIRED', 'failed-precondition'));
    await config.update({ androidMinBuild: 1 });
    await config.update({ maintenanceEnabled: false });
    expect(dataOf(await session(client, opened.sessionId))).toEqual(opened);
    expect(await count('practice_answers')).toBe(0);
  });

  it('keeps a running session usable in maintenance and starts no new one', async () => {
    const client = await readyClient(1);
    const stranger = await readyClient(2);
    const operation = nextOperation();
    const opened = dataOf<PracticeSessionData>(await start(client, SMALL, 10, operation));
    const maintenance = refusal('MAINTENANCE', 'failed-precondition');
    await database.doc(CONFIG).update({ maintenanceEnabled: true });
    expect(await start(client, SMALL, 10, operation)).toEqual(maintenance);
    expect(await start(stranger)).toEqual(maintenance);
    expect(await session(stranger, opened.sessionId)).toEqual(
      refusal('ACCESS_DENIED', 'permission-denied'),
    );
    expect(dataOf(await session(client, opened.sessionId))).toEqual(opened);
    dataOf(await submit(client, opened, 'A'));
    dataOf(await advance(client, opened.sessionId, 0));
    dataOf(await abandon(client, opened.sessionId));
    dataOf(await review(client, opened.sessionId));
    expect(dataOf<PracticeHistoryData>(await history(client, null)).items).toHaveLength(1);
    expect(await start(client)).toEqual(maintenance);
  });
});
