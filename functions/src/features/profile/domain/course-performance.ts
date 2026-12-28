import type { RecordsById, StoredRecord } from '../../../core/contract/stored-record.js';
import {
  compareUtf8,
  isInteger,
  isText,
  requireThat,
  requireValue,
} from '../../../core/contract/stored-record.js';
import type { AnswerTotals } from './answer-totals.js';
import { answerTotals } from './answer-totals.js';

export interface CoursePerformanceData extends AnswerTotals {
  readonly courseId: string;
  readonly name: string;
  readonly isActive: boolean;
}

const NO_ANSWERS = { correctCount: 0, wrongCount: 0, blankCount: 0 };

/**
 * Active courses, also untouched ones, then archived courses with a history;
 * each part by display order and ID (PDD-11 4.3).
 */
export function coursePerformance(
  courses: RecordsById,
  statistics: readonly StoredRecord[],
): readonly CoursePerformanceData[] {
  const counters = new Map(statistics.map(({ id, fields }) => [id, fields]));
  // Every practised course keeps its document, so that its name survives.
  requireThat(statistics.every(({ id }) => courses.has(id)));
  return [...courses]
    .map(([courseId, fields]) => ({
      order: requireValue(fields['displayOrder'], isInteger),
      data: {
        courseId,
        name: requireValue(fields['name'], isText),
        isActive: fields['isActive'] === true,
        ...answerTotals(counters.get(courseId) ?? NO_ANSWERS),
      },
    }))
    .filter(({ data }) => data.isActive || data.totalCount > 0)
    .sort(
      (left, right) =>
        Number(right.data.isActive) - Number(left.data.isActive) ||
        left.order - right.order ||
        compareUtf8(left.data.courseId, right.data.courseId),
    )
    .map(({ data }) => data);
}
