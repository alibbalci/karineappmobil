import type {
  PracticeSessionRecord,
  QuestionRef,
} from '../../../core/contract/practice-session-record.js';
import type {
  AnswerResult,
  OptionKey,
  QuestionContent,
} from '../../../core/contract/question-content.js';
import {
  isWithdrawn,
  judge,
  readQuestionContent,
} from '../../../core/contract/question-content.js';
import type { Instant, RecordsById, StoredFields } from '../../../core/contract/stored-record.js';
import { inconsistent, requireThat } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import { key } from '../../../core/keys/key.js';
import type { PracticeAnswer } from './practice-answer.js';
import { toPracticeAnswer } from './practice-answer.js';

export const answerIdOf = (sessionId: string, index: number): string =>
  key('practice-answer', sessionId, index);

/** One pinned question with everything stored about it. */
export interface PracticePosition {
  readonly ref: QuestionRef;
  readonly isExcluded: boolean;
  readonly answer: PracticeAnswer | null;
  readonly version: StoredFields | undefined;
  readonly solution: StoredFields | undefined;
}

export interface PracticeSession {
  readonly record: PracticeSessionRecord;
  readonly positions: readonly PracticePosition[];
}

/** Builds the session and refuses stored parts that contradict each other. */
export function assembleSession(
  record: PracticeSessionRecord,
  versions: RecordsById,
  solutions: RecordsById,
  answers: RecordsById,
): PracticeSession {
  const positions = record.questionRefs.map((ref, index): PracticePosition => {
    const stored = answers.get(answerIdOf(record.sessionId, index));
    return {
      ref,
      isExcluded: record.excludedIndexes.includes(index),
      answer: stored === undefined ? null : toPracticeAnswer(record, index, stored),
      version: versions.get(ref.versionId),
      solution: solutions.get(ref.versionId),
    };
  });
  const session = { record, positions };
  requireThat(
    positions.every(
      ({ isExcluded, answer }) => answer === null || answer.isExcluded === isExcluded,
    ),
  );
  for (const [result, count] of [
    ['CORRECT', record.correctCount],
    ['WRONG', record.wrongCount],
    ['BLANK', record.blankCount],
  ] as const) {
    requireThat(countResults(positions, result) === count);
  }
  if (record.status === 'ACTIVE') {
    assertPlayable(session);
  }
  return session;
}

/** An active session must be complete, in order and free of withdrawals. */
function assertPlayable({ record, positions }: PracticeSession): void {
  const isGone = (position: PracticePosition) =>
    position.version !== undefined && isWithdrawn(position.version);
  // The reconciliation of PDD-11 12.7 is not built yet, so this fails closed.
  if (positions.some((position) => !position.isExcluded && isGone(position))) {
    throw new AppError('CONTENT_WITHDRAWN');
  }
  positions.forEach((position, index) => {
    if (position.isExcluded) {
      requireThat(isGone(position));
      return;
    }
    contentOf(record, position);
    requireThat(index >= record.currentIndex || position.answer !== null);
    requireThat(index <= record.currentIndex || position.answer === null);
  });
}

const countResults = (positions: readonly PracticePosition[], result: AnswerResult): number =>
  positions.filter(({ answer }) => answer?.isExcluded === false && answer.result === result).length;

export function positionAt(session: PracticeSession, index: number): PracticePosition {
  const position = session.positions[index];
  if (position === undefined) {
    throw inconsistent();
  }
  return position;
}

/** The pinned content; a withdrawn version never leaves the server. */
export function contentOf(
  record: PracticeSessionRecord,
  { ref, isExcluded, version, solution, answer }: PracticePosition,
): QuestionContent {
  requireThat(version !== undefined);
  if (isExcluded || isWithdrawn(version)) {
    throw new AppError('CONTENT_WITHDRAWN');
  }
  const content = readQuestionContent(ref.questionId, version, solution);
  if (content === null) {
    throw inconsistent();
  }
  requireThat(
    version['courseId'] === record.courseId &&
      (record.topicId === null || version['topicId'] === record.topicId),
  );
  requireThat(
    answer === null || answer.result === judge(answer.selectedOptionKey, content.correctOptionKey),
  );
  return content;
}

export type AnswerDecision =
  /** The same answer was already accepted; nothing may change again. */
  | { readonly kind: 'REPEATED' }
  | { readonly kind: 'ACCEPTED'; readonly answer: PracticeAnswer; readonly next: PracticeSession };

/** Decides a lock request (PDD-11 6.5). The first accepted answer stays. */
export function lockAnswer(
  session: PracticeSession,
  request: {
    readonly questionIndex: number;
    readonly questionId: string;
    readonly versionId: string;
    readonly selectedOptionKey: OptionKey | null;
  },
  at: Instant,
): AnswerDecision {
  const { record } = session;
  const { questionIndex, selectedOptionKey } = request;
  const position = session.positions[questionIndex];
  if (
    position?.ref.questionId !== request.questionId ||
    position.ref.versionId !== request.versionId
  ) {
    throw new AppError('INVALID_STATE');
  }
  const content = contentOf(record, position);
  if (position.answer !== null) {
    if (position.answer.selectedOptionKey !== selectedOptionKey) {
      throw new AppError('ANSWER_ALREADY_LOCKED');
    }
    return { kind: 'REPEATED' };
  }
  if (record.status !== 'ACTIVE' || record.currentIndex !== questionIndex) {
    throw new AppError('INVALID_STATE');
  }
  const result = judge(selectedOptionKey, content.correctOptionKey);
  const answer: PracticeAnswer = { selectedOptionKey, result, lockedAt: at, isExcluded: false };
  const positions = session.positions.map((other, index) =>
    index === questionIndex ? { ...other, answer } : other,
  );
  return {
    kind: 'ACCEPTED',
    answer,
    next: {
      record: {
        ...record,
        correctCount: record.correctCount + (result === 'CORRECT' ? 1 : 0),
        wrongCount: record.wrongCount + (result === 'WRONG' ? 1 : 0),
        blankCount: record.blankCount + (result === 'BLANK' ? 1 : 0),
        answeredCount: record.answeredCount + 1,
      },
      positions,
    },
  };
}

/** Moves past the locked current question, or completes the session. */
export function advance(
  session: PracticeSession,
  fromQuestionIndex: number,
  at: Instant,
): PracticeSession {
  const { record, positions } = session;
  if (
    record.status !== 'ACTIVE' ||
    record.currentIndex !== fromQuestionIndex ||
    positionAt(session, fromQuestionIndex).answer === null
  ) {
    throw new AppError('INVALID_STATE');
  }
  const nextIndex = positions.findIndex(
    ({ isExcluded }, index) => index > fromQuestionIndex && !isExcluded,
  );
  if (nextIndex >= 0) {
    return { record: { ...record, currentIndex: nextIndex }, positions };
  }
  requireThat(record.answeredCount === record.evaluatedCount);
  return { record: { ...record, status: 'COMPLETED', finishedAt: at }, positions };
}

/** Ends an unfinished session; unanswered questions do not become blank. */
export function abandon({ record, positions }: PracticeSession, at: Instant): PracticeSession {
  if (record.status !== 'ACTIVE' || record.answeredCount === record.evaluatedCount) {
    throw new AppError('INVALID_STATE');
  }
  return { record: { ...record, status: 'ABANDONED', finishedAt: at }, positions };
}
