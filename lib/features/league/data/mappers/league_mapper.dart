import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';

const _maxPageSize = 20;
final _seasonId = RegExp(r'^\d{4}-\d{2}-\d{2}$');
final _cursor = RegExp(r'^[0-9a-f]{64}$');

const _overviewKeys = {
  ...['state', 'seasonId', 'startsAt', 'endsAt', 'leagueTier', 'groupId'],
  ...['groupSize', 'ownRank', 'lp', 'promotionZone', 'rows'],
};
const _rowKeys = {
  ...['rank', 'isSelf', 'userId', 'username', 'avatarPath', 'title'],
  ...['lp', 'wins'],
};
const _historyKeys = {
  ...['seasonId', 'startsAt', 'endsAt', 'leagueTier', 'lp', 'finalRank'],
  ...['transition', 'nextTier', 'finalizedAt'],
};
const _transitions = {
  'PROMOTED': LeagueTransition.promoted,
  'DEMOTED': LeagueTransition.demoted,
  'STAYED': LeagueTransition.stayed,
};

/// Both functions throw [FormatException] for a missing, extra, mistyped or
/// contradictory field (PDD-11 9.3); nothing is replaced by a default.
LeagueOverview parseLeagueOverview(
  Map<String, Object?> data, {
  required DateTime serverTime,
}) {
  final fields = parseWireMap(data, _overviewKeys);
  final tier = fields['leagueTier'];
  final isReady = fields['state'] == 'READY';
  if (!isReady) {
    _require(fields['state'] == 'PENDING_MEMBERSHIP');
    _require(_list(fields['rows']).isEmpty);
    for (final name in [
      ...['groupId', 'groupSize', 'ownRank', 'lp', 'promotionZone'],
    ]) {
      _require(fields[name] == null);
    }
  }
  return LeagueOverview(
    season: _season(fields),
    leagueTier: tier == null && !isReady ? null : LeagueTier.parse(tier),
    standing: isReady ? _standing(fields) : null,
    serverTime: serverTime,
  );
}

LeagueHistory parseLeagueHistory(Map<String, Object?> data) {
  final fields = parseWireMap(data, const {'items', 'nextCursor'});
  final items = [
    for (final value in _list(fields['items'])) _historyItem(value),
  ];
  final cursor = fields['nextCursor'];
  _require(items.length <= _maxPageSize);
  _require(
    {for (final item in items) item.season.seasonId}.length == items.length,
  );
  _require(cursor == null || (cursor is String && _cursor.hasMatch(cursor)));
  return LeagueHistory(items: items, nextCursor: cursor as String?);
}

LeagueStanding _standing(Map<String, Object?> fields) {
  final userIds = <String>{};
  final rows = [
    for (final value in _list(fields['rows'])) _row(value, userIds),
  ];
  final standing = LeagueStanding(
    ownRank: _count(fields['ownRank']),
    lp: _count(fields['lp']),
    zone: PromotionZone.parse(fields['promotionZone']),
    rows: rows,
  );
  _text(fields['groupId']);
  _require(fields['groupSize'] == rows.length);
  _require(rows.length <= leagueGroupCapacity);
  _require(userIds.length == rows.length);
  for (final (index, row) in rows.indexed) {
    _require(row.rank == index + 1);
    _require(row.isSelf == (row.rank == standing.ownRank));
    _require(!row.isSelf || row.lp == standing.lp);
  }
  _require(rows.any((row) => row.isSelf));
  return standing;
}

LeagueRow _row(Object? value, Set<String> userIds) {
  final fields = parseWireMap(value, _rowKeys);
  final avatarPath = fields['avatarPath'];
  _require(avatarPath == null || avatarPath is String);
  _text(fields['title']);
  userIds.add(_text(fields['userId']));
  return LeagueRow(
    rank: _count(fields['rank']),
    username: _text(fields['username']),
    lp: _count(fields['lp']),
    wins: _count(fields['wins']),
    isSelf: switch (fields['isSelf']) {
      final bool isSelf => isSelf,
      _ => throw const FormatException('league flag'),
    },
  );
}

LeagueHistoryItem _historyItem(Object? value) {
  final fields = parseWireMap(value, _historyKeys);
  parseWireTime(fields['finalizedAt']);
  final item = LeagueHistoryItem(
    season: _season(fields),
    leagueTier: LeagueTier.parse(fields['leagueTier']),
    lp: _count(fields['lp']),
    finalRank: _count(fields['finalRank']),
    transition:
        _transitions[fields['transition']] ??
        (throw const FormatException('league transition')),
    nextTier: LeagueTier.parse(fields['nextTier']),
  );
  _require(item.finalRank >= 1 && item.finalRank <= leagueGroupCapacity);
  _require(
    item.nextTier.level - item.leagueTier.level ==
        switch (item.transition) {
          LeagueTransition.promoted => 1,
          LeagueTransition.demoted => -1,
          LeagueTransition.stayed => 0,
        },
  );
  return item;
}

LeagueSeason _season(Map<String, Object?> fields) {
  final season = LeagueSeason(
    seasonId: _text(fields['seasonId']),
    startsAt: parseWireTime(fields['startsAt']),
    endsAt: parseWireTime(fields['endsAt']),
  );
  _require(_seasonId.hasMatch(season.seasonId));
  _require(season.endsAt.isAfter(season.startsAt));
  return season;
}

void _require(bool condition) {
  if (!condition) {
    throw const FormatException('league data');
  }
}

String _text(Object? value) => value is String && value.isNotEmpty
    ? value
    : throw const FormatException('league text');

int _count(Object? value) => value is int && value >= 0
    ? value
    : throw const FormatException('league number');

List<Object?> _list(Object? value) => value is List
    ? value.cast<Object?>()
    : throw const FormatException('league list');
