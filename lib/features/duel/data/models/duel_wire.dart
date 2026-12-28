import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';
import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';

/// The exact field names and enum values of PDD-11 7.2-8.7.
abstract final class DuelWire {
  static const opponent = {
    'userId',
    'username',
    'avatarPath',
    'leagueTier',
    'title',
  };
  static const lobbyItem = {
    'duelId',
    'type',
    'courseId',
    'status',
    'invitationDirection',
    'opponent',
    'ownProgress',
    'opponentCompleted',
    'invitationExpiresAt',
    'completionDeadlineAt',
    'cancellationReason',
    'canStartOrResume',
    'canAccept',
    'canReject',
    'canCancelInvitation',
  };
  static const lobby = {
    'incomingInvites',
    'incomingNextCursor',
    'outgoingInvites',
    'activeFriendly',
    'activeRanked',
    'rankedQueue',
    'friendlyUsedCount',
    'friendlyLimit',
  };
  static const rankedQueue = {
    'status',
    'requestId',
    'courseId',
    'leagueTier',
    'requestedAt',
    'expiresAt',
    'matchedDuelId',
  };
  static const state = {
    'duelId',
    'duelStatus',
    'ownStatus',
    'questionPhase',
    'currentIndex',
    'answeredCount',
    'totalQuestions',
    'opponentCompleted',
    'effectiveDuelDeadlineAt',
    'questionStartedAt',
    'questionDeadlineAt',
    'currentQuestion',
    'lobbyItem',
  };
  static const question = {'questionId', 'versionId', 'stem', 'options'};
  static const option = {'key', 'text'};
  static const lock = {
    'duelId',
    'questionIndex',
    'locked',
    'selectedOptionKey',
    'answeredCount',
    'ownStatus',
    'nextQuestionIndex',
  };
  static const score = {
    'answeredCount',
    'correctCount',
    'wrongCount',
    'blankCount',
  };
  static const result = {
    'duelId',
    'type',
    'status',
    'resolutionType',
    'outcome',
    'own',
    'opponent',
    'lpDelta',
    'seasonId',
    'resolvedAt',
    'canReview',
    'cancellationReason',
  };
  static const history = {'items', 'nextCursor'};
  static const historyItem = {
    'duelId',
    'type',
    'courseId',
    'status',
    'opponent',
    'createdAt',
    'resolvedAt',
    'outcome',
    'resolutionType',
    'lpDelta',
    'canReview',
  };
  static const historyOpponent = {
    'isDeleted',
    'userId',
    'username',
    'avatarPath',
    'title',
  };
  static const review = {'duelId', 'answers'};
  static const reviewedAnswer = {
    'questionIndex',
    ...question,
    'contentStatus',
    'selectedOptionKey',
    'result',
    'correctOptionKey',
    'explanation',
    'sources',
    'aiAvailable',
  };
  static const source = {'name', 'version'};

  static const types = {
    'FRIENDLY': DuelType.friendly,
    'RANKED': DuelType.ranked,
  };
  static const statuses = {
    'PENDING_ACCEPTANCE': DuelStatus.pendingAcceptance,
    'ACTIVE': DuelStatus.active,
    'RESOLVED': DuelStatus.resolved,
    'CANCELLED': DuelStatus.cancelled,
  };
  static const directions = {
    'INCOMING': InvitationDirection.incoming,
    'OUTGOING': InvitationDirection.outgoing,
  };
  static const progress = {
    'NOT_STARTED': DuelProgress.notStarted,
    'IN_PROGRESS': DuelProgress.inProgress,
    'COMPLETED': DuelProgress.completed,
  };
  static const titles = {
    'STAJYER': PlayerTitle.trainee,
    'AVUKAT': PlayerTitle.lawyer,
    'KIDEMLI_AVUKAT': PlayerTitle.seniorLawyer,
    'HAKIM': PlayerTitle.judge,
  };
  static const queueStatuses = {
    'NONE': RankedQueueStatus.none,
    'WAITING': RankedQueueStatus.waiting,
    'MATCHED': RankedQueueStatus.matched,
    'CANCELLED': RankedQueueStatus.cancelled,
    'EXPIRED': RankedQueueStatus.expired,
  };
  static const phases = {
    'NOT_STARTED': QuestionPhase.notStarted,
    'BETWEEN_QUESTIONS': QuestionPhase.betweenQuestions,
    'QUESTION_OPEN': QuestionPhase.open,
    'QUESTION_EXPIRED': QuestionPhase.expired,
  };
  static const cancellations = {
    'INVITE_REJECTED': DuelCancellation.inviteRejected,
    'INVITE_WITHDRAWN': DuelCancellation.inviteWithdrawn,
    'INVITE_EXPIRED': DuelCancellation.inviteExpired,
    'BOTH_INCOMPLETE': DuelCancellation.bothIncomplete,
    'CONTENT_WITHDRAWN': DuelCancellation.contentWithdrawn,
    'ACCOUNT_SUSPENDED': DuelCancellation.accountSuspended,
    'ACCOUNT_DELETED': DuelCancellation.accountDeleted,
  };
  static const outcomes = {
    'WIN': DuelOutcome.win,
    'DRAW': DuelOutcome.draw,
    'LOSS': DuelOutcome.loss,
  };
  static const resolutions = {
    'NORMAL': DuelResolution.normal,
    'FORFEIT': DuelResolution.forfeit,
  };
  static const answerResults = {
    'CORRECT': AnswerResult.correct,
    'WRONG': AnswerResult.wrong,
    'BLANK': AnswerResult.blank,
  };
  static final optionKeys = {
    for (final key in OptionKey.values) key.letter: key,
  };
}
