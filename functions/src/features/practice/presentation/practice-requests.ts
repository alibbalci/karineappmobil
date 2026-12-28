import { isUuidV4 } from '../../../core/contract/callable-contract.js';
import { isCourseId, isHashId, orNull, parserOf } from '../../../core/contract/payload-parser.js';
import { isOptionKey } from '../../../core/contract/question-content.js';
import { isCount } from '../../../core/contract/stored-record.js';
import type { AbandonInput, AdvanceInput } from '../application/move-practice-session.js';
import type { SessionInput } from '../application/read-practice.js';
import type { StartInput } from '../application/start-practice-session.js';
import type { SubmitInput } from '../application/submit-practice-answer.js';

const isRequestedCount = (value: unknown): value is 5 | 10 => value === 5 || value === 10;

export const parseGetPracticeCatalog = parserOf<{ readonly courseId: string | null }>('read', {
  courseId: orNull(isCourseId),
});
export const parseStartPracticeSession = parserOf<StartInput>('mutation', {
  courseId: isCourseId,
  topicId: orNull(isHashId),
  requestedCount: isRequestedCount,
});
export const parseGetPracticeSession = parserOf<SessionInput>('read', { sessionId: isUuidV4 });
export const parseSubmitPracticeAnswer = parserOf<SubmitInput>('mutation', {
  sessionId: isUuidV4,
  questionIndex: isCount,
  questionId: isHashId,
  versionId: isHashId,
  selectedOptionKey: orNull(isOptionKey),
});
export const parseAdvancePracticeQuestion = parserOf<AdvanceInput>('mutation', {
  sessionId: isUuidV4,
  fromQuestionIndex: isCount,
});
export const parseAbandonPracticeSession = parserOf<AbandonInput>('mutation', {
  sessionId: isUuidV4,
});
export const parseGetPracticeHistory = parserOf<{ readonly cursor: string | null }>('read', {
  cursor: orNull(isUuidV4),
});
export const parseGetPracticeReview = parserOf<SessionInput>('read', { sessionId: isUuidV4 });
