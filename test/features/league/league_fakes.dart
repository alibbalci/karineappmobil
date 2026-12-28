import 'dart:async';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';
import 'package:karine_app/features/league/domain/repositories/league_repository.dart';

/// The week of the fixed test time T0 of PDD-08 3.1, a Thursday.
final weekOfT0 = LeagueSeason(
  seasonId: '2026-01-12',
  startsAt: DateTime.utc(2026, 1, 11, 21),
  endsAt: DateTime.utc(2026, 1, 18, 21),
);
final nextWeek = LeagueSeason(
  seasonId: '2026-01-19',
  startsAt: DateTime.utc(2026, 1, 18, 21),
  endsAt: DateTime.utc(2026, 1, 25, 21),
);

final _t0 = DateTime.utc(2026, 1, 15, 9);

Failure<T> leagueFailed<T>(AppErrorCode code) => Failure(AppFailure(code));

LeagueOverview pendingLeague({LeagueTier? tier, LeagueSeason? season}) =>
    LeagueOverview(
      season: season ?? weekOfT0,
      leagueTier: tier,
      standing: null,
      serverTime: _t0,
    );

/// A group of [size]; everyone has the same points so that only the rank of
/// the server tells the order.
LeagueOverview leagueOf({
  LeagueTier tier = LeagueTier.sulh,
  int size = 1,
  int ownRank = 1,
  int lp = 0,
  PromotionZone zone = PromotionZone.notApplicable,
  LeagueSeason? season,
  DateTime? serverTime,
  String username = 'uye',
}) => LeagueOverview(
  season: season ?? weekOfT0,
  leagueTier: tier,
  standing: LeagueStanding(
    ownRank: ownRank,
    lp: lp,
    zone: zone,
    rows: [
      for (var rank = 1; rank <= size; rank++)
        LeagueRow(
          rank: rank,
          // Neither the order of the names nor of the wins is the rank.
          username: '${username}_${size - rank}',
          lp: lp,
          wins: rank,
          isSelf: rank == ownRank,
        ),
    ],
  ),
  serverTime: serverTime ?? _t0,
);

LeagueHistoryItem closedWeekOf({
  String seasonId = '2026-01-05',
  LeagueTier tier = LeagueTier.asliye,
  LeagueTransition transition = LeagueTransition.stayed,
  LeagueTier nextTier = LeagueTier.asliye,
}) => LeagueHistoryItem(
  season: LeagueSeason(
    seasonId: seasonId,
    startsAt: DateTime.utc(2026, 1, 4, 21),
    endsAt: DateTime.utc(2026, 1, 11, 21),
  ),
  leagueTier: tier,
  lp: 9,
  finalRank: 2,
  transition: transition,
  nextTier: nextTier,
);

/// Answers with the set results and records every call. A script list is used
/// up one by one, and its last entry stays.
final class FakeLeagueRepository implements LeagueRepository {
  List<Result<LeagueOverview>> overviews = [Success(pendingLeague())];
  List<Result<LeagueOverview>> ensured = [Success(pendingLeague())];
  List<Result<LeagueHistory>> histories = [
    Success(LeagueHistory(items: const [], nextCursor: null)),
  ];
  Completer<void>? gate;

  final List<String> calls = [];

  int count(String name) => calls.where((call) => call.startsWith(name)).length;

  Future<T> _answer<T>(String call, List<T> script) async {
    calls.add(call);
    final result = script.length > 1 ? script.removeAt(0) : script.single;
    await gate?.future;
    return result;
  }

  @override
  Future<Result<LeagueOverview>> ensureMembership(String operationId) =>
      _answer('ensure $operationId', ensured);

  @override
  Future<Result<LeagueOverview>> getOverview() =>
      _answer('overview', overviews);

  @override
  Future<Result<LeagueHistory>> getHistory(String? cursor) =>
      _answer('history $cursor', histories);
}
