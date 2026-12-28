import type { RecordsById, StoredRecord } from '../../../core/contract/stored-record.js';
import { isInstant, isText } from '../../../core/contract/stored-record.js';
import { readQuestionContent } from './question-content.js';

export interface PoolQuestion {
  readonly questionId: string;
  readonly versionId: string;
  readonly topicId: string;
}

export interface QuestionPool {
  readonly questions: readonly PoolQuestion[];
  /** Published candidates that were left out because their data is broken. */
  readonly invalidCount: number;
}

/** The version IDs that `eligiblePool` needs. */
export function currentVersionIds(published: readonly StoredRecord[]): readonly string[] {
  return published.map(({ fields }) => fields['currentVersionId']).filter(isText);
}

/**
 * The questions a new session may use (PDD-11 6.3): published, in an active
 * topic of the course, with a complete current version that is not withdrawn.
 */
export function eligiblePool(
  courseId: string,
  topics: readonly StoredRecord[],
  published: readonly StoredRecord[],
  versions: RecordsById,
  solutions: RecordsById,
): QuestionPool {
  const activeTopicIds = new Set(
    topics
      .filter(({ fields }) => fields['courseId'] === courseId && fields['isActive'] === true)
      .map(({ id }) => id),
  );
  const questions: PoolQuestion[] = [];
  let invalidCount = 0;
  for (const { id: questionId, fields } of published) {
    const { topicId, currentVersionId: versionId } = fields;
    if (fields['courseId'] !== courseId || fields['status'] !== 'PUBLISHED') {
      continue;
    }
    if (!isText(topicId) || !isText(versionId)) {
      invalidCount += 1;
      continue;
    }
    if (!activeTopicIds.has(topicId)) {
      continue;
    }
    const version = versions.get(versionId);
    if (version !== undefined && isInstant(version['withdrawnAt'])) {
      continue;
    }
    const isComplete =
      version?.['withdrawnAt'] === null &&
      version['courseId'] === courseId &&
      version['topicId'] === topicId &&
      readQuestionContent(questionId, version, solutions.get(versionId)) !== null;
    if (isComplete) {
      questions.push({ questionId, versionId, topicId });
    } else {
      invalidCount += 1;
    }
  }
  return { questions, invalidCount };
}
