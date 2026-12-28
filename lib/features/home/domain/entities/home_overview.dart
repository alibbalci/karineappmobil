import 'package:karine_app/core/config/league.dart';

enum LeagueCardState { ready, pendingMembership }

/// The signed-in user's own summary; every number comes from the server.
final class HomeOverview {
  HomeOverview({
    required this.firstName,
    required this.unreadNotificationCount,
    required this.activePractice,
    required List<HomeCourse> courses,
    required this.leagueCard,
  }) : courses = List.unmodifiable(courses);

  final String firstName;
  final int unreadNotificationCount;
  final ActivePracticeSummary? activePractice;

  /// All active courses in the order of the server.
  final List<HomeCourse> courses;
  final LeagueCard leagueCard;

  HomeOverview withUnreadCount(int unreadNotificationCount) => HomeOverview(
    firstName: firstName,
    unreadNotificationCount: unreadNotificationCount,
    activePractice: activePractice,
    courses: courses,
    leagueCard: leagueCard,
  );

  HomeCourse? courseById(String courseId) {
    for (final course in courses) {
      if (course.courseId == courseId) {
        return course;
      }
    }
    return null;
  }

  @override
  bool operator ==(Object other) {
    if (other is! HomeOverview ||
        other.firstName != firstName ||
        other.unreadNotificationCount != unreadNotificationCount ||
        other.activePractice != activePractice ||
        other.leagueCard != leagueCard ||
        other.courses.length != courses.length) {
      return false;
    }
    for (var index = 0; index < courses.length; index++) {
      if (other.courses[index] != courses[index]) {
        return false;
      }
    }
    return true;
  }

  @override
  int get hashCode => Object.hash(
    firstName,
    unreadNotificationCount,
    activePractice,
    Object.hashAll(courses),
    leagueCard,
  );
}

/// Progress of one course over its currently usable questions.
final class HomeCourse {
  const HomeCourse({
    required this.courseId,
    required this.name,
    required this.displayOrder,
    required this.eligibleQuestionCount,
    required this.distinctAnsweredCount,
    required this.progressPercent,
  });

  final String courseId;
  final String name;
  final int displayOrder;
  final int eligibleQuestionCount;
  final int distinctAnsweredCount;
  final int progressPercent;

  @override
  bool operator ==(Object other) =>
      other is HomeCourse &&
      other.courseId == courseId &&
      other.name == name &&
      other.displayOrder == displayOrder &&
      other.eligibleQuestionCount == eligibleQuestionCount &&
      other.distinctAnsweredCount == distinctAnsweredCount &&
      other.progressPercent == progressPercent;

  @override
  int get hashCode => Object.hash(
    courseId,
    name,
    displayOrder,
    eligibleQuestionCount,
    distinctAnsweredCount,
    progressPercent,
  );
}

/// The unfinished individual session; [currentIndex] starts at zero.
final class ActivePracticeSummary {
  const ActivePracticeSummary({
    required this.sessionId,
    required this.courseId,
    required this.topicId,
    required this.actualCount,
    required this.excludedCount,
    required this.evaluatedCount,
    required this.answeredCount,
    required this.currentIndex,
  });

  final String sessionId;
  final String courseId;

  /// Null when the session covers all topics of the course.
  final String? topicId;
  final int actualCount;
  final int excludedCount;
  final int evaluatedCount;
  final int answeredCount;
  final int currentIndex;

  @override
  bool operator ==(Object other) =>
      other is ActivePracticeSummary &&
      other.sessionId == sessionId &&
      other.courseId == courseId &&
      other.topicId == topicId &&
      other.actualCount == actualCount &&
      other.excludedCount == excludedCount &&
      other.evaluatedCount == evaluatedCount &&
      other.answeredCount == answeredCount &&
      other.currentIndex == currentIndex;

  @override
  int get hashCode => Object.hash(
    sessionId,
    courseId,
    topicId,
    actualCount,
    excludedCount,
    evaluatedCount,
    answeredCount,
    currentIndex,
  );
}

/// The weekly standing. While the membership is pending, [lp], [rank],
/// [groupSize] and [promotionZone] are null instead of a made-up value.
final class LeagueCard {
  const LeagueCard({
    required this.state,
    required this.leagueTier,
    required this.seasonId,
    required this.lp,
    required this.rank,
    required this.groupSize,
    required this.promotionZone,
    required this.incomingInviteCount,
  });

  final LeagueCardState state;
  final LeagueTier? leagueTier;
  final String? seasonId;
  final int? lp;
  final int? rank;
  final int? groupSize;
  final PromotionZone? promotionZone;
  final int incomingInviteCount;

  @override
  bool operator ==(Object other) =>
      other is LeagueCard &&
      other.state == state &&
      other.leagueTier == leagueTier &&
      other.seasonId == seasonId &&
      other.lp == lp &&
      other.rank == rank &&
      other.groupSize == groupSize &&
      other.promotionZone == promotionZone &&
      other.incomingInviteCount == incomingInviteCount;

  @override
  int get hashCode => Object.hash(
    state,
    leagueTier,
    seasonId,
    lp,
    rank,
    groupSize,
    promotionZone,
    incomingInviteCount,
  );
}
