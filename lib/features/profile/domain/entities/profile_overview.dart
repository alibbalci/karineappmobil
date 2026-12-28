import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/config/player_title.dart';

/// The own account; the address never reaches anybody else.
final class ProfileIdentity {
  const ProfileIdentity({
    required this.firstName,
    required this.lastName,
    required this.username,
    required this.email,
    required this.leagueTier,
    required this.title,
  });

  final String firstName;
  final String lastName;
  final String username;
  final String email;
  final LeagueTier leagueTier;
  final PlayerTitle title;

  String get fullName => '$firstName $lastName';
}

/// Counted answers with the rate of the server.
final class AnswerTotals {
  const AnswerTotals({
    required this.correct,
    required this.wrong,
    required this.blank,
    required this.accuracyPercent,
  });

  final int correct;
  final int wrong;
  final int blank;

  /// Null without any answer, which is not the same as zero percent.
  final int? accuracyPercent;

  int get total => correct + wrong + blank;
}

/// The finished duels of one type.
final class DuelTotals {
  const DuelTotals({
    required this.wins,
    required this.draws,
    required this.losses,
    required this.forfeitWins,
    required this.forfeitLosses,
    required this.winRatePercent,
  });

  final int wins;
  final int draws;
  final int losses;

  /// Already part of [wins].
  final int forfeitWins;

  /// Already part of [losses].
  final int forfeitLosses;

  /// Null without any finished duel.
  final int? winRatePercent;

  int get total => wins + draws + losses;
}

/// How far the next title is; [current] is earned and never lost.
final class TitleProgress {
  const TitleProgress({
    required this.current,
    required this.distinctCorrect,
    required this.next,
    required this.remaining,
  });

  final PlayerTitle current;
  final int distinctCorrect;

  /// Null at the highest title, together with [remaining].
  final PlayerTitle? next;
  final int? remaining;
}

/// All counted answers in one course, repeated ones included.
final class CoursePerformance {
  const CoursePerformance({
    required this.courseId,
    required this.name,
    required this.isActive,
    required this.answers,
  });

  final String courseId;
  final String name;

  /// False for an archived course, whose history stays.
  final bool isActive;
  final AnswerTotals answers;
}

/// The own profile and statistics as one answer of the server.
final class ProfileOverview {
  ProfileOverview({
    required this.identity,
    required this.practice,
    required this.completedSessions,
    required this.abandonedSessions,
    required this.friendly,
    required this.ranked,
    required this.streakDays,
    required this.lastActivityDay,
    required this.titleProgress,
    required List<CoursePerformance> courses,
  }) : courses = List.unmodifiable(courses);

  final ProfileIdentity identity;
  final AnswerTotals practice;
  final int completedSessions;
  final int abandonedSessions;
  final DuelTotals friendly;
  final DuelTotals ranked;
  final int streakDays;

  /// The calendar day in Istanbul; null before the first answer.
  final DateTime? lastActivityDay;
  final TitleProgress titleProgress;

  /// In the order of the server.
  final List<CoursePerformance> courses;

  String? courseNameOf(String courseId) {
    for (final course in courses) {
      if (course.courseId == courseId) {
        return course.name;
      }
    }
    return null;
  }

  ProfileOverview withName(ProfileName name) => ProfileOverview(
    identity: ProfileIdentity(
      firstName: name.firstName,
      lastName: name.lastName,
      username: identity.username,
      email: identity.email,
      leagueTier: identity.leagueTier,
      title: identity.title,
    ),
    practice: practice,
    completedSessions: completedSessions,
    abandonedSessions: abandonedSessions,
    friendly: friendly,
    ranked: ranked,
    streakDays: streakDays,
    lastActivityDay: lastActivityDay,
    titleProgress: titleProgress,
    courses: courses,
  );
}

/// The two editable names, equal by value.
typedef ProfileName = ({String firstName, String lastName});
