import { previousDayKey } from '../keys/day-key.js';
import type { Instant, StoredFields } from './stored-record.js';
import {
  inconsistent,
  isCount,
  isFields,
  isInstant,
  requireThat,
  requireValue,
} from './stored-record.js';

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
const isDayKey = (value: unknown): value is string =>
  typeof value === 'string' && DAY_KEY.test(value);

/** What both modes know about one question of one user (PDD-04 5.3). */
export interface QuestionProgress {
  /** Individual answers only. */
  readonly answeredCount: number;
  readonly lastAnsweredAt: Instant | null;
  readonly hasCorrectPractice: boolean;
  readonly duelAnsweredCount: number;
  readonly lastDuelAnsweredAt: Instant | null;
  readonly hasCorrectDuel: boolean;
}

/** Reads PDD-04 5.3; a question without a record was never answered. */
export function toQuestionProgress(fields: StoredFields | undefined): QuestionProgress {
  if (fields === undefined) {
    return {
      answeredCount: 0,
      lastAnsweredAt: null,
      hasCorrectPractice: false,
      duelAnsweredCount: 0,
      lastDuelAnsweredAt: null,
      hasCorrectDuel: false,
    };
  }
  const practice = readAnswers(fields, 'practiceAnsweredCount', 'lastPracticeAnsweredAt');
  const duel = readAnswers(fields, 'duelAnsweredCount', 'lastDuelAnsweredAt');
  return {
    answeredCount: practice.count,
    lastAnsweredAt: practice.lastAt,
    hasCorrectPractice: requireValue(fields['hasCorrectPractice'], isBoolean),
    duelAnsweredCount: duel.count,
    lastDuelAnsweredAt: duel.lastAt,
    hasCorrectDuel: requireValue(fields['hasCorrectDuel'], isBoolean),
  };
}

function readAnswers(fields: StoredFields, countName: string, lastName: string) {
  const count = requireValue(fields[countName], isCount);
  const last = fields[lastName];
  requireThat((last === null) === (count === 0));
  return { count, lastAt: last === null ? null : requireValue(last, isInstant) };
}

export interface UserStatistics {
  readonly practice: StoredFields;
  readonly friendly: StoredFields;
  readonly ranked: StoredFields;
  readonly distinctCorrectCount: number;
  readonly currentStreak: number;
  readonly lastActivityDayKey: string | null;
}

export function requireStatistics(fields: StoredFields | null): UserStatistics {
  if (fields === null) {
    throw inconsistent();
  }
  const { lastActivityDayKey } = fields;
  return {
    practice: requireValue(fields['practice'], isFields),
    friendly: requireValue(fields['friendly'], isFields),
    ranked: requireValue(fields['ranked'], isFields),
    distinctCorrectCount: requireValue(fields['distinctCorrectCount'], isCount),
    currentStreak: requireValue(fields['currentStreak'], isCount),
    lastActivityDayKey:
      lastActivityDayKey === null ? null : requireValue(lastActivityDayKey, isDayKey),
  };
}

export const increment = (counters: StoredFields, name: string): StoredFields => ({
  ...counters,
  [name]: requireValue(counters[name], isCount) + 1,
});

/** Consecutive Istanbul days with at least one non-blank answer (PDD-11 9.6). */
export function nextStreak(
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

/** The streak to show: it is over once a whole day passed without an answer. */
export const visibleStreak = (
  { currentStreak, lastActivityDayKey }: UserStatistics,
  today: string,
): number =>
  lastActivityDayKey !== null && lastActivityDayKey >= previousDayKey(today) ? currentStreak : 0;

/** One more non-blank answer of the day; `at` is stored as it is. */
export function nextActivity(
  stored: StoredFields | null,
  counter: 'practiceAnsweredCount' | 'duelAnsweredCount',
  at: unknown,
): StoredFields {
  return stored === null
    ? {
        practiceAnsweredCount: 0,
        duelAnsweredCount: 0,
        [counter]: 1,
        firstActivityAt: at,
        updatedAt: at,
      }
    : { [counter]: requireValue(stored[counter], isCount) + 1, updatedAt: at };
}
