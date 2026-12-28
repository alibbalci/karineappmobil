import type { OptionKey } from '../../../core/contract/question-content.js';
import { judge } from '../../../core/contract/question-content.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { DuelBoard } from './duel-board.js';
import {
  cancel,
  COMPLETION_MS,
  contentAt,
  deadlineOf,
  isOverdue,
  lockSeat,
  recipientOf,
  seatOf,
  withSeat,
} from './duel-board.js';
import type { DuelRecord } from './duel-record.js';

const QUESTION_MS = 30_000;

/*
 * What a player may do. Every move expects a settled board, so a duel that is
 * still open here has time left (PDD-11 7.4, 8.3, 8.4).
 */

/** Why a duel that is over refuses another move. */
function refusalOf({ cancellationReason }: DuelRecord): AppError {
  switch (cancellationReason) {
    case 'INVITE_EXPIRED':
      return new AppError('INVITATION_EXPIRED');
    case 'CONTENT_WITHDRAWN':
      return new AppError('CONTENT_WITHDRAWN');
    default:
      return new AppError('INVALID_STATE');
  }
}

/** A ranked duel can never be accepted, rejected or withdrawn. */
export function requireInvitation(duel: DuelRecord): void {
  if (duel.type !== 'FRIENDLY') {
    throw new AppError('INVALID_STATE');
  }
}

function requirePending(duel: DuelRecord): void {
  if (duel.status !== 'PENDING_ACCEPTANCE') {
    throw refusalOf(duel);
  }
}

/** The opponent's running question keeps its clock. */
export function accept(board: DuelBoard, now: Date): DuelBoard {
  requirePending(board.duel);
  return {
    ...board,
    duel: {
      ...board.duel,
      status: 'ACTIVE',
      acceptedAt: now,
      completionDeadlineAt: new Date(now.getTime() + COMPLETION_MS),
    },
  };
}

export function reject(board: DuelBoard, now: Date): DuelBoard {
  requirePending(board.duel);
  return cancel(board, 'INVITE_REJECTED', now);
}

export function withdraw(board: DuelBoard, now: Date): DuelBoard {
  requirePending(board.duel);
  return cancel(board, 'INVITE_WITHDRAWN', now);
}

/** Before the acceptance only the sender may play, and not in maintenance. */
export function requirePlayable(duel: DuelRecord, uid: string, isMaintenance: boolean): void {
  if (duel.status === 'ACTIVE') {
    return;
  }
  requirePending(duel);
  if (recipientOf(duel) === uid) {
    throw new AppError('INVALID_STATE');
  }
  if (isMaintenance) {
    throw new AppError('MAINTENANCE');
  }
}

/** Starts the 30 seconds once; asking again never moves them. */
export function openQuestion(
  board: DuelBoard,
  uid: string,
  expectedQuestionIndex: number,
  now: Date,
): DuelBoard {
  const seat = seatOf(board, uid);
  const { participant } = seat;
  // A ranked verdict can still be on its way after the deadline.
  if (isOverdue(board.duel, now)) {
    throw new AppError('INVALID_STATE');
  }
  if (participant.status === 'COMPLETED' || participant.currentIndex !== expectedQuestionIndex) {
    throw new AppError('INVALID_STATE');
  }
  contentAt(board, expectedQuestionIndex);
  if (participant.questionStartedAt !== null) {
    return board;
  }
  const deadline = Math.min(now.getTime() + QUESTION_MS, deadlineOf(board.duel).getTime());
  return withSeat(board, uid, {
    ...seat,
    participant: {
      ...participant,
      status: 'IN_PROGRESS',
      startedAt: participant.startedAt ?? now,
      questionStartedAt: now,
      questionDeadlineAt: new Date(deadline),
    },
  });
}

export interface AnswerRequest {
  readonly questionIndex: number;
  readonly questionId: string;
  readonly versionId: string;
  readonly selectedOptionKey: OptionKey;
}

/** The first accepted choice stays; repeating it changes nothing. */
export function lockAnswer(
  board: DuelBoard,
  uid: string,
  request: AnswerRequest,
  isMaintenance: boolean,
  now: Date,
): DuelBoard {
  const { questionIndex, selectedOptionKey } = request;
  const seat = seatOf(board, uid);
  const ref = board.duel.questionRefs[questionIndex];
  if (ref?.questionId !== request.questionId || ref.versionId !== request.versionId) {
    throw new AppError('INVALID_STATE');
  }
  if (board.duel.cancellationReason === 'CONTENT_WITHDRAWN') {
    throw new AppError('CONTENT_WITHDRAWN');
  }
  const stored = seat.answers[questionIndex];
  if (stored?.selectedOptionKey === null) {
    throw new AppError('QUESTION_TIME_EXPIRED');
  }
  if (stored !== undefined) {
    if (stored.selectedOptionKey !== selectedOptionKey) {
      throw new AppError('ANSWER_ALREADY_LOCKED');
    }
    return board;
  }
  requirePlayable(board.duel, uid, isMaintenance);
  const { currentIndex, questionStartedAt, questionDeadlineAt } = seat.participant;
  if (currentIndex !== questionIndex || questionStartedAt === null || questionDeadlineAt === null) {
    throw new AppError('INVALID_STATE');
  }
  const { correctOptionKey } = contentAt(board, questionIndex);
  return withSeat(
    board,
    uid,
    lockSeat(seat, {
      questionIndex,
      selectedOptionKey,
      result: judge(selectedOptionKey, correctOptionKey),
      questionStartedAt,
      questionDeadlineAt,
      lockedAt: now,
    }),
  );
}
