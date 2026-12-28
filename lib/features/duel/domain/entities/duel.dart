import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';

/// Only a ranked duel gives league points.
enum DuelType { friendly, ranked }

enum DuelStatus { pendingAcceptance, active, resolved, cancelled }

enum InvitationDirection { incoming, outgoing }

enum DuelProgress { notStarted, inProgress, completed }

/// The earned titles, lowest first.
enum PlayerTitle { trainee, lawyer, seniorLawyer, judge }

enum DuelCancellation {
  inviteRejected,
  inviteWithdrawn,
  inviteExpired,
  bothIncomplete,
  contentWithdrawn,
  accountSuspended,
  accountDeleted,
}

/// How many questions every duel has.
const duelQuestionCount = 5;

/// The public profile of the other player.
final class DuelOpponent {
  const DuelOpponent({
    required this.userId,
    required this.username,
    required this.leagueTier,
    required this.title,
  });

  final String userId;
  final String username;
  final LeagueTier leagueTier;
  final PlayerTitle title;
}

/// One running duel or invitation; the server decides every action flag.
final class DuelItem {
  const DuelItem({
    required this.duelId,
    required this.type,
    required this.courseId,
    required this.status,
    required this.direction,
    required this.opponent,
    required this.ownProgress,
    required this.opponentCompleted,
    required this.invitationExpiresAt,
    required this.completionDeadlineAt,
    required this.canStartOrResume,
    required this.canAccept,
    required this.canReject,
    required this.canCancelInvitation,
  });

  final String duelId;
  final DuelType type;
  final String courseId;
  final DuelStatus status;

  /// Null for a ranked duel, which nobody was invited to.
  final InvitationDirection? direction;
  final DuelOpponent opponent;
  final DuelProgress ownProgress;
  final bool opponentCompleted;

  /// Null for a ranked duel.
  final DateTime? invitationExpiresAt;

  /// Null until the invitation is accepted.
  final DateTime? completionDeadlineAt;
  final bool canStartOrResume;
  final bool canAccept;
  final bool canReject;
  final bool canCancelInvitation;

  bool get isIncomingInvitation =>
      status == DuelStatus.pendingAcceptance &&
      direction == InvitationDirection.incoming;
}

final class DuelLobby {
  DuelLobby({
    required List<DuelItem> incoming,
    required this.incomingNextCursor,
    required List<DuelItem> outgoing,
    required List<DuelItem> active,
    required this.activeRanked,
    required this.queue,
    required this.friendlyUsedCount,
    required this.friendlyLimit,
  }) : incoming = List.unmodifiable(incoming),
       outgoing = List.unmodifiable(outgoing),
       active = List.unmodifiable(active);

  /// Invitations to the viewer, newest first and one page at a time.
  final List<DuelItem> incoming;
  final String? incomingNextCursor;
  final List<DuelItem> outgoing;
  final List<DuelItem> active;
  final DuelItem? activeRanked;

  /// The own search for a ranked opponent.
  final RankedQueue queue;
  final int friendlyUsedCount;
  final int friendlyLimit;

  /// Everything that goes on, without the invitations to the viewer.
  List<DuelItem> get running => [...outgoing, ...active, ?activeRanked];

  bool get isFull => friendlyUsedCount >= friendlyLimit;

  /// This lobby with the invitations of [next] behind its own.
  DuelLobby withMoreIncoming(DuelLobby next) {
    final known = {for (final item in incoming) item.duelId};
    return DuelLobby(
      incoming: [
        ...incoming,
        ...next.incoming.where((item) => !known.contains(item.duelId)),
      ],
      incomingNextCursor: next.incomingNextCursor,
      outgoing: next.outgoing,
      active: next.active,
      activeRanked: next.activeRanked,
      queue: next.queue,
      friendlyUsedCount: next.friendlyUsedCount,
      friendlyLimit: next.friendlyLimit,
    );
  }
}

/// A course that can be chosen for a new duel.
final class DuelCourse {
  const DuelCourse({
    required this.courseId,
    required this.name,
    required this.eligibleQuestionCount,
  });

  final String courseId;
  final String name;
  final int eligibleQuestionCount;

  bool get hasEnoughQuestions => eligibleQuestionCount >= duelQuestionCount;
}
