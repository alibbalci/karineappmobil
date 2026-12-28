import { isActiveCourse, readCoursePool } from '../../../core/contract/course-pool.js';
import type { PracticeSessionRecord } from '../../../core/contract/practice-session-record.js';
import {
  requireActivePractice,
  toPracticeSession,
} from '../../../core/contract/practice-session-record.js';
import type { PoolQuestion } from '../../../core/contract/question-pool.js';
import type { Instant, StoredFields, StoredRecord } from '../../../core/contract/stored-record.js';
import { isText, requireValue } from '../../../core/contract/stored-record.js';
import { toQuestionProgress } from '../../../core/contract/study-progress.js';
import { ActivePracticeError, AppError } from '../../../core/errors/app-error.js';
import type { PracticeSessionData } from '../domain/practice-data.js';
import { toSessionData } from '../domain/practice-data.js';
import { assembleSession } from '../domain/practice-session.js';
import { selectQuestions } from '../domain/question-selection.js';
import { readOwnSession, sessionPath } from './own-session.js';
import type { PracticeContext, PracticeRequest, PracticeScope } from './practice-request.js';
import { runMutation } from './practice-request.js';
import type { PracticeReader } from './practice-store.js';

const RECENT_SESSIONS = 10;

export type StartInput = {
  readonly courseId: string;
  readonly topicId: string | null;
  readonly requestedCount: 5 | 10;
};

export function startPracticeSession(
  context: PracticeContext,
  parse: () => PracticeRequest<StartInput>,
): Promise<PracticeSessionData> {
  return runMutation(
    context,
    { functionName: 'startPracticeSession', maintenance: 'BLOCK_NEW' },
    parse,
    async (scope, at) => {
      const { reader, uid, user, input } = scope;
      await assertScopeExists(reader, input);
      await assertNoActiveSession(reader, uid, user['activePracticeSessionId']);
      const questions = await pickQuestions(context, scope);
      const sessionId = context.newSessionId();
      const fields = initialSession(uid, input, questions, at);

      const versionIds = questions.map(({ versionId }) => versionId);
      const [versions, solutions] = await Promise.all([
        reader.byIds('question_versions', versionIds),
        reader.byIds('question_solutions', versionIds),
      ]);
      const record = toPracticeSession(sessionId, fields);
      return {
        sessionId,
        resultMeta: {},
        writes: [
          { kind: 'create', path: sessionPath(sessionId), fields },
          {
            kind: 'update',
            path: `users/${uid}`,
            fields: { activePracticeSessionId: sessionId, updatedAt: at },
          },
        ],
        result: toSessionData(assembleSession(record, versions, solutions, new Map())),
      };
    },
    async (scope, sessionId) => toSessionData(await readOwnSession(scope, sessionId)),
  );
}

async function assertScopeExists(
  reader: PracticeReader,
  { courseId, topicId }: StartInput,
): Promise<void> {
  if (!(await isActiveCourse(reader, courseId))) {
    throw new AppError('RESOURCE_NOT_FOUND');
  }
  if (topicId === null) {
    return;
  }
  const topic = await reader.document(`topics/${topicId}`);
  if (topic !== null && topic['courseId'] !== courseId) {
    throw new AppError('INVALID_INPUT');
  }
  if (topic?.['isActive'] !== true) {
    throw new AppError('RESOURCE_NOT_FOUND');
  }
}

/** A broken pointer refuses too; it never allows a second session. */
async function assertNoActiveSession(
  reader: PracticeReader,
  uid: string,
  pointer: unknown,
): Promise<void> {
  if (pointer === null) {
    return;
  }
  const sessionId = requireValue(pointer, isText);
  requireActivePractice(uid, sessionId, await reader.document(sessionPath(sessionId)));
  throw new ActivePracticeError(sessionId);
}

async function pickQuestions(
  { randomInt, reportEvent }: PracticeContext,
  { reader, uid, input }: PracticeScope<StartInput>,
): Promise<readonly PoolQuestion[]> {
  const { courseId, topicId, requestedCount } = input;
  const course = await readCoursePool(reader, courseId, () => {
    reportEvent('PRACTICE_CANDIDATE_INVALID');
  });
  const pool = course.questions.filter(
    (question) => topicId === null || question.topicId === topicId,
  );
  if (pool.length === 0) {
    throw new AppError('NO_ELIGIBLE_QUESTIONS');
  }
  const [progress, lastSession] = await Promise.all([
    reader.byIds(
      `users/${uid}/question_progress`,
      pool.map(({ questionId }) => questionId),
    ),
    readLastFinishedSession(reader, uid),
  ]);
  return selectQuestions(
    pool,
    requestedCount,
    (questionId) => toQuestionProgress(progress.get(questionId)),
    new Set(lastSession?.questionRefs.map(({ questionId }) => questionId)),
    randomInt,
  );
}

/** The newest completed or abandoned session; cancelled ones do not count. */
async function readLastFinishedSession(
  reader: PracticeReader,
  uid: string,
): Promise<PracticeSessionRecord | null> {
  let previous: StoredRecord | null = null;
  for (;;) {
    const page: readonly StoredRecord[] = await reader.sessionsAfter(
      uid,
      previous,
      RECENT_SESSIONS,
    );
    const finished = page
      .map(({ id, fields }) => toPracticeSession(id, fields))
      .find(({ status }) => status === 'COMPLETED' || status === 'ABANDONED');
    if (finished !== undefined) {
      return finished;
    }
    if (page.length < RECENT_SESSIONS) {
      return null;
    }
    previous = page.at(-1) ?? null;
  }
}

/** Every field of PDD-04 5.1. The question list never changes afterwards. */
function initialSession(
  uid: string,
  { courseId, topicId, requestedCount }: StartInput,
  questions: readonly PoolQuestion[],
  at: Instant,
): StoredFields {
  return {
    userId: uid,
    courseId,
    topicId,
    requestedCount,
    questionRefs: questions.map(({ questionId, versionId }) => ({ questionId, versionId })),
    questionVersionIds: questions.map(({ versionId }) => versionId),
    actualCount: questions.length,
    excludedQuestionIndexes: [],
    currentIndex: 0,
    status: 'ACTIVE',
    cancellationReason: null,
    correctCount: 0,
    wrongCount: 0,
    blankCount: 0,
    createdAt: at,
    updatedAt: at,
    finishedAt: null,
  };
}
