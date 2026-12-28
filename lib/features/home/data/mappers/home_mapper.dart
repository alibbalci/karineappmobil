import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/features/home/data/models/home_overview_dto.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';

const _states = {
  'READY': LeagueCardState.ready,
  'PENDING_MEMBERSHIP': LeagueCardState.pendingMembership,
};

HomeOverview homeOverviewToDomain(HomeOverviewDto dto) => HomeOverview(
  firstName: dto.firstName,
  unreadNotificationCount: dto.unreadNotificationCount,
  activePractice: switch (dto.activePractice) {
    null => null,
    final practice => ActivePracticeSummary(
      sessionId: practice.sessionId,
      courseId: practice.courseId,
      topicId: practice.topicId,
      actualCount: practice.actualCount,
      excludedCount: practice.excludedCount,
      evaluatedCount: practice.evaluatedCount,
      answeredCount: practice.answeredCount,
      currentIndex: practice.currentIndex,
    ),
  },
  courses: [
    for (final course in dto.courses)
      HomeCourse(
        courseId: course.courseId,
        name: course.name,
        displayOrder: course.displayOrder,
        eligibleQuestionCount: course.eligibleQuestionCount,
        distinctAnsweredCount: course.distinctAnsweredCount,
        progressPercent: course.progressPercent,
      ),
  ],
  leagueCard: _leagueCardToDomain(dto.leagueCard),
);

LeagueCard _leagueCardToDomain(LeagueCardDto dto) => LeagueCard(
  // An unknown wire value is refused, never replaced by a default.
  state: _states[dto.state] ?? (throw const FormatException('league state')),
  leagueTier: switch (dto.leagueTier) {
    null => null,
    final tier => LeagueTier.parse(tier),
  },
  seasonId: dto.seasonId,
  lp: dto.lp,
  rank: dto.rank,
  groupSize: dto.groupSize,
  promotionZone: switch (dto.promotionZone) {
    null => null,
    final zone => PromotionZone.parse(zone),
  },
  incomingInviteCount: dto.incomingInviteCount,
);
