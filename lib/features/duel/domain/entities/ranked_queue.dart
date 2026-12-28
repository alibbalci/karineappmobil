import 'package:karine_app/core/config/league.dart';

enum RankedQueueStatus { none, waiting, matched, cancelled, expired }

/// The viewer's own search for an opponent of the same league and course.
final class RankedQueue {
  const RankedQueue({
    required this.status,
    required this.request,
    required this.matchedDuelId,
  });

  static const empty = RankedQueue(
    status: RankedQueueStatus.none,
    request: null,
    matchedDuelId: null,
  );

  final RankedQueueStatus status;

  /// Null exactly with [RankedQueueStatus.none].
  final RankedRequest? request;

  /// Set exactly with [RankedQueueStatus.matched]; that duel may have ended.
  final String? matchedDuelId;

  bool get isWaiting => status == RankedQueueStatus.waiting;
}

final class RankedRequest {
  const RankedRequest({
    required this.requestId,
    required this.courseId,
    required this.leagueTier,
    required this.expiresAt,
  });

  final String requestId;
  final String courseId;
  final LeagueTier leagueTier;
  final DateTime expiresAt;
}
