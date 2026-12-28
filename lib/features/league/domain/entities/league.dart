import 'package:karine_app/core/config/league.dart';

/// The most members one weekly group can have.
const leagueGroupCapacity = 8;

/// The smallest group in which members change their league.
const minChangingGroupSize = 6;

/// One week from Monday 00.00 to the next one in Istanbul; [endsAt] no longer
/// belongs to it.
final class LeagueSeason {
  const LeagueSeason({
    required this.seasonId,
    required this.startsAt,
    required this.endsAt,
  });

  final String seasonId;
  final DateTime startsAt;
  final DateTime endsAt;
}

/// The viewer's own league as the server knew it at [serverTime].
final class LeagueOverview {
  const LeagueOverview({
    required this.season,
    required this.leagueTier,
    required this.standing,
    required this.serverTime,
  });

  final LeagueSeason season;

  /// Null when it is not known yet.
  final LeagueTier? leagueTier;

  /// Null while the group of this week is being prepared.
  final LeagueStanding? standing;
  final DateTime serverTime;
}

final class LeagueStanding {
  LeagueStanding({
    required this.ownRank,
    required this.lp,
    required this.zone,
    required List<LeagueRow> rows,
  }) : rows = List.unmodifiable(rows);

  final int ownRank;
  final int lp;
  final PromotionZone zone;

  /// The real members in the order of the server.
  final List<LeagueRow> rows;

  int get groupSize => rows.length;
}

final class LeagueRow {
  const LeagueRow({
    required this.rank,
    required this.username,
    required this.lp,
    required this.wins,
    required this.isSelf,
  });

  final int rank;
  final String username;
  final int lp;
  final int wins;
  final bool isSelf;
}

enum LeagueTransition { promoted, demoted, stayed }

/// One closed week of the viewer; it never changes again.
final class LeagueHistoryItem {
  const LeagueHistoryItem({
    required this.season,
    required this.leagueTier,
    required this.lp,
    required this.finalRank,
    required this.transition,
    required this.nextTier,
  });

  final LeagueSeason season;
  final LeagueTier leagueTier;
  final int lp;
  final int finalRank;
  final LeagueTransition transition;
  final LeagueTier nextTier;
}

final class LeagueHistory {
  LeagueHistory({
    required List<LeagueHistoryItem> items,
    required this.nextCursor,
  }) : items = List.unmodifiable(items);

  /// Newest first.
  final List<LeagueHistoryItem> items;
  final String? nextCursor;

  LeagueHistory followedBy(LeagueHistory next) {
    final known = {for (final item in items) item.season.seasonId};
    return LeagueHistory(
      items: [
        ...items,
        ...next.items.where((item) => !known.contains(item.season.seasonId)),
      ],
      nextCursor: next.nextCursor,
    );
  }
}
