import type { Instant, StoredFields } from './stored-record.js';
import {
  inconsistent,
  isCount,
  isFields,
  isInstant,
  isList,
  isText,
  requireThat,
  requireValue,
} from './stored-record.js';

export type PracticeStatus = 'ACTIVE' | 'COMPLETED' | 'ABANDONED' | 'CANCELLED';
export type CancellationReason = 'CONTENT_WITHDRAWN' | 'ACCOUNT_SUSPENDED';

export interface QuestionRef {
  readonly questionId: string;
  readonly versionId: string;
}

export interface PracticeCounts {
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly blankCount: number;
}

/** One `practice_sessions` document whose fields agree with each other. */
export interface PracticeSessionRecord extends PracticeCounts {
  readonly sessionId: string;
  readonly userId: string;
  readonly courseId: string;
  readonly topicId: string | null;
  readonly requestedCount: 5 | 10;
  readonly actualCount: number;
  readonly questionRefs: readonly QuestionRef[];
  readonly excludedIndexes: readonly number[];
  readonly evaluatedCount: number;
  readonly answeredCount: number;
  readonly currentIndex: number;
  readonly status: PracticeStatus;
  readonly cancellationReason: CancellationReason | null;
  readonly createdAt: Instant;
  readonly finishedAt: Instant | null;
}

/** Reads PDD-04 5.1; a document that contradicts itself is an error. */
export function toPracticeSession(sessionId: string, fields: StoredFields): PracticeSessionRecord {
  const questionRefs = requireValue(fields['questionRefs'], isList).map(toQuestionRef);
  const versionIds = requireValue(fields['questionVersionIds'], isList);
  const actualCount = requireValue(fields['actualCount'], isCount);
  const requestedCount = requireValue(fields['requestedCount'], isRequestedCount);
  requireThat(actualCount >= 1 && actualCount <= requestedCount);
  requireThat(actualCount === questionRefs.length && actualCount === versionIds.length);
  requireThat(new Set(questionRefs.map(({ questionId }) => questionId)).size === actualCount);
  requireThat(questionRefs.every(({ versionId }, index) => versionIds[index] === versionId));

  const excludedIndexes = requireValue(fields['excludedQuestionIndexes'], isList).map((index) =>
    requireValue(index, isCount),
  );
  requireThat(
    excludedIndexes.every(
      (index, position) =>
        index < actualCount && (position === 0 || index > (excludedIndexes[position - 1] ?? index)),
    ),
  );
  const evaluatedCount = actualCount - excludedIndexes.length;
  const correctCount = requireValue(fields['correctCount'], isCount);
  const wrongCount = requireValue(fields['wrongCount'], isCount);
  const blankCount = requireValue(fields['blankCount'], isCount);
  const answeredCount = correctCount + wrongCount + blankCount;
  const currentIndex = requireValue(fields['currentIndex'], isCount);
  requireThat(answeredCount <= evaluatedCount && currentIndex < actualCount);

  const status = requireValue(fields['status'], isStatus);
  const reason = fields['cancellationReason'];
  const cancellationReason = reason === null ? null : requireValue(reason, isCancellationReason);
  const finished = fields['finishedAt'];
  const finishedAt = finished === null ? null : requireValue(finished, isInstant);
  requireThat((status === 'ACTIVE') === (finishedAt === null));
  requireThat((status === 'CANCELLED') === (cancellationReason !== null));
  // Only a cancelled session may have lost all of its questions.
  requireThat(status === 'CANCELLED' || evaluatedCount > 0);
  requireThat(status !== 'COMPLETED' || answeredCount === evaluatedCount);
  // A withdrawal moves an active session to the next valid position.
  requireThat(status !== 'ACTIVE' || !excludedIndexes.includes(currentIndex));

  const topicId = fields['topicId'];
  return {
    sessionId,
    userId: requireValue(fields['userId'], isText),
    courseId: requireValue(fields['courseId'], isText),
    topicId: topicId === null ? null : requireValue(topicId, isText),
    requestedCount,
    actualCount,
    questionRefs,
    excludedIndexes,
    evaluatedCount,
    correctCount,
    wrongCount,
    blankCount,
    answeredCount,
    currentIndex,
    status,
    cancellationReason,
    createdAt: requireValue(fields['createdAt'], isInstant),
    finishedAt,
  };
}

/** The session that `users.activePracticeSessionId` names; nothing is repaired. */
export function requireActivePractice(
  uid: string,
  sessionId: string,
  fields: StoredFields | null,
): PracticeSessionRecord {
  if (fields === null) {
    throw inconsistent();
  }
  const session = toPracticeSession(sessionId, fields);
  requireThat(session.userId === uid && session.status === 'ACTIVE');
  return session;
}

function toQuestionRef(value: unknown): QuestionRef {
  const ref = requireValue(value, isFields);
  return {
    questionId: requireValue(ref['questionId'], isText),
    versionId: requireValue(ref['versionId'], isText),
  };
}

const isRequestedCount = (value: unknown): value is 5 | 10 => value === 5 || value === 10;

const isStatus = (value: unknown): value is PracticeStatus =>
  value === 'ACTIVE' || value === 'COMPLETED' || value === 'ABANDONED' || value === 'CANCELLED';

const isCancellationReason = (value: unknown): value is CancellationReason =>
  value === 'CONTENT_WITHDRAWN' || value === 'ACCOUNT_SUSPENDED';
