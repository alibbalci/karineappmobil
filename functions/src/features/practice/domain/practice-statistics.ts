import type { AnswerResult } from '../../../core/contract/question-content.js';
import type { Instant, StoredFields } from '../../../core/contract/stored-record.js';
import { isCount, requireValue } from '../../../core/contract/stored-record.js';
import {
  increment,
  nextActivity,
  nextStreak,
  requireStatistics,
  toQuestionProgress,
} from '../../../core/contract/study-progress.js';

const COUNTER_OF = {
  CORRECT: 'correctCount',
  WRONG: 'wrongCount',
  BLANK: 'blankCount',
} as const satisfies Record<AnswerResult, string>;

/** The documents that the first acceptance of one answer changes. */
export interface AnswerProjections {
  readonly userStatistics: StoredFields;
  readonly courseStatistics: StoredFields;
  /** Null for a blank answer, which is neither progress nor activity. */
  readonly questionProgress: StoredFields | null;
  readonly dailyActivity: StoredFields | null;
}

export interface ProjectionInput {
  readonly result: AnswerResult;
  readonly at: Instant;
  readonly dayKey: string;
  readonly questionId: string;
  readonly userStatistics: StoredFields | null;
  readonly courseStatistics: StoredFields | null;
  readonly dailyActivity: StoredFields | null;
  /** Current progress of the answered and every eligible question. */
  readonly progressOf: (questionId: string) => StoredFields | undefined;
  /** Every question of the course that a new session could use now. */
  readonly eligibleQuestionIds: readonly string[];
}

/** PDD-04 5.3, 8.1-8.3 and 15. The caller applies it exactly once. */
export function projectAnswer(input: ProjectionInput): AnswerProjections {
  const { result, at, questionId } = input;
  const isAnswered = result !== 'BLANK';
  const before = toQuestionProgress(input.progressOf(questionId));
  const isFirstCorrect =
    result === 'CORRECT' && !before.hasCorrectPractice && !before.hasCorrectDuel;
  const distinctAnsweredCount = new Set(
    input.eligibleQuestionIds.filter(
      (id) =>
        (isAnswered && id === questionId) ||
        toQuestionProgress(input.progressOf(id)).answeredCount > 0,
    ),
  ).size;

  const statistics = requireStatistics(input.userStatistics);
  const course = input.courseStatistics;
  const counters = Object.fromEntries(
    Object.values(COUNTER_OF).map((name) => [
      name,
      (course === null ? 0 : requireValue(course[name], isCount)) +
        (name === COUNTER_OF[result] ? 1 : 0),
    ]),
  );
  return {
    userStatistics: {
      practice: increment(statistics.practice, COUNTER_OF[result]),
      distinctCorrectCount: statistics.distinctCorrectCount + (isFirstCorrect ? 1 : 0),
      ...(isAnswered ? nextStreak(statistics, input.dayKey) : {}),
      updatedAt: at,
    },
    courseStatistics: { ...counters, distinctAnsweredCount, updatedAt: at },
    questionProgress: isAnswered
      ? {
          practiceAnsweredCount: before.answeredCount + 1,
          lastPracticeAnsweredAt: at,
          hasCorrectPractice: before.hasCorrectPractice || result === 'CORRECT',
          ...(input.progressOf(questionId) === undefined
            ? { duelAnsweredCount: 0, lastDuelAnsweredAt: null, hasCorrectDuel: false }
            : {}),
          updatedAt: at,
        }
      : null,
    dailyActivity: isAnswered
      ? nextActivity(input.dailyActivity, 'practiceAnsweredCount', at)
      : null,
  };
}

/** Counts one finished session; the caller applies it exactly once. */
export function projectFinishedSession(
  userStatistics: StoredFields | null,
  status: 'COMPLETED' | 'ABANDONED',
  at: Instant,
): StoredFields {
  const { practice } = requireStatistics(userStatistics);
  const counter = status === 'COMPLETED' ? 'completedSessionCount' : 'abandonedSessionCount';
  return { practice: increment(practice, counter), updatedAt: at };
}
