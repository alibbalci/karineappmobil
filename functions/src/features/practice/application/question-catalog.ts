import { isActiveCourse, readCoursePool } from '../../../core/contract/course-pool.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import {
  activeInDisplayOrder,
  isInteger,
  isText,
  requireValue,
} from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { CatalogCourseData, PracticeCatalogData } from '../domain/practice-data.js';
import type { PracticeContext, PracticeRequest } from './practice-request.js';
import { runRead } from './practice-request.js';
import type { PracticeReader } from './practice-store.js';

type ReportEvent = PracticeContext['reportEvent'];

export function getPracticeCatalog(
  context: PracticeContext,
  parse: () => PracticeRequest<{ readonly courseId: string | null }>,
): Promise<PracticeCatalogData> {
  return runRead(context, parse, ({ reader, input: { courseId } }) =>
    courseId === null
      ? readCourses(reader, context.reportEvent)
      : readTopics(reader, courseId, context.reportEvent),
  );
}

async function readCourses(
  reader: PracticeReader,
  reportEvent: ReportEvent,
): Promise<PracticeCatalogData> {
  const courses = await Promise.all(
    activeInDisplayOrder(await reader.activeCourses()).map(
      async (course): Promise<CatalogCourseData> => ({
        courseId: course.id,
        ...labelOf(course),
        eligibleQuestionCount: (
          await readCoursePool(reader, course.id, () => {
            reportEvent('PRACTICE_CANDIDATE_INVALID');
          })
        ).questions.length,
      }),
    ),
  );
  return { courseId: null, courses, topics: [], allTopicsEligibleQuestionCount: null };
}

async function readTopics(
  reader: PracticeReader,
  courseId: string,
  reportEvent: ReportEvent,
): Promise<PracticeCatalogData> {
  if (!(await isActiveCourse(reader, courseId))) {
    throw new AppError('RESOURCE_NOT_FOUND');
  }
  const { topics, questions } = await readCoursePool(reader, courseId, () => {
    reportEvent('PRACTICE_CANDIDATE_INVALID');
  });
  return {
    courseId,
    courses: [],
    topics: topics.map((topic) => ({
      topicId: topic.id,
      ...labelOf(topic),
      eligibleQuestionCount: questions.filter(({ topicId }) => topicId === topic.id).length,
    })),
    allTopicsEligibleQuestionCount: questions.length,
  };
}

const labelOf = ({ fields }: StoredRecord) => ({
  name: requireValue(fields['name'], isText),
  displayOrder: requireValue(fields['displayOrder'], isInteger),
});
