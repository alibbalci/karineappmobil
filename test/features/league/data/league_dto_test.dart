import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/features/league/data/mappers/league_mapper.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';

typedef _Json = Map<String, Object?>;

const _start = '2026-01-11T21:00:00.000Z';
const _end = '2026-01-18T21:00:00.000Z';
final _now = DateTime.utc(2026, 1, 15, 9);
final _cursor = 'a1' * 32;

const _Json _row = {
  'rank': 1,
  'isSelf': false,
  'userId': 'uid-b',
  'username': 'bora_test',
  'avatarPath': null,
  'title': 'STAJYER',
  'lp': 3,
  'wins': 1,
};
final _Json _own = {
  ..._row,
  'rank': 2,
  'isSelf': true,
  'userId': 'uid-a',
  'username': 'ada_test',
};
final _Json _ready = {
  'state': 'READY',
  'seasonId': '2026-01-12',
  'startsAt': _start,
  'endsAt': _end,
  'leagueTier': 'ASLIYE',
  'groupId': 'group-1',
  'groupSize': 2,
  'ownRank': 2,
  'lp': 3,
  'promotionZone': 'NOT_APPLICABLE',
  'rows': [_row, _own],
};
final _Json _pending = {
  ..._ready,
  'state': 'PENDING_MEMBERSHIP',
  'leagueTier': null,
  'groupId': null,
  'groupSize': null,
  'ownRank': null,
  'lp': null,
  'promotionZone': null,
  'rows': <Object?>[],
};
const _Json _closed = {
  'seasonId': '2026-01-12',
  'startsAt': _start,
  'endsAt': _end,
  'leagueTier': 'SULH',
  'lp': 9,
  'finalRank': 1,
  'transition': 'PROMOTED',
  'nextTier': 'ASLIYE',
  'finalizedAt': _end,
};

LeagueOverview _overview(_Json data) =>
    parseLeagueOverview(data, serverTime: _now);

LeagueHistory _history(_Json item, {Object? cursor}) => parseLeagueHistory({
  'items': [item],
  'nextCursor': cursor,
});

/// Every mutation of [valid] must be refused; so must a missing and an extra
/// field.
void _expectStrict(
  Object? Function(_Json data) parse,
  _Json valid,
  List<_Json> mutations,
) {
  parse(valid);
  for (final data in [
    ...mutations.map((mutation) => {...valid, ...mutation}),
    {...valid, 'extra': 1},
    for (final name in valid.keys) {...valid}..remove(name),
  ]) {
    expect(() => parse(data), throwsFormatException, reason: '$data');
  }
}

void main() {
  test('reads the own group and refuses contradictions', () {
    final overview = _overview(_ready);
    expect(overview.leagueTier, LeagueTier.asliye);
    expect(overview.serverTime, _now);
    expect(overview.season.endsAt, DateTime.utc(2026, 1, 18, 21));
    expect(overview.standing?.groupSize, 2);
    expect(overview.standing?.rows.last.username, 'ada_test');

    _expectStrict(_overview, _ready, [
      {'state': 'CLOSING'},
      {'seasonId': '12.01.2026'},
      {'endsAt': _start},
      {'leagueTier': null},
      {'leagueTier': 'LIG'},
      {'groupId': null},
      {'groupSize': 8},
      {'ownRank': 1},
      {'lp': 4},
      {'promotionZone': 'MAYBE'},
      {
        'rows': [_row],
        'groupSize': 1,
      },
      // The order of the server is never repaired.
      {
        'rows': [_own, _row],
      },
      {
        'rows': [
          _row,
          {..._own, 'isSelf': false},
        ],
      },
      {
        'rows': [
          _row,
          {..._own, 'userId': 'uid-b'},
        ],
      },
      {
        'rows': [
          _row,
          {..._own, 'email': 'x@example.test'},
        ],
      },
      {
        'rows': [
          _row,
          {..._own, 'wins': -1},
        ],
      },
    ]);
    expect(
      () => _overview({
        ..._ready,
        'groupSize': 9,
        'ownRank': 9,
        'rows': [
          for (var rank = 1; rank < 9; rank++)
            {..._row, 'rank': rank, 'userId': 'uid-$rank'},
          {..._own, 'rank': 9},
        ],
      }),
      throwsFormatException,
    );
  });

  // UI-LEAGUE-TC-002
  test('a pending membership has no rank, points or group', () {
    expect(_overview(_pending).standing, isNull);
    expect(_overview(_pending).leagueTier, isNull);
    expect(
      _overview({..._pending, 'leagueTier': 'SULH'}).leagueTier,
      LeagueTier.sulh,
    );
    _expectStrict(_overview, _pending, [
      {'lp': 0},
      {'ownRank': 1},
      {'groupSize': 0},
      {'groupId': 'group-1'},
      {'promotionZone': 'NOT_APPLICABLE'},
      {
        'rows': [_own],
      },
    ]);
  });

  // UI-LEAGUE-TC-013/014
  test('reads closed weeks whose transition fits both leagues', () {
    final page = _history(_closed, cursor: _cursor);
    expect(page.nextCursor, _cursor);
    expect(page.items.single.transition, LeagueTransition.promoted);
    for (final (transition, tier, next) in [
      ('DEMOTED', 'ASLIYE', 'SULH'),
      ('STAYED', 'SULH', 'SULH'),
    ]) {
      final changed = {
        ..._closed,
        'transition': transition,
        'leagueTier': tier,
        'nextTier': next,
      };
      expect(_history(changed).items.single.nextTier, LeagueTier.sulh);
    }
    _expectStrict(_history, _closed, [
      {'transition': 'STAYED'},
      {'transition': 'NONE'},
      {'nextTier': 'YARGITAY'},
      {'finalRank': 0},
      {'finalRank': 9},
      {'lp': -1},
      {'finalizedAt': null},
    ]);
    expect(() => _history(_closed, cursor: 'x'), throwsFormatException);
    expect(
      () => parseLeagueHistory({
        'items': [_closed, _closed],
        'nextCursor': null,
      }),
      throwsFormatException,
    );
  });
}
