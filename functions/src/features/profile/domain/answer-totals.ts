import type { StoredFields } from '../../../core/contract/stored-record.js';
import { isCount, requireValue } from '../../../core/contract/stored-record.js';

export interface AnswerTotals {
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly blankCount: number;
  readonly totalCount: number;
  readonly accuracyPercent: number | null;
}

/** Rounded down; without any result there is no rate, not a zero. */
export const percentOf = (part: number, total: number): number | null =>
  total === 0 ? null : Math.floor((100 * part) / total);

export function answerTotals(counters: StoredFields): AnswerTotals {
  const correctCount = requireValue(counters['correctCount'], isCount);
  const wrongCount = requireValue(counters['wrongCount'], isCount);
  const blankCount = requireValue(counters['blankCount'], isCount);
  const totalCount = correctCount + wrongCount + blankCount;
  return {
    correctCount,
    wrongCount,
    blankCount,
    totalCount,
    accuracyPercent: percentOf(correctCount, totalCount),
  };
}
