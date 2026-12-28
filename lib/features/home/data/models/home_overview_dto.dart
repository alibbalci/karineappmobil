import 'package:karine_app/core/firebase/callable_envelope.dart';

const _maxPracticeQuestions = 10;
const _maxGroupSize = 8;
final _seasonId = RegExp(r'^\d{4}-\d{2}-\d{2}$');

/// The wire `data` of `getHomeOverview` (PDD-11 4.2).
///
/// Every factory throws [FormatException] for a missing, extra, mistyped or
/// contradictory field.
final class HomeOverviewDto {
  const HomeOverviewDto({
    required this.firstName,
    required this.unreadNotificationCount,
    required this.activePractice,
    required this.courses,
    required this.leagueCard,
  });

  factory HomeOverviewDto.fromJson(Map<String, Object?> json) {
    final fields = parseWireMap(json, const {
      'firstName',
      'unreadNotificationCount',
      'activePractice',
      'courses',
      'leagueCard',
    });
    if (fields
        case {
          'firstName': final String firstName,
          'unreadNotificationCount': final int unreadNotificationCount,
          'activePractice': final Object? activePractice,
          'courses': final List<Object?> courses,
          'leagueCard': final Object? leagueCard,
        }
        when firstName.isNotEmpty && unreadNotificationCount >= 0) {
      final courseDtos = [
        for (final course in courses) HomeCourseDto.fromJson(course),
      ];
      final courseIds = {for (final course in courseDtos) course.courseId};
      if (courseIds.length == courseDtos.length) {
        return HomeOverviewDto(
          firstName: firstName,
          unreadNotificationCount: unreadNotificationCount,
          activePractice: activePractice == null
              ? null
              : ActivePracticeDto.fromJson(activePractice),
          courses: courseDtos,
          leagueCard: LeagueCardDto.fromJson(leagueCard),
        );
      }
    }
    throw const FormatException('home overview');
  }

  final String firstName;
  final int unreadNotificationCount;
  final ActivePracticeDto? activePractice;
  final List<HomeCourseDto> courses;
  final LeagueCardDto leagueCard;
}

final class ActivePracticeDto {
  const ActivePracticeDto({
    required this.sessionId,
    required this.courseId,
    required this.topicId,
    required this.actualCount,
    required this.excludedCount,
    required this.evaluatedCount,
    required this.answeredCount,
    required this.currentIndex,
  });

  factory ActivePracticeDto.fromJson(Object? json) =>
      switch (parseWireMap(json, const {
        'sessionId',
        'courseId',
        'topicId',
        'actualCount',
        'excludedCount',
        'evaluatedCount',
        'answeredCount',
        'currentIndex',
      })) {
        {
          'sessionId': final String sessionId,
          'courseId': final String courseId,
          'topicId': final String? topicId,
          'actualCount': final int actualCount,
          'excludedCount': final int excludedCount,
          'evaluatedCount': final int evaluatedCount,
          'answeredCount': final int answeredCount,
          'currentIndex': final int currentIndex,
        }
            when sessionId.isNotEmpty &&
                courseId.isNotEmpty &&
                topicId != '' &&
                actualCount <= _maxPracticeQuestions &&
                excludedCount >= 0 &&
                evaluatedCount > 0 &&
                evaluatedCount == actualCount - excludedCount &&
                answeredCount >= 0 &&
                answeredCount <= evaluatedCount &&
                currentIndex >= 0 &&
                currentIndex < actualCount =>
          ActivePracticeDto(
            sessionId: sessionId,
            courseId: courseId,
            topicId: topicId,
            actualCount: actualCount,
            excludedCount: excludedCount,
            evaluatedCount: evaluatedCount,
            answeredCount: answeredCount,
            currentIndex: currentIndex,
          ),
        _ => throw const FormatException('active practice'),
      };

  final String sessionId;
  final String courseId;
  final String? topicId;
  final int actualCount;
  final int excludedCount;
  final int evaluatedCount;
  final int answeredCount;
  final int currentIndex;
}

final class HomeCourseDto {
  const HomeCourseDto({
    required this.courseId,
    required this.name,
    required this.displayOrder,
    required this.eligibleQuestionCount,
    required this.distinctAnsweredCount,
    required this.progressPercent,
  });

  factory HomeCourseDto.fromJson(Object? json) =>
      switch (parseWireMap(json, const {
        'courseId',
        'name',
        'displayOrder',
        'eligibleQuestionCount',
        'distinctAnsweredCount',
        'progressPercent',
      })) {
        {
          'courseId': final String courseId,
          'name': final String name,
          'displayOrder': final int displayOrder,
          'eligibleQuestionCount': final int eligibleQuestionCount,
          'distinctAnsweredCount': final int distinctAnsweredCount,
          'progressPercent': final int progressPercent,
        }
            when courseId.isNotEmpty &&
                name.isNotEmpty &&
                distinctAnsweredCount >= 0 &&
                distinctAnsweredCount <= eligibleQuestionCount &&
                progressPercent >= 0 &&
                progressPercent <= 100 =>
          HomeCourseDto(
            courseId: courseId,
            name: name,
            displayOrder: displayOrder,
            eligibleQuestionCount: eligibleQuestionCount,
            distinctAnsweredCount: distinctAnsweredCount,
            progressPercent: progressPercent,
          ),
        _ => throw const FormatException('home course'),
      };

  final String courseId;
  final String name;
  final int displayOrder;
  final int eligibleQuestionCount;
  final int distinctAnsweredCount;
  final int progressPercent;
}

/// Enum values stay wire text here; the mapper knows the allowed ones.
final class LeagueCardDto {
  const LeagueCardDto({
    required this.state,
    required this.leagueTier,
    required this.seasonId,
    required this.lp,
    required this.rank,
    required this.groupSize,
    required this.promotionZone,
    required this.incomingInviteCount,
  });

  factory LeagueCardDto.fromJson(Object? json) =>
      switch (parseWireMap(json, const {
        'state',
        'leagueTier',
        'seasonId',
        'lp',
        'rank',
        'groupSize',
        'promotionZone',
        'incomingInviteCount',
      })) {
        {
          'state': 'READY',
          'leagueTier': final String leagueTier,
          'seasonId': final String seasonId,
          'lp': final int lp,
          'rank': final int rank,
          'groupSize': final int groupSize,
          'promotionZone': final String promotionZone,
          'incomingInviteCount': final int incomingInviteCount,
        }
            when _seasonId.hasMatch(seasonId) &&
                lp >= 0 &&
                rank >= 1 &&
                rank <= groupSize &&
                groupSize <= _maxGroupSize &&
                incomingInviteCount >= 0 =>
          LeagueCardDto(
            state: 'READY',
            leagueTier: leagueTier,
            seasonId: seasonId,
            lp: lp,
            rank: rank,
            groupSize: groupSize,
            promotionZone: promotionZone,
            incomingInviteCount: incomingInviteCount,
          ),
        {
          'state': 'PENDING_MEMBERSHIP',
          'leagueTier': final String? leagueTier,
          'seasonId': final String? seasonId,
          'lp': null,
          'rank': null,
          'groupSize': null,
          'promotionZone': null,
          'incomingInviteCount': final int incomingInviteCount,
        }
            when (seasonId == null || _seasonId.hasMatch(seasonId)) &&
                incomingInviteCount >= 0 =>
          LeagueCardDto(
            state: 'PENDING_MEMBERSHIP',
            leagueTier: leagueTier,
            seasonId: seasonId,
            lp: null,
            rank: null,
            groupSize: null,
            promotionZone: null,
            incomingInviteCount: incomingInviteCount,
          ),
        _ => throw const FormatException('league card'),
      };

  final String state;
  final String? leagueTier;
  final String? seasonId;
  final int? lp;
  final int? rank;
  final int? groupSize;
  final String? promotionZone;
  final int incomingInviteCount;
}
