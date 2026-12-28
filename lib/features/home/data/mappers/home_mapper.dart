import 'package:karine_app/features/home/data/models/home_overview_dto.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';

const _states = {
  'READY': LeagueCardState.ready,
  'PENDING_MEMBERSHIP': LeagueCardState.pendingMembership,
};

const _tiers = {
  'SULH': LeagueTier.sulh,
  'ASLIYE': LeagueTier.asliye,
  'ISTINAF': LeagueTier.istinaf,
  'YARGITAY': LeagueTier.yargitay,
  'GENEL_KURUL': LeagueTier.genelKurul,
};

const _zones = {
  'IN_ZONE': PromotionZone.inZone,
  'OUT_OF_ZONE': PromotionZone.outOfZone,
  'NOT_APPLICABLE': PromotionZone.notApplicable,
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
  state: _known(_states, dto.state)!,
  leagueTier: _known(_tiers, dto.leagueTier),
  seasonId: dto.seasonId,
  lp: dto.lp,
  rank: dto.rank,
  groupSize: dto.groupSize,
  promotionZone: _known(_zones, dto.promotionZone),
  incomingInviteCount: dto.incomingInviteCount,
);

/// An unknown wire value is refused, never replaced by a default.
T? _known<T>(Map<String, T> values, String? wire) => wire == null
    ? null
    : values[wire] ?? (throw const FormatException('league enum'));
