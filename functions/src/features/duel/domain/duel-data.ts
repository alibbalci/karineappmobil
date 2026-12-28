import type { LpDelta } from '../../../core/contract/league-points.js';
import type { AnswerResult, OptionKey } from '../../../core/contract/question-content.js';
import type { QuestionOption, QuestionSource } from '../../../core/contract/question-content.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import { inconsistent, isText, requireValue } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { DuelBoard, DuelSeat } from './duel-board.js';
import {
  contentAt,
  deadlineOf,
  isContentWithdrawn,
  isOverdue,
  isPast,
  seatOf,
} from './duel-board.js';
import { outcomeOf } from './duel-gains.js';
import type { DuelPoints } from './duel-points.js';
import type {
  DuelCancellation,
  DuelOutcome,
  DuelParticipant,
  DuelProgress,
  DuelRecord,
  DuelResolution,
  DuelStatus,
  DuelType,
} from './duel-record.js';
import { answeredCountOf, isTerminal, QUESTION_COUNT } from './duel-record.js';
import type { RankedQueueData } from './ranked-queue.js';

/** The `data` objects of PDD-11 7.2-8.7, field by field. */
export interface DuelOpponentData {
  readonly userId: string;
  readonly username: string;
  readonly avatarPath: string | null;
  readonly leagueTier: string;
  readonly title: string;
}

export interface DuelLobbyItemData {
  readonly duelId: string;
  readonly type: DuelType;
  readonly courseId: string;
  readonly status: DuelStatus;
  /** This one and the invitation's expiry are null for a ranked duel. */
  readonly invitationDirection: 'INCOMING' | 'OUTGOING' | null;
  readonly opponent: DuelOpponentData;
  readonly ownProgress: DuelProgress;
  readonly opponentCompleted: boolean;
  readonly invitationExpiresAt: string | null;
  readonly completionDeadlineAt: string | null;
  readonly cancellationReason: DuelCancellation | null;
  readonly canStartOrResume: boolean;
  readonly canAccept: boolean;
  readonly canReject: boolean;
  readonly canCancelInvitation: boolean;
}

export interface DuelLobbyData {
  readonly incomingInvites: readonly DuelLobbyItemData[];
  readonly incomingNextCursor: string | null;
  readonly outgoingInvites: readonly DuelLobbyItemData[];
  readonly activeFriendly: readonly DuelLobbyItemData[];
  readonly activeRanked: DuelLobbyItemData | null;
  readonly rankedQueue: RankedQueueData;
  readonly friendlyUsedCount: number;
  readonly friendlyLimit: typeof FRIENDLY_LIMIT;
}

export interface OpenDuelQuestionData {
  readonly questionId: string;
  readonly versionId: string;
  readonly stem: string;
  readonly options: readonly QuestionOption[];
}

export interface DuelStateData {
  readonly duelId: string;
  readonly duelStatus: DuelStatus;
  readonly ownStatus: DuelProgress;
  readonly questionPhase: QuestionPhase | null;
  readonly currentIndex: number;
  readonly answeredCount: number;
  readonly totalQuestions: typeof QUESTION_COUNT;
  readonly opponentCompleted: boolean;
  readonly effectiveDuelDeadlineAt: string | null;
  readonly questionStartedAt: string | null;
  readonly questionDeadlineAt: string | null;
  readonly currentQuestion: OpenDuelQuestionData | null;
  readonly lobbyItem: DuelLobbyItemData | null;
}

export interface DuelLockData {
  readonly duelId: string;
  readonly questionIndex: number;
  readonly locked: true;
  readonly selectedOptionKey: OptionKey;
  readonly answeredCount: number;
  readonly ownStatus: DuelProgress;
  readonly nextQuestionIndex: number | null;
}

export interface DuelScoreData {
  readonly answeredCount: number;
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly blankCount: number;
}

export interface DuelResultData {
  readonly duelId: string;
  readonly type: DuelType;
  readonly status: DuelStatus;
  readonly resolutionType: DuelResolution | null;
  readonly outcome: DuelOutcome | null;
  readonly own: DuelScoreData | null;
  readonly opponent: DuelScoreData | null;
  readonly lpDelta: LpDelta;
  readonly seasonId: string | null;
  readonly resolvedAt: string;
  readonly canReview: boolean;
  readonly cancellationReason: DuelCancellation | null;
}

export interface DuelHistoryItemData {
  readonly duelId: string;
  readonly type: DuelType;
  readonly courseId: string;
  readonly status: DuelStatus;
  readonly opponent: {
    readonly isDeleted: boolean;
    readonly userId: string | null;
    readonly username: string | null;
    readonly avatarPath: string | null;
    readonly title: string | null;
  };
  readonly createdAt: string;
  readonly resolvedAt: string;
  readonly outcome: DuelOutcome | null;
  readonly resolutionType: DuelResolution | null;
  readonly lpDelta: LpDelta;
  readonly canReview: boolean;
}

export interface DuelHistoryData {
  readonly items: readonly DuelHistoryItemData[];
  readonly nextCursor: string | null;
}

export interface ReviewedDuelAnswerData {
  readonly questionIndex: number;
  readonly questionId: string;
  readonly versionId: string;
  readonly contentStatus: 'AVAILABLE' | 'CONTENT_WITHDRAWN';
  readonly stem: string | null;
  readonly options: readonly QuestionOption[] | null;
  readonly selectedOptionKey: OptionKey | null;
  readonly result: AnswerResult | null;
  readonly correctOptionKey: OptionKey | null;
  readonly explanation: string | null;
  readonly sources: readonly QuestionSource[] | null;
  readonly aiAvailable: boolean;
}

export interface DuelReviewData {
  readonly duelId: string;
  readonly answers: readonly ReviewedDuelAnswerData[];
}

type QuestionPhase = 'NOT_STARTED' | 'BETWEEN_QUESTIONS' | 'QUESTION_OPEN' | 'QUESTION_EXPIRED';

export const FRIENDLY_LIMIT = 3;

const isoOrNull = (date: Date | null): string | null => date?.toISOString() ?? null;

/** Only the public profile; nothing of the private account. */
export function toOpponent(userId: string, profile: StoredFields): DuelOpponentData {
  return {
    userId,
    username: requireValue(profile['username'], isText),
    avatarPath: avatarOf(profile),
    leagueTier: requireValue(profile['leagueTier'], isText),
    title: requireValue(profile['title'], isText),
  };
}

const avatarOf = ({ avatarPath }: StoredFields): string | null =>
  avatarPath === null ? null : requireValue(avatarPath, isText);

/** How the viewer stands at this moment; decides which actions are shown. */
export interface Viewer {
  readonly uid: string;
  readonly now: Date;
  readonly hasFreeSlot: boolean;
  readonly isMaintenance: boolean;
}

export function toLobbyItem(
  duel: DuelRecord,
  own: DuelParticipant,
  other: DuelParticipant,
  opponent: DuelOpponentData,
  { uid, now, hasFreeSlot, isMaintenance }: Viewer,
): DuelLobbyItemData {
  const isOutgoing = duel.initiatorId === uid;
  const direction = isOutgoing ? 'OUTGOING' : 'INCOMING';
  const isOpen = !isTerminal(duel) && !isOverdue(duel, now);
  const isPending = isOpen && duel.status === 'PENDING_ACCEPTANCE';
  return {
    duelId: duel.duelId,
    type: duel.type,
    courseId: duel.courseId,
    status: duel.status,
    invitationDirection: duel.type === 'RANKED' ? null : direction,
    opponent,
    ownProgress: own.status,
    opponentCompleted: other.status === 'COMPLETED',
    invitationExpiresAt: isoOrNull(duel.invitationExpiresAt),
    completionDeadlineAt: isoOrNull(duel.completionDeadlineAt),
    cancellationReason: duel.cancellationReason,
    canStartOrResume:
      isOpen && own.status !== 'COMPLETED' && (!isPending || (isOutgoing && !isMaintenance)),
    canAccept: isPending && !isOutgoing && hasFreeSlot && !isMaintenance,
    canReject: isPending && !isOutgoing,
    canCancelInvitation: isPending && isOutgoing,
  };
}

/** The other player's participant; both exist while a duel is running. */
export function opponentSeatOf({ seats }: DuelBoard, uid: string): DuelSeat | null {
  return seats.find(({ participant }) => participant.userId !== uid) ?? null;
}

/** Never contains a score, a solution or the questions still to come. */
export function toStateData(
  board: DuelBoard,
  { uid, now, isMaintenance }: Viewer,
  lobbyItem: DuelLobbyItemData | null,
): DuelStateData {
  const { duel } = board;
  const { participant } = seatOf(board, uid);
  if (!isTerminal(duel) && isContentWithdrawn(board)) {
    throw new AppError('CONTENT_WITHDRAWN');
  }
  const questionPhase = phaseOf(duel, participant, now);
  const isPaused = duel.status === 'PENDING_ACCEPTANCE' && isMaintenance;
  return {
    duelId: duel.duelId,
    duelStatus: duel.status,
    ownStatus: participant.status,
    questionPhase,
    currentIndex: participant.currentIndex,
    answeredCount: answeredCountOf(participant),
    totalQuestions: QUESTION_COUNT,
    opponentCompleted: opponentSeatOf(board, uid)?.participant.status === 'COMPLETED',
    effectiveDuelDeadlineAt: isTerminal(duel) ? null : deadlineOf(duel).toISOString(),
    questionStartedAt: isoOrNull(participant.questionStartedAt),
    questionDeadlineAt: isoOrNull(participant.questionDeadlineAt),
    currentQuestion:
      questionPhase === 'QUESTION_OPEN' && !isPaused
        ? toOpenQuestion(board, participant.currentIndex)
        : null,
    lobbyItem,
  };
}

function phaseOf(duel: DuelRecord, own: DuelParticipant, now: Date): QuestionPhase | null {
  if (isTerminal(duel) || own.status === 'COMPLETED') {
    return null;
  }
  if (own.questionDeadlineAt !== null) {
    return isPast(own.questionDeadlineAt, now) ? 'QUESTION_EXPIRED' : 'QUESTION_OPEN';
  }
  return own.status === 'NOT_STARTED' ? 'NOT_STARTED' : 'BETWEEN_QUESTIONS';
}

function toOpenQuestion(board: DuelBoard, index: number): OpenDuelQuestionData {
  const { stem, options } = contentAt(board, index);
  const ref = board.questions[index]?.ref;
  if (ref === undefined) {
    throw inconsistent();
  }
  return { ...ref, stem, options };
}

/** Says that the choice is locked, never whether it is right. */
export function toLockData(board: DuelBoard, uid: string, questionIndex: number): DuelLockData {
  const { participant, answers } = seatOf(board, uid);
  const selectedOptionKey = answers[questionIndex]?.selectedOptionKey ?? null;
  if (selectedOptionKey === null) {
    throw inconsistent();
  }
  return {
    duelId: board.duel.duelId,
    questionIndex,
    locked: true,
    selectedOptionKey,
    answeredCount: answers.length,
    ownStatus: participant.status,
    nextQuestionIndex: participant.status === 'COMPLETED' ? null : participant.currentIndex,
  };
}

const toScore = (participant: DuelParticipant): DuelScoreData => ({
  answeredCount: answeredCountOf(participant),
  correctCount: participant.correctCount,
  wrongCount: participant.wrongCount,
  blankCount: participant.blankCount,
});

/** The kept outcome wins over `winnerId`, which a deletion may have cleared. */
const ownOutcome = (duel: DuelRecord, own: DuelParticipant): DuelOutcome | null =>
  own.retained?.outcome ?? outcomeOf(duel, own.userId);

export function toResultData(
  duel: DuelRecord,
  own: DuelParticipant,
  other: DuelParticipant | null,
  { lpDelta, seasonId }: DuelPoints,
): DuelResultData {
  if (duel.resolvedAt === null) {
    throw new AppError('RESULT_NOT_READY');
  }
  const isResolved = duel.status === 'RESOLVED';
  return {
    duelId: duel.duelId,
    type: duel.type,
    status: duel.status,
    resolutionType: duel.resolutionType,
    outcome: ownOutcome(duel, own),
    own: isResolved ? toScore(own) : null,
    opponent: isResolved && other !== null ? toScore(other) : null,
    lpDelta,
    seasonId,
    resolvedAt: duel.resolvedAt.toISOString(),
    canReview: isResolved,
    cancellationReason: duel.cancellationReason,
  };
}

/** `profile` is null once the opponent's account is gone. */
export function toHistoryItem(
  duel: DuelRecord,
  own: DuelParticipant,
  opponentId: string | null,
  profile: StoredFields | null,
  { lpDelta }: DuelPoints,
): DuelHistoryItemData {
  if (duel.resolvedAt === null) {
    throw inconsistent();
  }
  return {
    duelId: duel.duelId,
    type: duel.type,
    courseId: duel.courseId,
    status: duel.status,
    opponent:
      opponentId === null || profile === null
        ? { isDeleted: true, userId: null, username: null, avatarPath: null, title: null }
        : {
            isDeleted: false,
            userId: opponentId,
            username: requireValue(profile['username'], isText),
            avatarPath: avatarOf(profile),
            title: requireValue(profile['title'], isText),
          },
    createdAt: duel.createdAt.toISOString(),
    resolvedAt: duel.resolvedAt.toISOString(),
    outcome: ownOutcome(duel, own),
    resolutionType: duel.resolutionType,
    lpDelta,
    canReview: duel.status === 'RESOLVED',
  };
}

/** Own locked answers only; what was never opened stays unknown. */
export function toReviewData(board: DuelBoard, uid: string): DuelReviewData {
  const { duel } = board;
  if (duel.status !== 'RESOLVED') {
    throw new AppError(isTerminal(duel) ? 'INVALID_STATE' : 'RESULT_NOT_READY');
  }
  return {
    duelId: duel.duelId,
    answers: seatOf(board, uid).answers.map((answer) => {
      const ref = duel.questionRefs[answer.questionIndex];
      if (ref === undefined) {
        throw inconsistent();
      }
      const reference = { questionIndex: answer.questionIndex, ...ref };
      if (isWithdrawnAt(board, answer.questionIndex)) {
        return {
          ...reference,
          contentStatus: 'CONTENT_WITHDRAWN',
          stem: null,
          options: null,
          selectedOptionKey: null,
          result: null,
          correctOptionKey: null,
          explanation: null,
          sources: null,
          aiAvailable: false,
        };
      }
      const content = contentAt(board, answer.questionIndex);
      return {
        ...reference,
        contentStatus: 'AVAILABLE',
        ...content,
        selectedOptionKey: answer.selectedOptionKey,
        result: answer.result,
        // Only says that this locked context may be asked about (PDD-11 6.4).
        aiAvailable: true,
      };
    }),
  };
}

const isWithdrawnAt = (board: DuelBoard, index: number): boolean =>
  isContentWithdrawn({ ...board, questions: board.questions.slice(index, index + 1) });
