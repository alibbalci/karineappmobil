import type { AccountHealth } from '../../../core/auth/account-health.js';
import type { QuestionRef } from '../../../core/contract/practice-session-record.js';
import type { QuestionContent } from '../../../core/contract/question-content.js';
import { isWithdrawn, readQuestionContent } from '../../../core/contract/question-content.js';
import type { RecordsById, StoredFields } from '../../../core/contract/stored-record.js';
import { inconsistent, requireThat } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type {
  DuelAnswer,
  DuelCancellation,
  DuelParticipant,
  DuelRecord,
  DuelResolution,
} from './duel-record.js';
import {
  answerIdOf,
  isTerminal,
  participantIdOf,
  QUESTION_COUNT,
  toDuelAnswer,
  toParticipant,
} from './duel-record.js';

const HOUR_MS = 3_600_000;
export const INVITATION_MS = 24 * HOUR_MS;
export const COMPLETION_MS = 24 * HOUR_MS;

/** One player with every answer that is locked, in question order. */
export interface DuelSeat {
  readonly participant: DuelParticipant;
  readonly answers: readonly DuelAnswer[];
}

export interface PinnedQuestion {
  readonly ref: QuestionRef;
  readonly version: StoredFields | undefined;
  readonly solution: StoredFields | undefined;
}

/** A duel with everything a decision about it needs. */
export interface DuelBoard {
  readonly duel: DuelRecord;
  readonly seats: readonly DuelSeat[];
  readonly questions: readonly PinnedQuestion[];
}

/** Builds the board and refuses stored parts that contradict each other. */
export function assembleBoard(
  duel: DuelRecord,
  participants: RecordsById,
  answers: RecordsById,
  versions: RecordsById,
  solutions: RecordsById,
): DuelBoard {
  return {
    duel,
    seats: duel.participantIds.map((uid) => {
      const fields = participants.get(participantIdOf(duel.duelId, uid));
      if (fields === undefined) {
        throw inconsistent();
      }
      const participant = toParticipant(duel, uid, fields);
      return { participant, answers: lockedAnswers(duel, participant, answers) };
    }),
    questions: duel.questionRefs.map((ref) => ({
      ref,
      version: versions.get(ref.versionId),
      solution: solutions.get(ref.versionId),
    })),
  };
}

function lockedAnswers(
  duel: DuelRecord,
  participant: DuelParticipant,
  stored: RecordsById,
): readonly DuelAnswer[] {
  const answers = duel.questionRefs.flatMap((_, index) => {
    const fields = stored.get(answerIdOf(duel.duelId, participant.userId, index));
    return fields === undefined ? [] : [toDuelAnswer(duel, participant.userId, index, fields)];
  });
  const count = (result: DuelAnswer['result']) =>
    answers.filter((answer) => answer.result === result).length;
  requireThat(answers.every(({ questionIndex }, index) => questionIndex === index));
  requireThat(
    count('CORRECT') === participant.correctCount &&
      count('WRONG') === participant.wrongCount &&
      count('BLANK') === participant.blankCount,
  );
  return answers;
}

export function seatOf(board: DuelBoard, uid: string): DuelSeat {
  const seat = board.seats.find(({ participant }) => participant.userId === uid);
  if (seat === undefined) {
    throw new AppError('ACCESS_DENIED');
  }
  return seat;
}

/** The invited user; only a friendly duel with both players has one. */
export function recipientOf({ participantIds, initiatorId }: DuelRecord): string {
  const recipient = participantIds.find((uid) => uid !== initiatorId);
  if (recipient === undefined || initiatorId === null) {
    throw inconsistent();
  }
  return recipient;
}

export function isContentWithdrawn({ questions }: DuelBoard): boolean {
  return questions.some(({ version }) => {
    requireThat(version !== undefined);
    return isWithdrawn(version);
  });
}

/** The pinned content; a withdrawn version never leaves the server. */
export function contentAt({ duel, questions }: DuelBoard, index: number): QuestionContent {
  const question = questions[index];
  if (question?.version === undefined) {
    throw inconsistent();
  }
  if (isWithdrawn(question.version)) {
    throw new AppError('CONTENT_WITHDRAWN');
  }
  const content = readQuestionContent(question.ref.questionId, question.version, question.solution);
  if (content === null || question.version['courseId'] !== duel.courseId) {
    throw inconsistent();
  }
  return content;
}

/** The last moment of the current phase: the invitation, then the duel. */
export function deadlineOf({ completionDeadlineAt, invitationExpiresAt }: DuelRecord): Date {
  const deadline = completionDeadlineAt ?? invitationExpiresAt;
  requireThat(deadline !== null);
  return deadline;
}

/** The deadline itself is already too late (PDD-11 8.2). */
export const isPast = (deadline: Date, now: Date): boolean => now.getTime() >= deadline.getTime();

export const isOverdue = (duel: DuelRecord, now: Date): boolean =>
  !isTerminal(duel) && isPast(deadlineOf(duel), now);

/** Applies `change` to one seat and keeps the other as it is. */
export function withSeat(board: DuelBoard, uid: string, seat: DuelSeat): DuelBoard {
  return {
    ...board,
    seats: board.seats.map((other) => (other.participant.userId === uid ? seat : other)),
  };
}

/** Stores one answer and moves on; the fifth one completes the player. */
export function lockSeat(seat: DuelSeat, answer: DuelAnswer): DuelSeat {
  const { participant, answers } = seat;
  const isLast = answer.questionIndex === QUESTION_COUNT - 1;
  return {
    participant: {
      ...participant,
      status: isLast ? 'COMPLETED' : 'IN_PROGRESS',
      currentIndex: isLast ? answer.questionIndex : answer.questionIndex + 1,
      questionStartedAt: null,
      questionDeadlineAt: null,
      correctCount: participant.correctCount + (answer.result === 'CORRECT' ? 1 : 0),
      wrongCount: participant.wrongCount + (answer.result === 'WRONG' ? 1 : 0),
      blankCount: participant.blankCount + (answer.result === 'BLANK' ? 1 : 0),
      completedAt: isLast ? answer.lockedAt : null,
    },
    answers: [...answers, answer],
  };
}

/**
 * Everything that time and outside events have already decided: withdrawn
 * content, lost accounts, timed out questions, then the verdict. Running it
 * twice changes nothing, so a request and the worker may both call it. A
 * ranked verdict also needs this week's league, so `awaitsVerdict` says when
 * it is due and `giveVerdict` gives it.
 */
export function settle(
  board: DuelBoard,
  now: Date,
  healthOf: ReadonlyMap<string, AccountHealth>,
): DuelBoard {
  if (isTerminal(board.duel)) {
    return board;
  }
  if (isContentWithdrawn(board)) {
    return cancel(board, 'CONTENT_WITHDRAWN', now);
  }
  const healths = board.duel.participantIds.map((uid) => healthOf.get(uid));
  if (healths.includes('DELETED')) {
    return cancel(board, 'ACCOUNT_DELETED', now);
  }
  if (healths.includes('SUSPENDED')) {
    return cancel(board, 'ACCOUNT_SUSPENDED', now);
  }
  const timed = { ...board, seats: board.seats.map((seat) => closeExpired(seat, now)) };
  const isOver = isOverdue(timed.duel, now);
  if (timed.duel.status === 'PENDING_ACCEPTANCE') {
    return isOver ? cancel(timed, 'INVITE_EXPIRED', now) : timed;
  }
  if (dueVerdict(timed, now) !== null) {
    return timed.duel.type === 'RANKED' ? timed : giveVerdict(timed, now);
  }
  return isOver ? cancel(timed, 'BOTH_INCOMPLETE', now) : timed;
}

interface Verdict {
  readonly resolutionType: DuelResolution;
  readonly winnerId: string | null;
}

/** Both finished, or one did before the shared deadline. */
function dueVerdict({ duel, seats }: DuelBoard, now: Date): Verdict | null {
  const finished = seats.filter(({ participant }) => participant.status === 'COMPLETED');
  if (finished.length === 2) {
    return { resolutionType: 'NORMAL', winnerId: leaderOf(seats) };
  }
  const [only] = finished;
  return only !== undefined && isOverdue(duel, now)
    ? { resolutionType: 'FORFEIT', winnerId: only.participant.userId }
    : null;
}

/** A settled ranked duel whose result only waits for the league. */
export const awaitsVerdict = (board: DuelBoard, now: Date): boolean =>
  board.duel.type === 'RANKED' && board.duel.status === 'ACTIVE' && dueVerdict(board, now) !== null;

export function giveVerdict(board: DuelBoard, now: Date): DuelBoard {
  const verdict = dueVerdict(board, now);
  requireThat(verdict !== null);
  return close(board, { status: 'RESOLVED', ...verdict, resolvedAt: now });
}

/** An opened question that ran out becomes blank at its own deadline. */
function closeExpired(seat: DuelSeat, now: Date): DuelSeat {
  const { currentIndex, questionStartedAt, questionDeadlineAt } = seat.participant;
  if (
    questionStartedAt === null ||
    questionDeadlineAt === null ||
    !isPast(questionDeadlineAt, now)
  ) {
    return seat;
  }
  return lockSeat(seat, {
    questionIndex: currentIndex,
    selectedOptionKey: null,
    result: 'BLANK',
    questionStartedAt,
    questionDeadlineAt,
    lockedAt: questionDeadlineAt,
  });
}

/** Only correct answers count; time and wrong answers never break a tie. */
function leaderOf(seats: readonly DuelSeat[]): string | null {
  const best = Math.max(...seats.map(({ participant }) => participant.correctCount));
  const leaders = seats.filter(({ participant }) => participant.correctCount === best);
  return leaders.length === 1 ? (leaders[0]?.participant.userId ?? null) : null;
}

export function cancel(
  board: DuelBoard,
  cancellationReason: DuelCancellation,
  now: Date,
): DuelBoard {
  return close(board, { status: 'CANCELLED', cancellationReason, resolvedAt: now });
}

/** A closed duel has no running question any more. */
function close(board: DuelBoard, verdict: Partial<DuelRecord>): DuelBoard {
  return {
    ...board,
    duel: { ...board.duel, ...verdict },
    seats: board.seats.map((seat) =>
      seat.participant.questionStartedAt === null
        ? seat
        : {
            ...seat,
            participant: {
              ...seat.participant,
              questionStartedAt: null,
              questionDeadlineAt: null,
            },
          },
    ),
  };
}
