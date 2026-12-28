import type { CourseData } from './home-overview.js';
import type { RecordsById, StoredRecord } from './stored-record.js';
import {
  compareUtf8,
  inconsistent,
  isCount,
  isInstant,
  isInteger,
  isText,
  requireThat,
  requireValue,
} from './stored-record.js';

/** Active courses by display order, then ID. */
export function sortCourses(courses: readonly StoredRecord[]): readonly StoredRecord[] {
  return courses
    .filter(({ fields }) => fields['isActive'] === true)
    .map((course) => ({
      course,
      order: requireValue(course.fields['displayOrder'], isInteger),
    }))
    .sort((left, right) => left.order - right.order || compareUtf8(left.course.id, right.course.id))
    .map(({ course }) => course);
}

export interface PublishedQuestion {
  readonly questionId: string;
  readonly versionId: string;
}

/** Published questions of the course that belong to one of its active topics. */
export function questionsInActiveTopics(
  courseId: string,
  topics: readonly StoredRecord[],
  questions: readonly StoredRecord[],
): readonly PublishedQuestion[] {
  const activeTopicIds = new Set(
    topics
      .filter(({ fields }) => fields['courseId'] === courseId && fields['isActive'] === true)
      .map(({ id }) => id),
  );
  return questions
    .filter(
      ({ fields }) =>
        fields['courseId'] === courseId &&
        fields['status'] === 'PUBLISHED' &&
        activeTopicIds.has(requireValue(fields['topicId'], isText)),
    )
    .map(({ id, fields }) => ({
      questionId: id,
      versionId: requireValue(fields['currentVersionId'], isText),
    }));
}

/**
 * Question IDs whose current version is usable. A withdrawn version leaves
 * the pool; a missing version or solution is a broken publication.
 */
export function eligibleQuestionIds(
  questions: readonly PublishedQuestion[],
  versions: RecordsById,
  solutions: RecordsById,
): readonly string[] {
  return questions
    .filter(({ questionId, versionId }) => {
      const version = versions.get(versionId);
      if (
        version?.['questionId'] !== questionId ||
        solutions.get(versionId)?.['questionId'] !== questionId
      ) {
        throw inconsistent();
      }
      const withdrawnAt = version['withdrawnAt'];
      requireThat(withdrawnAt === null || isInstant(withdrawnAt));
      return withdrawnAt === null;
    })
    .map(({ questionId }) => questionId);
}

/** PDD-04 15: only non-blank individual answers to eligible questions count. */
export function courseProgress(
  course: StoredRecord,
  eligibleIds: readonly string[],
  progress: RecordsById,
): CourseData {
  const eligible = new Set(eligibleIds);
  let answered = 0;
  for (const questionId of eligible) {
    const record = progress.get(questionId);
    if (record !== undefined && requireValue(record['practiceAnsweredCount'], isCount) > 0) {
      answered += 1;
    }
  }
  return {
    courseId: course.id,
    name: requireValue(course.fields['name'], isText),
    displayOrder: requireValue(course.fields['displayOrder'], isInteger),
    eligibleQuestionCount: eligible.size,
    distinctAnsweredCount: answered,
    progressPercent: eligible.size === 0 ? 0 : Math.floor((100 * answered) / eligible.size),
  };
}
