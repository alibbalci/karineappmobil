import type { ActivePracticeData } from './home-overview.js';
import type { RecordsById, StoredFields } from './stored-record.js';
import {
  isCount,
  isFields,
  isInstant,
  isList,
  isText,
  requireThat,
  requireValue,
} from './stored-record.js';

const MAX_QUESTIONS = 10;

export interface QuestionRef {
  readonly questionId: string;
  readonly versionId: string;
}

export interface OwnedPractice {
  readonly summary: ActivePracticeData;
  readonly questionRefs: readonly QuestionRef[];
  readonly excludedIndexes: ReadonlySet<number>;
}

/**
 * The session that `users.activePracticeSessionId` points to (PDD-04 5.1).
 * Home repairs nothing: a pointer that does not match is an error.
 */
export function ownedActivePractice(
  uid: string,
  sessionId: string,
  session: StoredFields | null,
): OwnedPractice {
  requireThat(session !== null);
  requireThat(session['userId'] === uid && session['status'] === 'ACTIVE');
  requireThat(session['finishedAt'] === null && session['cancellationReason'] === null);

  const questionRefs = requireValue(session['questionRefs'], isList).map(toQuestionRef);
  const versionIds = requireValue(session['questionVersionIds'], isList);
  const actualCount = requireValue(session['actualCount'], isCount);
  const requestedCount = session['requestedCount'];
  requireThat(actualCount >= 1 && actualCount <= MAX_QUESTIONS);
  requireThat(requestedCount === 5 || requestedCount === MAX_QUESTIONS);
  requireThat(actualCount <= requestedCount && actualCount === questionRefs.length);
  requireThat(new Set(questionRefs.map(({ questionId }) => questionId)).size === actualCount);
  requireThat(
    versionIds.length === actualCount &&
      questionRefs.every(({ versionId }, index) => versionIds[index] === versionId),
  );

  const excluded = requireValue(session['excludedQuestionIndexes'], isList).map((index) =>
    requireValue(index, isCount),
  );
  requireThat(
    excluded.every(
      (index, position) =>
        index < actualCount && (position === 0 || index > (excluded[position - 1] ?? index)),
    ),
  );
  const excludedIndexes = new Set(excluded);
  const evaluatedCount = actualCount - excluded.length;
  const answeredCount = ['correctCount', 'wrongCount', 'blankCount'].reduce(
    (total, name) => total + requireValue(session[name], isCount),
    0,
  );
  const currentIndex = requireValue(session['currentIndex'], isCount);
  requireThat(evaluatedCount > 0 && answeredCount <= evaluatedCount);
  // A withdrawal moves the session to the next valid position.
  requireThat(currentIndex < actualCount && !excludedIndexes.has(currentIndex));

  const topicId = session['topicId'];
  return {
    summary: {
      sessionId,
      courseId: requireValue(session['courseId'], isText),
      topicId: topicId === null ? null : requireValue(topicId, isText),
      actualCount,
      excludedCount: excluded.length,
      evaluatedCount,
      answeredCount,
      currentIndex,
    },
    questionRefs,
    excludedIndexes,
  };
}

/** Every withdrawn pinned version must already be excluded, and only those. */
export function assertWithdrawalsReconciled(practice: OwnedPractice, versions: RecordsById): void {
  practice.questionRefs.forEach(({ questionId, versionId }, index) => {
    const version = versions.get(versionId);
    requireThat(version?.['questionId'] === questionId);
    const withdrawnAt = version['withdrawnAt'];
    requireThat(withdrawnAt === null || isInstant(withdrawnAt));
    requireThat((withdrawnAt !== null) === practice.excludedIndexes.has(index));
  });
}

function toQuestionRef(value: unknown): QuestionRef {
  const ref = requireValue(value, isFields);
  return {
    questionId: requireValue(ref['questionId'], isText),
    versionId: requireValue(ref['versionId'], isText),
  };
}
