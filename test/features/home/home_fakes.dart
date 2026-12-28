import 'dart:async';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';
import 'package:karine_app/features/home/domain/repositories/home_repository.dart';

const courseA = HomeCourse(
  courseId: 'anayasa-hukuku',
  name: 'Anayasa Hukuku',
  displayOrder: 1,
  eligibleQuestionCount: 200,
  distinctAnsweredCount: 50,
  progressPercent: 25,
);
const courseB = HomeCourse(
  courseId: 'medeni hukuk&1',
  name: 'Medeni Hukuk',
  displayOrder: 2,
  eligibleQuestionCount: 0,
  distinctAnsweredCount: 0,
  progressPercent: 0,
);

const practiceIdA = '11111111-1111-4111-8111-111111111111';

const practiceA = ActivePracticeSummary(
  sessionId: practiceIdA,
  courseId: 'anayasa-hukuku',
  topicId: null,
  actualCount: 5,
  excludedCount: 0,
  evaluatedCount: 5,
  answeredCount: 2,
  currentIndex: 2,
);

LeagueCard readyCard({
  PromotionZone zone = PromotionZone.inZone,
  LeagueTier tier = LeagueTier.asliye,
  int invites = 0,
}) => LeagueCard(
  state: LeagueCardState.ready,
  leagueTier: tier,
  seasonId: '2026-12-21',
  lp: 7,
  rank: 2,
  groupSize: 8,
  promotionZone: zone,
  incomingInviteCount: invites,
);

LeagueCard pendingCard({LeagueTier? tier, int invites = 0}) => LeagueCard(
  state: LeagueCardState.pendingMembership,
  leagueTier: tier,
  seasonId: null,
  lp: null,
  rank: null,
  groupSize: null,
  promotionZone: null,
  incomingInviteCount: invites,
);

HomeOverview overviewOf({
  String firstName = 'Ada',
  int unread = 0,
  ActivePracticeSummary? practice,
  List<HomeCourse> courses = const [courseA, courseB],
  LeagueCard? card,
}) => HomeOverview(
  firstName: firstName,
  unreadNotificationCount: unread,
  activePractice: practice,
  courses: courses,
  leagueCard: card ?? pendingCard(tier: LeagueTier.sulh),
);

/// Answers with [result]; a set [gate] holds the next answers back.
final class FakeHomeRepository implements HomeRepository {
  Result<HomeOverview> result = Success(overviewOf());
  Completer<Result<HomeOverview>>? gate;
  int calls = 0;

  @override
  Future<Result<HomeOverview>> getHomeOverview() async {
    calls++;
    return await gate?.future ?? result;
  }
}
