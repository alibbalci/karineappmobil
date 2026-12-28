import type { Instant, StoredFields } from '../../../core/contract/stored-record.js';
import {
  inconsistent,
  isCount,
  isFields,
  isInstant,
  requireThat,
  requireValue,
} from '../../../core/contract/stored-record.js';
import { previousDayKey } from '../../../core/keys/day-key.js';
import type { AnswerResult } from './practice-answer.js';
import type { AnswerHistory } from './question-selection.js';

const COUNTER_OF = {
  CORRECT: 'correctCount',
  WRONG: 'wrongCount',
  BLANK: 'blankCount',
} as const satisfies Record<AnswerResult, string>;

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
const isDayKey = (value: unknown): value is string =>
  typeof value === 'string' && DAY_KEY.test(value);

interface QuestionProgress extends AnswerHistory {
  readonly hasCorrectPractice: boolean;
  readonly hasCorrectDuel: boolean;
}

/** Reads PDD-04 5.3; a question without a record was never answered. */
export function toQuestionProgress(fields: StoredFields | undefined): QuestionProgress {
  if (fields === undefined) {
    return {
      answeredCount: 0,
      lastAnsweredAt: null,
      hasCorrectPractice: false,
      hasCorrectDuel: false,
    };
  }
  const answeredCount = requireValue(fields['practiceAnsweredCount'], isCount);
  const lastAnsweredAt = fields['lastPracticeAnsweredAt'];
  requireThat((lastAnsweredAt === null) === (answeredCount === 0));
  return {
    answeredCount,
    lastAnsweredAt: lastAnsweredAt === null ? null : requireValue(lastAnsweredAt, isInstant),
    hasCorrectPractice: requireValue(fields['hasCorrectPractice'], isBoolean),
    hasCorrectDuel: requireValue(fields['hasCorrectDuel'], isBoolean),
  };
}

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
    dailyActivity: isAnswered ? nextActivity(input.dailyActivity, at) : null,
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

interface UserStatistics {
  readonly practice: StoredFields;
  readonly distinctCorrectCount: number;
  readonly currentStreak: number;
  readonly lastActivityDayKey: string | null;
}

function requireStatistics(fields: StoredFields | null): UserStatistics {
  if (fields === null) {
    throw inconsistent();
  }
  const { lastActivityDayKey } = fields;
  return {
    practice: requireValue(fields['practice'], isFields),
    distinctCorrectCount: requireValue(fields['distinctCorrectCount'], isCount),
    currentStreak: requireValue(fields['currentStreak'], isCount),
    lastActivityDayKey:
      lastActivityDayKey === null ? null : requireValue(lastActivityDayKey, isDayKey),
  };
}

const increment = (counters: StoredFields, name: string): StoredFields => ({
  ...counters,
  [name]: requireValue(counters[name], isCount) + 1,
});

/** Consecutive Istanbul days with at least one non-blank answer. */
function nextStreak(
  { currentStreak, lastActivityDayKey }: UserStatistics,
  dayKey: string,
): StoredFields {
  if (lastActivityDayKey !== null && lastActivityDayKey >= dayKey) {
    return {};
  }
  return {
    currentStreak: lastActivityDayKey === previousDayKey(dayKey) ? currentStreak + 1 : 1,
    lastActivityDayKey: dayKey,
  };
}

function nextActivity(stored: StoredFields | null, at: Instant): StoredFields {
  return stored === null
    ? { practiceAnsweredCount: 1, duelAnsweredCount: 0, firstActivityAt: at, updatedAt: at }
    : {
        practiceAnsweredCount: requireValue(stored['practiceAnsweredCount'], isCount) + 1,
        updatedAt: at,
      };
}
