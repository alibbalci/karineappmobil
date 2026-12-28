import type { PoolQuestion } from './question-pool.js';
import { currentVersionIds, eligiblePool } from './question-pool.js';
import type { RecordsById, StoredFields, StoredRecord } from './stored-record.js';
import { activeInDisplayOrder } from './stored-record.js';

/** The catalogue reads that practice and duels share, inside one transaction. */
export interface CatalogReader {
  /** One document by its full path. */
  document(path: string): Promise<StoredFields | null>;
  byIds(collection: string, ids: readonly string[]): Promise<RecordsById>;
  activeTopics(courseId: string): Promise<readonly StoredRecord[]>;
  publishedQuestions(courseId: string): Promise<readonly StoredRecord[]>;
}

export interface CoursePool {
  readonly topics: readonly StoredRecord[];
  readonly questions: readonly PoolQuestion[];
}

/** Loads what the course offers now; broken candidates are only reported. */
export async function readCoursePool(
  reader: CatalogReader,
  courseId: string,
  reportInvalid: () => void,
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
    reportInvalid();
  }
  const own = topics.filter(({ fields }) => fields['courseId'] === courseId);
  return { topics: activeInDisplayOrder(own), questions: pool.questions };
}

/** An inactive course looks like a missing one. */
export async function isActiveCourse(reader: CatalogReader, courseId: string): Promise<boolean> {
  return (await reader.document(`courses/${courseId}`))?.['isActive'] === true;
}
