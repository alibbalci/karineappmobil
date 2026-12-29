import { studyEvents } from '../../../core/contract/achievement-events.js';
import { isActiveCourse, readCoursePool } from '../../../core/contract/course-pool.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { OptionKey } from '../../../core/contract/question-content.js';
import type { Instant, StoredFields } from '../../../core/contract/stored-record.js';
import { dayKeyAt } from '../../../core/keys/day-key.js';
import type { PracticeAnswer } from '../domain/practice-answer.js';
import type { SubmitAnswerData } from '../domain/practice-data.js';
import { toSubmitData } from '../domain/practice-data.js';
import type { PracticeSession } from '../domain/practice-session.js';
import { answerIdOf, lockAnswer } from '../domain/practice-session.js';
import { projectAnswer } from '../domain/practice-statistics.js';
import { readOwnSession, sessionPath } from './own-session.js';
import type { PracticeContext, PracticeRequest, PracticeScope } from './practice-request.js';
import { runMutation } from './practice-request.js';

export type SubmitInput = {
  readonly sessionId: string;
  readonly questionIndex: number;
  readonly questionId: string;
  readonly versionId: string;
  readonly selectedOptionKey: OptionKey | null;
};

export function submitPracticeAnswer(
  context: PracticeContext,
  parse: () => PracticeRequest<SubmitInput>,
): Promise<SubmitAnswerData> {
  return runMutation(
    context,
    { functionName: 'submitPracticeAnswer', maintenance: 'ALLOW_EXISTING' },
    parse,
    async (scope, at) => {
      const { sessionId, questionIndex } = scope.input;
      const resultMeta = { questionIndex };
      const session = await readOwnSession(scope, sessionId);
      const decision = lockAnswer(session, scope.input, at);
      if (decision.kind === 'REPEATED') {
        return { sessionId, resultMeta, writes: [], result: toSubmitData(session, questionIndex) };
      }
      const { answer, next } = decision;
      return {
        sessionId,
        resultMeta,
        writes: [
          ...sessionWrites(scope, answer, next, at),
          ...(await projectionWrites(context, scope, answer, next, at)),
        ],
        result: toSubmitData(next, questionIndex),
      };
    },
    async (scope, sessionId) =>
      toSubmitData(await readOwnSession(scope, sessionId), scope.input.questionIndex),
  );
}

function sessionWrites(
  { uid, input }: PracticeScope<SubmitInput>,
  { selectedOptionKey, result }: PracticeAnswer,
  { record: { correctCount, wrongCount, blankCount } }: PracticeSession,
  at: Instant,
): readonly DocumentWrite[] {
  const { sessionId, questionIndex, questionId, versionId } = input;
  return [
    {
      kind: 'create',
      path: `practice_answers/${answerIdOf(sessionId, questionIndex)}`,
      fields: {
        sessionId,
        userId: uid,
        questionId,
        versionId,
        questionIndex,
        selectedOptionKey,
        result,
        lockedAt: at,
        excludedAt: null,
      },
    },
    {
      kind: 'update',
      path: sessionPath(sessionId),
      fields: { correctCount, wrongCount, blankCount, updatedAt: at },
    },
  ];
}

/** Statistics, progress, activity and awards change together with the answer. */
async function projectionWrites(
  { now, awardAchievements, reportEvent }: PracticeContext,
  { reader, uid, input: { sessionId, questionIndex, questionId } }: PracticeScope<SubmitInput>,
  { result }: PracticeAnswer,
  { record: { courseId } }: PracticeSession,
  at: Instant,
): Promise<readonly DocumentWrite[]> {
  const dayKey = dayKeyAt(now);
  const paths = {
    userStatistics: `user_statistics/${uid}`,
    courseStatistics: `users/${uid}/course_statistics/${courseId}`,
    questionProgress: `users/${uid}/question_progress/${questionId}`,
    dailyActivity: `users/${uid}/daily_activity/${dayKey}`,
  };
  const pool = (await isActiveCourse(reader, courseId))
    ? await readCoursePool(reader, courseId, () => {
        reportEvent('PRACTICE_CANDIDATE_INVALID');
      })
    : { questions: [] };
  const eligibleQuestionIds = pool.questions.map((question) => question.questionId);
  const [userStatistics, courseStatistics, dailyActivity, progress] = await Promise.all([
    reader.document(paths.userStatistics),
    reader.document(paths.courseStatistics),
    reader.document(paths.dailyActivity),
    reader.byIds(`users/${uid}/question_progress`, [questionId, ...eligibleQuestionIds]),
  ]);
  const projections = projectAnswer({
    result,
    at,
    dayKey,
    questionId,
    userStatistics,
    courseStatistics,
    dailyActivity,
    progressOf: (id) => progress.get(id),
    eligibleQuestionIds,
  });
  const events = studyEvents(
    userStatistics,
    projections.userStatistics,
    answerIdOf(sessionId, questionIndex),
  );
  const upsert = (exists: boolean, path: string, fields: StoredFields | null) =>
    fields === null ? [] : [{ kind: exists ? 'update' : 'create', path, fields } as const];
  return [
    ...upsert(true, paths.userStatistics, projections.userStatistics),
    ...upsert(courseStatistics !== null, paths.courseStatistics, projections.courseStatistics),
    ...upsert(progress.has(questionId), paths.questionProgress, projections.questionProgress),
    ...upsert(dailyActivity !== null, paths.dailyActivity, projections.dailyActivity),
    ...(await awardAchievements(reader, uid, events, now)),
  ];
}
