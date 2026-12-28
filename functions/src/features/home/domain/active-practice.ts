import type { PracticeSessionRecord } from '../../../core/contract/practice-session-record.js';
import type { RecordsById } from '../../../core/contract/stored-record.js';
import { hasInstant, requireThat } from '../../../core/contract/stored-record.js';
import type { ActivePracticeData } from './home-overview.js';

export function toActivePracticeData(session: PracticeSessionRecord): ActivePracticeData {
  return {
    sessionId: session.sessionId,
    courseId: session.courseId,
    topicId: session.topicId,
    actualCount: session.actualCount,
    excludedCount: session.excludedIndexes.length,
    evaluatedCount: session.evaluatedCount,
    answeredCount: session.answeredCount,
    currentIndex: session.currentIndex,
  };
}

/** Every withdrawn pinned version must already be excluded, and only those. */
export function assertWithdrawalsReconciled(
  session: PracticeSessionRecord,
  versions: RecordsById,
): void {
  session.questionRefs.forEach(({ questionId, versionId }, index) => {
    const version = versions.get(versionId);
    requireThat(version?.['questionId'] === questionId);
    requireThat(hasInstant(version['withdrawnAt']) === session.excludedIndexes.includes(index));
  });
}
