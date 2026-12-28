import type { OperationKind } from '../../../core/contract/callable-contract.js';
import { hasExactKeys, isUuidV4, parseEnvelope } from '../../../core/contract/callable-contract.js';
import { isCount } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { AbandonInput, AdvanceInput } from '../application/move-practice-session.js';
import type { PracticeRequest } from '../application/practice-request.js';
import type { SessionInput } from '../application/read-practice.js';
import type { StartInput } from '../application/start-practice-session.js';
import type { SubmitInput } from '../application/submit-practice-answer.js';
import { isOptionKey } from '../domain/question-content.js';

/** The ID formats of PDD-04 14.3; anything else never reaches a path. */
const COURSE_ID = /^[a-z0-9-]{1,100}$/;
const HASH_ID = /^[0-9a-f]{64}$/;

const isCourseId = (value: unknown): value is string =>
  typeof value === 'string' && COURSE_ID.test(value);
const isHashId = (value: unknown): value is string =>
  typeof value === 'string' && HASH_ID.test(value);
const isRequestedCount = (value: unknown): value is 5 | 10 => value === 5 || value === 10;
const orNull =
  <T>(check: (value: unknown) => value is T) =>
  (value: unknown): value is T | null =>
    value === null || check(value);

type Checks<TInput> = {
  readonly [Name in keyof TInput]: (value: unknown) => value is TInput[Name];
};

/** Accepts exactly the named fields, each with a valid value. */
function parserOf<TInput>(kind: OperationKind, checks: Checks<TInput>) {
  const entries = Object.entries<(value: unknown) => boolean>(checks);
  const names = entries.map(([name]) => name);
  return (data: unknown): PracticeRequest<TInput> => {
    const { client, operationId, payload } = parseEnvelope(data, kind);
    if (!hasExactKeys(payload, names) || !entries.every(([name, check]) => check(payload[name]))) {
      throw new AppError('INVALID_INPUT');
    }
    return { client, operationId, input: { ...payload } as TInput };
  };
}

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
