import type { StoredRecord } from '../../../core/contract/stored-record.js';
import {
  activeInDisplayOrder,
  isInteger,
  isText,
  requireValue,
} from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { CatalogCourseData, PracticeCatalogData } from '../domain/practice-data.js';
import type { PoolQuestion } from '../domain/question-pool.js';
import { currentVersionIds, eligiblePool } from '../domain/question-pool.js';
import type { PracticeContext, PracticeRequest } from './practice-request.js';
import { runRead } from './practice-request.js';
import type { PracticeReader } from './practice-store.js';

type ReportEvent = PracticeContext['reportEvent'];

export interface CoursePool {
  readonly topics: readonly StoredRecord[];
  readonly questions: readonly PoolQuestion[];
}

/** Loads what the course offers now; broken candidates are only reported. */
export async function readCoursePool(
  reader: PracticeReader,
  courseId: string,
  reportEvent: ReportEvent,
): Promise<CoursePool> {
  const [topics, published] = await Promise.all([
    reader.activeTopics(courseId),
    reader.publishedQuestions(courseId),
  ]);
  const versionIds = currentVersionIds(published);
  const [versions, solutions] = await Promise.all([
    reader.byIds('question_versions', versionIds),
    reader.byIds('question_solutions', versionIds),
  ]);
  const pool = eligiblePool(courseId, topics, published, versions, solutions);
  if (pool.invalidCount > 0) {
    reportEvent('PRACTICE_CANDIDATE_INVALID');
  }
  const own = topics.filter(({ fields }) => fields['courseId'] === courseId);
  return { topics: activeInDisplayOrder(own), questions: pool.questions };
}

/** An inactive course looks like a missing one. */
export async function isActiveCourse(reader: PracticeReader, courseId: string): Promise<boolean> {
  return (await reader.document(`courses/${courseId}`))?.['isActive'] === true;
}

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
        eligibleQuestionCount: (await readCoursePool(reader, course.id, reportEvent)).questions
          .length,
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
  const { topics, questions } = await readCoursePool(reader, courseId, reportEvent);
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
