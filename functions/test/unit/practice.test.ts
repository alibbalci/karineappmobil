import { describe, expect, it } from 'vitest';

import type { VerifiedIdentity } from '../../src/core/auth/verified-identity.js';
import type { Instant } from '../../src/core/contract/stored-record.js';
import { instantOf } from '../../src/core/contract/stored-record.js';
import type { AppError } from '../../src/core/errors/app-error.js';
import { ActivePracticeError } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import { awardAchievements } from '../../src/features/achievements/application/award-achievements.js';
import {
  abandonPracticeSession,
  advancePracticeQuestion,
} from '../../src/features/practice/application/move-practice-session.js';
import type { PracticeContext } from '../../src/features/practice/application/practice-request.js';
import { getPracticeCatalog } from '../../src/features/practice/application/question-catalog.js';
import {
  getPracticeHistory,
  getPracticeReview,
  getPracticeSession,
} from '../../src/features/practice/application/read-practice.js';
import { startPracticeSession } from '../../src/features/practice/application/start-practice-session.js';
import { submitPracticeAnswer } from '../../src/features/practice/application/submit-practice-answer.js';
import type { PracticeSessionData } from '../../src/features/practice/domain/practice-data.js';
import type { RandomInt } from '../../src/core/contract/random-order.js';
import {
  parseAbandonPracticeSession,
  parseAdvancePracticeQuestion,
  parseGetPracticeCatalog,
  parseGetPracticeHistory,
  parseGetPracticeReview,
  parseGetPracticeSession,
  parseStartPracticeSession,
  parseSubmitPracticeAnswer,
} from '../../src/features/practice/presentation/practice-requests.js';
import { completeRecords, operationUuid, T0, T0_SEC } from '../fixtures/accounts.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { appConfig, progress, questionIdOf, versionIdOf } from '../fixtures/home.js';
import {
  brokenCandidates,
  COURSE_A,
  COURSE_B,
  COURSE_OFF,
  EMPTY,
  finishedSession,
  FULL,
  MemoryPracticeStore,
  numbersOf,
  OFF,
  practiceCatalog,
  PRIORITY,
  progressOf,
  range,
  SMALL,
} from '../fixtures/practice.js';
import { awardNoticePath, awardPath } from '../fixtures/profile.js';

const UID = 'uid-a';
const OTHER = 'uid-b';
const DAY_MS = 86_400_000;
const AT = instantOf(T0);
const daysAgo = (days: number): Instant => instantOf(new Date(T0.getTime() - days * DAY_MS));
const identity: VerifiedIdentity = { uid: UID, emailVerified: true, authTimeSec: T0_SEC };

/** With this value Fisher-Yates keeps every item in its place. */
const keepOrder: RandomInt = (limit) => limit - 1;

/** The eight use cases on one stored world, with a movable clock. */
class World {
  readonly store: MemoryPracticeStore;
  readonly events: string[] = [];
  now = T0;
  randomInt: RandomInt = keepOrder;
  #operations = 0;
  #sessions = 0;

  constructor(documents: Documents = {}) {
    const { user, publicProfile, statistics } = completeRecords(UID, 1, AT);
    this.store = new MemoryPracticeStore(
      {
        'app_config/mobile': appConfig(AT),
        [`users/${UID}`]: user,
        [`user_statistics/${UID}`]: statistics,
        ...practiceCatalog(AT),
        ...documents,
      },
      () => ({ user: this.read(`users/${UID}`), publicProfile }),
    );
  }

  read(path: string): Fields {
    return this.store.documents[path] ?? {};
  }

  change(path: string, fields: Fields): void {
    this.store.documents[path] = { ...this.read(path), ...fields };
  }

  get context(): PracticeContext {
    return {
      store: this.store,
      identity,
      now: this.now,
      randomInt: this.randomInt,
      newSessionId: () => sessionUuid(++this.#sessions),
      awardAchievements,
      reportEvent: (eventCode) => this.events.push(eventCode),
    };
  }

  request(payload: unknown, operationId: string | null = null) {
    return {
      contractVersion: 1,
      operationId,
      client: { platform: 'IOS', buildNumber: 1 },
      payload,
    };
  }

  nextOperation(): string {
    return operationUuid(++this.#operations);
  }

  catalog(courseId: string | null) {
    return getPracticeCatalog(this.context, () =>
      parseGetPracticeCatalog(this.request({ courseId })),
    );
  }

  start(
    topicId: string | null,
    requestedCount: number,
    operation = this.nextOperation(),
    courseId = COURSE_A,
  ) {
    return startPracticeSession(this.context, () =>
      parseStartPracticeSession(this.request({ courseId, topicId, requestedCount }, operation)),
    );
  }

  session(sessionId: string) {
    return getPracticeSession(this.context, () =>
      parseGetPracticeSession(this.request({ sessionId })),
    );
  }

  submit(
    session: PracticeSessionData,
    selectedOptionKey: string | null,
    operation = this.nextOperation(),
    overrides: Fields = {},
  ) {
    const { sessionId, currentIndex, currentQuestion } = session;
    const payload = {
      sessionId,
      questionIndex: currentIndex,
      questionId: currentQuestion?.questionId,
      versionId: currentQuestion?.versionId,
      selectedOptionKey,
      ...overrides,
    };
    return submitPracticeAnswer(this.context, () =>
      parseSubmitPracticeAnswer(this.request(payload, operation)),
    );
  }

  advance(sessionId: string, fromQuestionIndex: number, operation = this.nextOperation()) {
    return advancePracticeQuestion(this.context, () =>
      parseAdvancePracticeQuestion(this.request({ sessionId, fromQuestionIndex }, operation)),
    );
  }

  abandon(sessionId: string, operation = this.nextOperation()) {
    return abandonPracticeSession(this.context, () =>
      parseAbandonPracticeSession(this.request({ sessionId }, operation)),
    );
  }

  history(cursor: string | null) {
    return getPracticeHistory(this.context, () =>
      parseGetPracticeHistory(this.request({ cursor })),
    );
  }

  review(sessionId: string) {
    return getPracticeReview(this.context, () =>
      parseGetPracticeReview(this.request({ sessionId })),
    );
  }

  /** Question numbers of a stored session. */
  questionsOf(sessionId: string): number[] {
    const refs = this.read(`practice_sessions/${sessionId}`)['questionRefs'];
    return numbersOf((refs as { questionId: string }[]).map(({ questionId }) => questionId));
  }

  /** Answers every question in turn and completes the session. */
  async solve(session: PracticeSessionData, answers: readonly (string | null)[]) {
    let current = session;
    for (const answer of answers) {
      await this.submit(current, answer);
      current = await this.advance(session.sessionId, current.currentIndex);
    }
    return current;
  }
}

const sessionUuid = (index: number) =>
  `10000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;

const refuses = (code: string) =>
  expect.objectContaining({ name: 'AppError', code }) as unknown as Error;

describe('catalogue (PDD-11 6.2)', () => {
  it('lists active courses and only their usable questions', async () => {
    const world = new World();
    expect(await world.catalog(null)).toEqual({
      courseId: null,
      courses: [
        {
          courseId: COURSE_A,
          name: `Fixture ${COURSE_A}`,
          displayOrder: 1,
          eligibleQuestionCount: 19,
        },
        {
          courseId: COURSE_B,
          name: `Fixture ${COURSE_B}`,
          displayOrder: 2,
          eligibleQuestionCount: 5,
        },
      ],
      topics: [],
      allTopicsEligibleQuestionCount: null,
    });
  });

  it('lists active topics in order, with an empty one', async () => {
    const data = await new World().catalog(COURSE_A);
    expect(data.courses).toEqual([]);
    expect(data.allTopicsEligibleQuestionCount).toBe(19);
    expect(
      data.topics.map(({ topicId, eligibleQuestionCount }) => [topicId, eligibleQuestionCount]),
    ).toEqual([
      [SMALL, 3],
      [PRIORITY, 6],
      [FULL, 10],
      [EMPTY, 0],
    ]);
  });

  it('leaves broken and withdrawn candidates out and reports only a code', async () => {
    const world = new World(brokenCandidates(AT));
    const data = await world.catalog(COURSE_A);
    expect(data.allTopicsEligibleQuestionCount).toBe(19);
    expect(world.events).toEqual(['PRACTICE_CANDIDATE_INVALID']);
    await expect(world.start(EMPTY, 5)).rejects.toEqual(refuses('NO_ELIGIBLE_QUESTIONS'));
  });

  it('hides an inactive and an unknown course', async () => {
    const world = new World();
    for (const courseId of [COURSE_OFF, 'missing']) {
      await expect(world.catalog(courseId)).rejects.toEqual(refuses('RESOURCE_NOT_FOUND'));
    }
  });
});

describe('question selection (PDD-11 6.3)', () => {
  // TC-PRACTICE-001-005/008, API-PRACTICE-TC-001
  it('takes at most the requested number from the selected scope only', async () => {
    for (const [topicId, requested, expected] of [
      [SMALL, 10, range(1, 3)],
      [SMALL, 5, range(1, 3)],
      [FULL, 10, range(11, 20)],
      [PRIORITY, 5, range(31, 35)],
    ] as const) {
      const world = new World();
      const session = await world.start(topicId, requested);
      expect(session.actualCount).toBe(expected.length);
      expect(session.requestedCount).toBe(requested);
      const picked = world.questionsOf(session.sessionId);
      expect(new Set(picked).size).toBe(expected.length);
      if (topicId === PRIORITY) {
        expect(picked.every((number) => number >= 31 && number <= 36)).toBe(true);
      } else {
        expect(picked).toEqual(expected);
      }
    }
  });

  it('uses every active topic of the course and nothing else', async () => {
    const world = new World();
    const session = await world.start(null, 10);
    const allowed = [...range(1, 3), ...range(11, 20), ...range(31, 36)];
    expect(session.topicId).toBeNull();
    expect(world.questionsOf(session.sessionId).every((n) => allowed.includes(n))).toBe(true);
  });

  // TC-PRACTICE-004, API-PRACTICE-TC-002/003
  it('starts nothing without an eligible question or with a wrong scope', async () => {
    const world = new World();
    await expect(world.start(EMPTY, 5)).rejects.toEqual(refuses('NO_ELIGIBLE_QUESTIONS'));
    await expect(world.start(OFF, 5)).rejects.toEqual(refuses('RESOURCE_NOT_FOUND'));
    await expect(world.start(key('topic', 'x'), 5)).rejects.toEqual(refuses('RESOURCE_NOT_FOUND'));
    await expect(world.start(null, 5, undefined, COURSE_OFF)).rejects.toEqual(
      refuses('RESOURCE_NOT_FOUND'),
    );
    await expect(world.start(SMALL, 5, undefined, COURSE_B)).rejects.toEqual(
      refuses('INVALID_INPUT'),
    );
    expect(world.store.list('practice_sessions')).toEqual([]);
    expect(world.store.list('api_operations')).toEqual([]);
  });

  /** FX-PRACTICE-PRIORITY: Q33 blank and Q36 answered in the last session. */
  const priority = (): Documents => ({
    ...finishedSession(UID, sessionUuid(99), [33, 36], daysAgo(1)),
    ...progressOf(34, 1, daysAgo(3), UID),
    ...progressOf(35, 1, daysAgo(2), UID),
    ...progressOf(36, 1, daysAgo(1), UID),
    [`users/${UID}/question_progress/${questionIdOf(COURSE_A, 32)}`]: progress(0, AT, 1),
  });

  // TC-PRACTICE-006/007/012/013, API-PRACTICE-TC-006/007
  it('prefers new questions, then questions outside the last session', async () => {
    const world = new World(priority());
    const { sessionId } = await world.start(PRIORITY, 5);
    expect(world.questionsOf(sessionId)).toEqual([31, 32, 33, 34, 35]);

    const all = new World(priority());
    expect(all.questionsOf((await all.start(PRIORITY, 10)).sessionId)).toEqual(range(31, 36));
  });

  it('ignores cancelled sessions when it looks for the last one', async () => {
    const cancelled = finishedSession(UID, sessionUuid(98), [31], AT, {
      status: 'CANCELLED',
      cancellationReason: 'CONTENT_WITHDRAWN',
      excludedQuestionIndexes: [0],
      wrongCount: 0,
    });
    const world = new World({
      ...priority(),
      ...cancelled,
      // With Q31 answered, only its group decides between Q31 and Q36.
      ...progressOf(31, 1, daysAgo(1), UID),
    });
    const { sessionId } = await world.start(PRIORITY, 5);
    expect(world.questionsOf(sessionId)).toEqual([31, 32, 33, 34, 35]);
  });

  // TC-PRACTICE-010/011
  it('repeats the oldest and then the least answered question first', async () => {
    const documents = {
      ...progressOf(31, 9, daysAgo(9), UID),
      ...progressOf(32, 2, daysAgo(5), UID),
      ...progressOf(33, 1, daysAgo(5), UID),
      ...progressOf(34, 4, daysAgo(5), UID),
      ...progressOf(35, 3, daysAgo(5), UID),
      ...progressOf(36, 1, daysAgo(1), UID),
    };
    const world = new World(documents);
    const { sessionId } = await world.start(PRIORITY, 5);
    expect(world.questionsOf(sessionId)).toEqual([31, 32, 33, 34, 35]);
  });

  it('lets the server random number decide ties and the final order', async () => {
    const orders = [];
    for (const randomInt of [keepOrder, () => 0]) {
      const world = new World();
      world.randomInt = randomInt;
      const { sessionId } = await world.start(PRIORITY, 5);
      orders.push(world.read(`practice_sessions/${sessionId}`)['questionVersionIds']);
      expect(world.questionsOf(sessionId)).toHaveLength(5);
    }
    expect(orders[0]).not.toEqual(orders[1]);
  });
});

describe('session lifecycle', () => {
  it('stores the complete session and opens the first question without its key', async () => {
    const world = new World();
    const session = await world.start(SMALL, 10);
    const stored = world.read(`practice_sessions/${session.sessionId}`);
    expect(stored).toEqual({
      userId: UID,
      courseId: COURSE_A,
      topicId: SMALL,
      requestedCount: 10,
      questionRefs: stored['questionRefs'],
      questionVersionIds: (stored['questionRefs'] as { versionId: string }[]).map(
        ({ versionId }) => versionId,
      ),
      actualCount: 3,
      excludedQuestionIndexes: [],
      currentIndex: 0,
      status: 'ACTIVE',
      cancellationReason: null,
      correctCount: 0,
      wrongCount: 0,
      blankCount: 0,
      createdAt: AT,
      updatedAt: AT,
      finishedAt: null,
    });
    expect(world.read(`users/${UID}`)['activePracticeSessionId']).toBe(session.sessionId);
    expect(session).toMatchObject({
      status: 'ACTIVE',
      evaluatedCount: 3,
      currentIndex: 0,
      answeredCount: 0,
      questionPhase: 'OPEN',
      lockedAnswer: null,
    });
    expect(Object.keys(session.currentQuestion ?? {}).sort()).toEqual([
      'options',
      'questionId',
      'stem',
      'versionId',
    ]);
    expect(JSON.stringify(session)).not.toMatch(/correctOptionKey|explanation|açıklama/);
    expect(await world.session(session.sessionId)).toEqual(session);
  });

  // API-PRACTICE-TC-008/009/013/014/015/021, TC-PRACTICE-016/017
  it('solves one correct, one wrong and one blank question', async () => {
    const world = new World();
    const first = await world.start(SMALL, 10);
    const { sessionId } = first;
    await expect(world.advance(sessionId, 0)).rejects.toEqual(refuses('INVALID_STATE'));

    const locked = await world.submit(first, 'A');
    expect(locked).toEqual({
      sessionId,
      questionIndex: 0,
      lockedAnswer: {
        selectedOptionKey: 'A',
        result: 'CORRECT',
        correctOptionKey: 'A',
        explanation: 'Yerel test açıklaması',
        sources: [{ name: 'Yerel test kaynağı', version: '1' }],
        aiAvailable: true,
        lockedAt: T0.toISOString(),
      },
      answeredCount: 1,
      correctCount: 1,
      wrongCount: 0,
      blankCount: 0,
    });
    expect(await world.session(sessionId)).toMatchObject({
      currentIndex: 0,
      questionPhase: 'LOCKED',
      lockedAnswer: locked.lockedAnswer,
    });
    // The same answer again, even with another operation ID, changes nothing.
    const before = { ...world.store.documents };
    expect(await world.submit(first, 'A')).toEqual(locked);
    await expect(world.submit(first, 'B')).rejects.toEqual(refuses('ANSWER_ALREADY_LOCKED'));
    for (const [path, fields] of Object.entries(before)) {
      expect(world.read(path)).toEqual(fields);
    }

    const second = await world.advance(sessionId, 0);
    expect(second).toMatchObject({ currentIndex: 1, questionPhase: 'OPEN', lockedAnswer: null });
    await expect(world.advance(sessionId, 0)).rejects.toEqual(refuses('INVALID_STATE'));
    expect((await world.submit(second, 'C')).lockedAnswer.result).toBe('WRONG');
    const third = await world.advance(sessionId, 1);
    expect((await world.submit(third, null)).lockedAnswer).toMatchObject({
      selectedOptionKey: null,
      result: 'BLANK',
      correctOptionKey: 'A',
    });
    await expect(world.abandon(sessionId)).rejects.toEqual(refuses('INVALID_STATE'));

    const done = await world.advance(sessionId, 2);
    expect(done).toMatchObject({
      status: 'COMPLETED',
      currentIndex: 2,
      answeredCount: 3,
      questionPhase: null,
      currentQuestion: null,
      lockedAnswer: null,
    });
    await expect(world.advance(sessionId, 2)).rejects.toEqual(refuses('INVALID_STATE'));
    await expect(world.abandon(sessionId)).rejects.toEqual(refuses('INVALID_STATE'));
    // A late retry of an accepted answer still finds it (PDD-11 6.5).
    expect(await world.submit(first, 'A')).toMatchObject({ answeredCount: 3 });
    expect(world.read(`users/${UID}`)['activePracticeSessionId']).toBeNull();
    expect(world.read(`user_statistics/${UID}`)).toMatchObject({
      practice: {
        correctCount: 1,
        wrongCount: 1,
        blankCount: 1,
        completedSessionCount: 1,
        abandonedSessionCount: 0,
      },
    });
    const review = await world.review(sessionId);
    expect(review.accuracyPercent).toBe(33);
    expect(review.answers.map(({ lockedAnswer }) => lockedAnswer?.result)).toEqual([
      'CORRECT',
      'WRONG',
      'BLANK',
    ]);
  });

  // API-PRACTICE-TC-010
  it('refuses another position, question or version', async () => {
    const world = new World();
    const session = await world.start(SMALL, 10);
    const other = { questionId: questionIdOf(COURSE_A, 11), versionId: versionIdOf(COURSE_A, 11) };
    for (const overrides of [
      { questionIndex: 1 },
      { questionIndex: 9 },
      { questionId: other.questionId },
      { versionId: other.versionId },
    ]) {
      await expect(world.submit(session, 'A', undefined, overrides)).rejects.toEqual(
        refuses('INVALID_STATE'),
      );
    }
    expect(world.store.list('practice_answers')).toEqual([]);
  });

  // API-PRACTICE-TC-016
  it('abandons without inventing blank answers or solutions', async () => {
    const world = new World();
    const session = await world.start(SMALL, 10);
    await world.submit(session, 'A');
    const ended = await world.abandon(session.sessionId);
    expect(ended).toMatchObject({ status: 'ABANDONED', answeredCount: 1, blankCount: 0 });
    const review = await world.review(session.sessionId);
    expect(review).toMatchObject({ accuracyPercent: null, actualCount: 3 });
    expect(review.answers).toHaveLength(1);
    expect(world.read(`user_statistics/${UID}`)).toMatchObject({
      practice: { completedSessionCount: 0, abandonedSessionCount: 1 },
    });
    expect((await world.start(SMALL, 10)).status).toBe('ACTIVE');
  });

  // API-PRACTICE-TC-020
  it('keeps the pinned version when a question gets a new one', async () => {
    const world = new World();
    const session = await world.start(SMALL, 10);
    const questionId = session.currentQuestion?.questionId ?? '';
    world.change(`questions/${questionId}`, { currentVersionId: key('question-version', 'new') });
    expect(await world.session(session.sessionId)).toEqual(session);
    // The old answer is history, but no longer part of the current pool.
    await world.submit(session, 'A');
    expect(world.read(`users/${UID}/course_statistics/${COURSE_A}`)).toMatchObject({
      correctCount: 1,
      distinctAnsweredCount: 0,
    });
  });
});

describe('operation IDs (PDD-04 10.8)', () => {
  // API-PRACTICE-TC-004/005
  it('repeats a finished operation without a new effect', async () => {
    const world = new World();
    const operation = operationUuid(500);
    const session = await world.start(SMALL, 5, operation);
    const { sessionId } = session;
    expect(await world.start(SMALL, 5, operation)).toEqual(session);
    await expect(world.start(SMALL, 10, operation)).rejects.toEqual(refuses('OPERATION_ID_REUSED'));
    await expect(world.abandon(sessionId, operation)).rejects.toEqual(
      refuses('OPERATION_ID_REUSED'),
    );
    const exists = await world.start(SMALL, 5).catch((error: unknown) => error);
    expect(exists).toBeInstanceOf(ActivePracticeError);
    expect((exists as AppError).toDetails(null)).toEqual({
      appCode: 'ACTIVE_PRACTICE_EXISTS',
      operationId: null,
      fieldErrors: {},
      retryAfterSeconds: null,
      sessionId,
    });

    const [submit, advance] = [operationUuid(501), operationUuid(502)];
    await world.submit(session, 'A', submit);
    const moved = await world.advance(sessionId, 0, advance);
    const before = { ...world.store.documents };
    expect(await world.advance(sessionId, 0, advance)).toEqual(moved);
    expect(await world.submit(session, 'A', submit)).toMatchObject({
      questionIndex: 0,
      answeredCount: 1,
    });
    expect(world.store.documents).toEqual(before);

    await world.abandon(sessionId);
    expect(await world.start(SMALL, 5, operation)).toMatchObject({
      sessionId,
      status: 'ABANDONED',
    });
    expect(world.store.list('practice_sessions')).toHaveLength(1);
  });

  it('stores no answer key in the operation record', async () => {
    const world = new World();
    const operation = operationUuid(500);
    const session = await world.start(SMALL, 5);
    await world.submit(session, 'B', operation);
    const stored = world.read(`api_operations/${key('api-operation', UID, operation)}`);
    expect(stored).toEqual({
      actorUserId: UID,
      operationId: operation,
      functionName: 'submitPracticeAnswer',
      contractVersion: 1,
      payloadHash: expect.stringMatching(/^[0-9a-f]{64}$/) as unknown,
      status: 'SUCCEEDED',
      resourceType: 'PRACTICE_SESSION',
      resourceId: session.sessionId,
      resultMeta: { questionIndex: 0 },
      errorCode: null,
      createdAt: AT,
      updatedAt: AT,
      completedAt: AT,
    });
  });
});

describe('statistics (PDD-04 5.3, 8, 15)', () => {
  const progressPathOf = (session: PracticeSessionData) =>
    `users/${UID}/question_progress/${session.currentQuestion?.questionId ?? ''}`;

  it('counts a non-blank answer once in every projection', async () => {
    const world = new World();
    const statistics = world.read(`user_statistics/${UID}`);
    const session = await world.start(SMALL, 5);
    await world.submit(session, 'A');
    expect(world.read(progressPathOf(session))).toEqual({
      practiceAnsweredCount: 1,
      duelAnsweredCount: 0,
      lastPracticeAnsweredAt: AT,
      lastDuelAnsweredAt: null,
      hasCorrectPractice: true,
      hasCorrectDuel: false,
      updatedAt: AT,
    });
    expect(world.read(`users/${UID}/course_statistics/${COURSE_A}`)).toEqual({
      correctCount: 1,
      wrongCount: 0,
      blankCount: 0,
      distinctAnsweredCount: 1,
      updatedAt: AT,
    });
    expect(world.read(`users/${UID}/daily_activity/2026-01-15`)).toEqual({
      practiceAnsweredCount: 1,
      duelAnsweredCount: 0,
      firstActivityAt: AT,
      updatedAt: AT,
    });
    expect(world.read(`user_statistics/${UID}`)).toEqual({
      ...statistics,
      practice: { ...(statistics['practice'] as Fields), correctCount: 1 },
      distinctCorrectCount: 1,
      currentStreak: 1,
      lastActivityDayKey: '2026-01-15',
      updatedAt: AT,
    });
  });

  // API-PRACTICE-TC-012
  it('keeps progress and streak untouched by a blank answer', async () => {
    const world = new World();
    const session = await world.start(SMALL, 5);
    await world.submit(session, null);
    expect(world.read(progressPathOf(session))).toEqual({});
    expect(world.store.list(`users/${UID}/daily_activity`)).toEqual([]);
    expect(world.read(`user_statistics/${UID}`)).toMatchObject({
      practice: { blankCount: 1 },
      distinctCorrectCount: 0,
      currentStreak: 0,
      lastActivityDayKey: null,
    });
    expect(world.read(`users/${UID}/course_statistics/${COURSE_A}`)).toMatchObject({
      blankCount: 1,
      distinctAnsweredCount: 0,
    });
  });

  it('counts a question once, also when a duel or an old answer was correct', async () => {
    const duel = questionIdOf(COURSE_A, 1);
    const path = `users/${UID}/question_progress/${duel}`;
    const world = new World({
      [path]: { ...progress(0, AT, 2), hasCorrectDuel: true },
      [`users/${UID}/daily_activity/2026-01-15`]: {
        practiceAnsweredCount: 0,
        duelAnsweredCount: 4,
        firstActivityAt: daysAgo(0),
        updatedAt: AT,
      },
    });
    await world.solve(await world.start(SMALL, 5), ['A', 'A', 'A']);
    await world.solve(await world.start(SMALL, 5), ['A', 'B', 'A']);
    expect(world.read(`user_statistics/${UID}`)).toMatchObject({
      practice: { correctCount: 5, wrongCount: 1, completedSessionCount: 2 },
      distinctCorrectCount: 2,
      currentStreak: 1,
    });
    expect(world.read(path)).toMatchObject({
      practiceAnsweredCount: 2,
      duelAnsweredCount: 2,
      hasCorrectPractice: true,
      hasCorrectDuel: true,
    });
    expect(world.read(`users/${UID}/course_statistics/${COURSE_A}`)).toMatchObject({
      correctCount: 5,
      distinctAnsweredCount: 3,
    });
    expect(world.read(`users/${UID}/daily_activity/2026-01-15`)).toMatchObject({
      practiceAnsweredCount: 6,
      duelAnsweredCount: 4,
    });
  });

  // TC-ACH-001, TC-ACH-002, TC-PROFILE-009
  it('awards with the answer and the finished session, once each', async () => {
    const world = new World();
    world.change(`user_statistics/${UID}`, { distinctCorrectCount: 99 });
    world.store.documents[`public_profiles/${UID}`] = { title: 'STAJYER' };
    const session = await world.start(SMALL, 5);
    const operation = world.nextOperation();
    await world.submit(session, 'A', operation);
    await world.submit(session, 'A', operation);
    expect(world.read(`public_profiles/${UID}`)['title']).toBe('AVUKAT');
    expect(world.read(awardPath(UID, 'LAW_SCHOLAR'))['badgeId']).toBe('LAW_SCHOLAR');
    expect(world.read(awardNoticePath(UID, 'TITLE_EARNED', 'AVUKAT'))['type']).toBe('TITLE_EARNED');
    expect(world.store.documents).not.toHaveProperty([awardPath(UID, 'FIRST_FILE')]);

    let current = await world.advance(session.sessionId, 0);
    await world.submit(current, null);
    current = await world.advance(session.sessionId, 1);
    await world.submit(current, 'B');
    await world.advance(session.sessionId, 2);
    expect(world.read(awardPath(UID, 'FIRST_FILE'))['sourceEventId']).toBe(session.sessionId);
    expect(world.store.list('user_badges')).toHaveLength(2);
    expect(world.store.list('notifications')).toHaveLength(3);
  });

  it('gives no badge for an abandoned session', async () => {
    const world = new World();
    const { sessionId } = await world.start(SMALL, 5);
    await world.abandon(sessionId);
    expect(world.store.list('user_badges')).toEqual([]);
  });

  it('gives the week badge with the seventh day, not for a blank answer', async () => {
    const world = new World();
    world.change(`user_statistics/${UID}`, { currentStreak: 6, lastActivityDayKey: '2026-01-14' });
    const session = await world.start(SMALL, 5);
    await world.submit(session, null);
    expect(world.store.list('user_badges')).toEqual([]);
    const next = await world.advance(session.sessionId, 0);
    await world.submit(next, 'B');
    expect(world.store.documents).toHaveProperty([awardPath(UID, 'CONSISTENT_LAWYER')]);
  });

  it('follows the Istanbul calendar for the streak', async () => {
    const world = new World();
    const session = await world.start(FULL, 10);
    let current = session;
    for (const [now, dayKey, streak] of [
      ['2026-01-15T20:59:59.999Z', '2026-01-15', 1],
      ['2026-01-15T21:00:00.000Z', '2026-01-16', 2],
      ['2026-01-16T20:00:00.000Z', '2026-01-16', 2],
      ['2026-01-17T09:00:00.000Z', '2026-01-17', 3],
      ['2026-01-19T09:00:00.000Z', '2026-01-19', 1],
    ] as const) {
      world.now = new Date(now);
      await world.submit(current, 'A');
      current = await world.advance(session.sessionId, current.currentIndex);
      expect(world.read(`user_statistics/${UID}`)).toMatchObject({
        currentStreak: streak,
        lastActivityDayKey: dayKey,
      });
    }
  });

  it('refuses broken counters instead of repairing them', async () => {
    const world = new World();
    const session = await world.start(SMALL, 5);
    world.change(`user_statistics/${UID}`, { distinctCorrectCount: -1 });
    await expect(world.submit(session, 'A')).rejects.toEqual(refuses('INTERNAL_ERROR'));
    expect(world.store.list('practice_answers')).toEqual([]);
  });
});

describe('withdrawn content (PDD-11 12.7)', () => {
  const versionPath = (session: PracticeSessionData, index: number, world: World) => {
    const stored = world.read(`practice_sessions/${session.sessionId}`);
    return `question_versions/${(stored['questionVersionIds'] as string[])[index] ?? ''}`;
  };

  it('closes an active session until it is reconciled', async () => {
    const world = new World();
    const operation = operationUuid(500);
    const session = await world.start(SMALL, 5, operation);
    await world.submit(session, 'A');
    world.change(versionPath(session, 2, world), { withdrawnAt: AT });
    const withdrawn = refuses('CONTENT_WITHDRAWN');
    await expect(world.session(session.sessionId)).rejects.toEqual(withdrawn);
    await expect(world.submit(session, 'A')).rejects.toEqual(withdrawn);
    await expect(world.advance(session.sessionId, 0)).rejects.toEqual(withdrawn);
    await expect(world.abandon(session.sessionId)).rejects.toEqual(withdrawn);
    await expect(world.start(SMALL, 5, operation)).rejects.toEqual(withdrawn);
  });

  it('skips a position that is already excluded', async () => {
    const world = new World();
    const session = await world.start(SMALL, 5);
    world.change(versionPath(session, 1, world), { withdrawnAt: AT });
    world.change(`practice_sessions/${session.sessionId}`, { excludedQuestionIndexes: [1] });
    await world.submit(session, 'A');
    const next = await world.advance(session.sessionId, 0);
    expect(next).toMatchObject({ currentIndex: 2, excludedCount: 1, evaluatedCount: 2 });
    await world.submit(next, 'B');
    expect(await world.advance(session.sessionId, 2)).toMatchObject({ status: 'COMPLETED' });
    expect((await world.review(session.sessionId)).accuracyPercent).toBe(50);
  });

  it('hides a withdrawn answer of a finished session but keeps the counters', async () => {
    const world = new World();
    const session = await world.start(SMALL, 5);
    await world.solve(session, ['A', 'A', 'A']);
    world.change(versionPath(session, 0, world), { withdrawnAt: AT });
    const review = await world.review(session.sessionId);
    expect(review).toMatchObject({ correctCount: 3, accuracyPercent: 100 });
    expect(review.answers[0]).toEqual({
      questionIndex: 0,
      questionId: session.currentQuestion?.questionId,
      versionId: session.currentQuestion?.versionId,
      stem: null,
      options: null,
      lockedAnswer: null,
      contentStatus: 'CONTENT_WITHDRAWN',
    });
    await expect(world.submit(session, 'A')).rejects.toEqual(refuses('CONTENT_WITHDRAWN'));
  });

  it('reports a cancelled session without a percentage', async () => {
    const id = sessionUuid(90);
    const world = new World(
      finishedSession(UID, id, [1], AT, {
        status: 'CANCELLED',
        cancellationReason: 'CONTENT_WITHDRAWN',
        excludedQuestionIndexes: [0],
        wrongCount: 0,
      }),
    );
    world.change(`practice_answers/${key('practice-answer', id, 0)}`, { excludedAt: AT });
    world.change(`question_versions/${versionIdOf(COURSE_A, 1)}`, { withdrawnAt: AT });
    expect(await world.session(id)).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: 'CONTENT_WITHDRAWN',
      evaluatedCount: 0,
      answeredCount: 0,
    });
    expect(await world.review(id)).toMatchObject({
      accuracyPercent: null,
      answers: [{ contentStatus: 'CONTENT_WITHDRAWN', lockedAnswer: null }],
    });
  });
});

describe('ownership and integrity', () => {
  // API-PRACTICE-TC-022
  it('opens only own sessions in the right state', async () => {
    const foreign = sessionUuid(90);
    const world = new World(finishedSession(OTHER, foreign, [1], AT));
    const missing = sessionUuid(91);
    const mutate = (id: string) =>
      world.submit(
        {
          sessionId: id,
          currentIndex: 0,
          currentQuestion: {
            questionId: questionIdOf(COURSE_A, 1),
            versionId: versionIdOf(COURSE_A, 1),
          },
        } as unknown as PracticeSessionData,
        'B',
      );
    for (const attempt of [
      (id: string) => world.session(id),
      (id: string) => world.review(id),
      (id: string) => world.advance(id, 0),
      (id: string) => world.abandon(id),
      mutate,
    ]) {
      await expect(attempt(foreign)).rejects.toEqual(refuses('ACCESS_DENIED'));
      await expect(attempt(missing)).rejects.toEqual(refuses('RESOURCE_NOT_FOUND'));
    }
    await expect(world.history(foreign)).rejects.toEqual(refuses('INVALID_INPUT'));

    const session = await world.start(SMALL, 5);
    await expect(world.review(session.sessionId)).rejects.toEqual(refuses('INVALID_STATE'));
    await expect(world.history(session.sessionId)).rejects.toEqual(refuses('INVALID_INPUT'));
  });

  it('refuses contradicting documents', async () => {
    const changes: ((world: World, session: PracticeSessionData) => void)[] = [
      (world) => {
        world.change(`users/${UID}`, { activePracticeSessionId: null });
      },
      (world, { sessionId }) => {
        world.change(`practice_sessions/${sessionId}`, { correctCount: 0 });
      },
      (world, { sessionId }) => {
        world.change(`practice_sessions/${sessionId}`, { status: 'PAUSED' });
      },
      (world, { sessionId }) => {
        world.change(`practice_sessions/${sessionId}`, { currentIndex: 1, correctCount: 1 });
        world.change(`practice_answers/${key('practice-answer', sessionId, 0)}`, {
          result: 'WRONG',
        });
      },
      (world, { sessionId }) => {
        world.change(`practice_answers/${key('practice-answer', sessionId, 0)}`, { userId: OTHER });
      },
      (world, { currentQuestion }) => {
        delete world.store.documents[`question_solutions/${currentQuestion?.versionId ?? ''}`];
      },
    ];
    for (const change of changes) {
      const world = new World();
      const session = await world.start(SMALL, 5);
      await world.submit(session, 'A');
      change(world, session);
      await expect(world.session(session.sessionId)).rejects.toEqual(refuses('INTERNAL_ERROR'));
    }
    const pointer = new World();
    pointer.change(`users/${UID}`, { activePracticeSessionId: sessionUuid(77) });
    await expect(pointer.start(SMALL, 5)).rejects.toEqual(refuses('INTERNAL_ERROR'));
  });

  it('pages the finished sessions, newest first', async () => {
    const documents: Documents = {};
    for (const number of range(1, 21)) {
      Object.assign(
        documents,
        finishedSession(UID, sessionUuid(100 + number), [1], daysAgo(Math.floor(number / 2))),
      );
    }
    Object.assign(documents, finishedSession(OTHER, sessionUuid(300), [1], AT));
    const world = new World(documents);
    await world.start(SMALL, 5);
    const first = await world.history(null);
    expect(first.items).toHaveLength(20);
    expect(first.items.slice(0, 3).map(({ sessionId }) => sessionId)).toEqual([
      sessionUuid(101),
      sessionUuid(103),
      sessionUuid(102),
    ]);
    expect(first.nextCursor).toBe(first.items[19]?.sessionId);
    const second = await world.history(first.nextCursor);
    expect(second.items.map(({ sessionId }) => sessionId)).toEqual([sessionUuid(120)]);
    expect(second.nextCursor).toBeNull();
    expect(second.items[0]).toMatchObject({
      accuracyPercent: 0,
      finishedAt: expect.any(String) as string,
    });
  });
});

describe('request contract', () => {
  const read = (payload: unknown) => new World().request(payload);
  const mutation = (payload: unknown) => new World().request(payload, operationUuid(1));

  it('refuses unknown, missing and mistyped fields', () => {
    const sessionId = sessionUuid(1);
    const answer = {
      sessionId,
      questionIndex: 0,
      questionId: questionIdOf(COURSE_A, 1),
      versionId: versionIdOf(COURSE_A, 1),
      selectedOptionKey: 'A',
    };
    const start = { courseId: COURSE_A, topicId: null, requestedCount: 5 };
    expect(parseSubmitPracticeAnswer(mutation(answer)).input).toEqual(answer);
    expect(parseStartPracticeSession(mutation(start)).input).toEqual(start);
    const refused: (() => unknown)[] = [
      () => parseGetPracticeCatalog(read({})),
      () => parseGetPracticeCatalog(read({ courseId: '../users' })),
      () => parseGetPracticeSession(read({ sessionId: 'x/y' })),
      () => parseGetPracticeSession(read({ sessionId, uid: OTHER })),
      () => parseGetPracticeReview(mutation({ sessionId })),
      () => parseGetPracticeHistory(read({ cursor: '' })),
      () => parseStartPracticeSession(mutation({ ...start, requestedCount: 7 })),
      () => parseStartPracticeSession(mutation({ ...start, topicId: 'genel' })),
      () => parseStartPracticeSession(read(start)),
      () => parseSubmitPracticeAnswer(mutation({ ...answer, selectedOptionKey: '' })),
      () => parseSubmitPracticeAnswer(mutation({ ...answer, selectedOptionKey: 'F' })),
      () => parseSubmitPracticeAnswer(mutation({ ...answer, questionIndex: -1 })),
      () => parseSubmitPracticeAnswer(mutation({ ...answer, result: 'CORRECT' })),
      () => parseAdvancePracticeQuestion(mutation({ sessionId, fromQuestionIndex: '0' })),
      () => parseAbandonPracticeSession(mutation({})),
    ];
    for (const attempt of refused) {
      expect(attempt).toThrow(refuses('INVALID_INPUT'));
    }
  });

  /** Every practice call; only the second one starts new work. */
  const callsOf = (world: World, session: PracticeSessionData) => [
    () => world.catalog(null),
    () => world.start(SMALL, 5),
    () => world.session(session.sessionId),
    () => world.submit(session, 'A'),
    () => world.advance(session.sessionId, 0),
    () => world.abandon(session.sessionId),
    () => world.history(null),
    () => world.review(session.sessionId),
  ];

  it('refuses every call for an old build and an unusable config', async () => {
    const world = new World();
    const calls = callsOf(world, await world.start(SMALL, 5));
    for (const [fields, code] of [
      [{ iosMinBuild: 2, maintenanceEnabled: true }, 'UPDATE_REQUIRED'],
      [{ iosMinBuild: 1, maintenanceEnabled: 'no' }, 'TEMPORARILY_UNAVAILABLE'],
    ] as const) {
      world.change('app_config/mobile', fields);
      for (const call of calls) {
        await expect(call()).rejects.toEqual(refuses(code));
      }
    }
  });

  it('starts nothing in maintenance but lets a running session go on', async () => {
    const world = new World();
    const operation = world.nextOperation();
    const session = await world.start(SMALL, 5, operation);
    world.change('app_config/mobile', { maintenanceEnabled: true });
    for (const call of callsOf(world, session)) {
      await call().catch((error: unknown) => {
        expect(error).toEqual(refuses('MAINTENANCE'));
      });
    }
    await expect(world.start(SMALL, 5)).rejects.toEqual(refuses('MAINTENANCE'));
    await expect(world.start(SMALL, 5, operation)).rejects.toEqual(refuses('MAINTENANCE'));
    const { answers, status } = await world.review(session.sessionId);
    expect(status).toBe('ABANDONED');
    expect(answers).toHaveLength(1);
  });
});
