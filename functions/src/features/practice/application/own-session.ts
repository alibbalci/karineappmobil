import { toPracticeSession } from '../../../core/contract/practice-session-record.js';
import { requireThat } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { PracticeSession } from '../domain/practice-session.js';
import { answerIdOf, assembleSession } from '../domain/practice-session.js';
import type { PracticeScope } from './practice-request.js';

export const sessionPath = (sessionId: string): string => `practice_sessions/${sessionId}`;

/** Loads a session of the caller with its pinned questions and answers. */
export async function readOwnSession(
  { reader, uid, user }: PracticeScope<unknown>,
  sessionId: string,
): Promise<PracticeSession> {
  const fields = await reader.document(sessionPath(sessionId));
  if (fields === null) {
    throw new AppError('RESOURCE_NOT_FOUND');
  }
  if (fields['userId'] !== uid) {
    throw new AppError('ACCESS_DENIED');
  }
  const record = toPracticeSession(sessionId, fields);
  const isCurrent = user['activePracticeSessionId'] === sessionId;
  requireThat((record.status === 'ACTIVE') === isCurrent);

  const versionIds = record.questionRefs.map(({ versionId }) => versionId);
  const answerIds = record.questionRefs.map((_, index) => answerIdOf(sessionId, index));
  const [versions, solutions, answers] = await Promise.all([
    reader.byIds('question_versions', versionIds),
    reader.byIds('question_solutions', versionIds),
    reader.byIds('practice_answers', answerIds),
  ]);
  return assembleSession(record, versions, solutions, answers);
}
