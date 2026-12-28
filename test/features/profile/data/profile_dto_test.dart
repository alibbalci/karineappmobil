import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/config/player_title.dart';
import 'package:karine_app/features/profile/data/mappers/profile_mapper.dart';
import 'package:karine_app/features/profile/domain/entities/achievements.dart';

typedef _Json = Map<String, Object?>;

const _Json _profile = {
  'firstName': 'Ada',
  'lastName': 'Test',
  'username': 'ada_test',
  'email': 'karine_test_001@example.test',
  'avatarPath': null,
  'leagueTier': 'ASLIYE',
  'title': 'AVUKAT',
  'membershipPlan': 'FREE',
};
const _Json _answers = {
  'correctCount': 3,
  'wrongCount': 1,
  'blankCount': 1,
  'totalCount': 5,
  'accuracyPercent': 60,
};
const _Json _practice = {
  ..._answers,
  'completedSessionCount': 1,
  'abandonedSessionCount': 2,
};
const _Json _noDuels = {
  'wins': 0,
  'draws': 0,
  'losses': 0,
  'forfeitWins': 0,
  'forfeitLosses': 0,
  'totalCount': 0,
  'winRatePercent': null,
};
const _Json _duels = {
  'wins': 2,
  'draws': 1,
  'losses': 1,
  'forfeitWins': 1,
  'forfeitLosses': 0,
  'totalCount': 4,
  'winRatePercent': 50,
};
const _Json _title = {
  'distinctCorrectCount': 120,
  'currentTitle': 'AVUKAT',
  'nextTitle': 'KIDEMLI_AVUKAT',
  'nextThreshold': 500,
  'remainingDistinctCorrect': 380,
};
const _Json _highest = {
  'distinctCorrectCount': 1200,
  'currentTitle': 'HAKIM',
  'nextTitle': null,
  'nextThreshold': null,
  'remainingDistinctCorrect': null,
};
const _Json _course = {
  'courseId': 'anayasa-hukuku',
  'name': 'Anayasa Hukuku',
  'isActive': false,
  ..._answers,
};
const _Json _streak = {'currentDays': 2, 'lastActivityDayKey': '2026-01-15'};
const _Json _overview = {
  'profile': _profile,
  'practice': _practice,
  'friendly': _noDuels,
  'ranked': _duels,
  'streak': _streak,
  'titleProgress': _title,
  'coursePerformance': [_course],
};
const _Json _badge = {
  'badgeId': 'PRECEDENT',
  'name': 'Emsal Karar',
  'description': 'Bir düelloda 5/5 yap.',
  'earned': false,
  'awardedAt': null,
  'progressValue': 4,
  'targetValue': 5,
  'progressPercent': 80,
};
final _Json _earned = {
  ..._badge,
  'earned': true,
  'awardedAt': '2026-01-15T09:00:00.000Z',
  'progressValue': 5,
  'progressPercent': 100,
};

_Json _badges(_Json first) => {
  'titleProgress': _title,
  'badges': [
    first,
    for (final code in BadgeCode.values)
      if (code.wireName != 'PRECEDENT') {..._badge, 'badgeId': code.wireName},
  ],
};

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
  test('reads the own profile', () {
    final overview = parseProfileOverview(_overview);
    expect(overview.identity.fullName, 'Ada Test');
    expect(overview.identity.leagueTier, LeagueTier.asliye);
    expect(overview.identity.title, PlayerTitle.lawyer);
    expect(overview.practice.accuracyPercent, 60);
    expect(overview.completedSessions, 1);
    expect(overview.abandonedSessions, 2);
    expect(overview.friendly.winRatePercent, isNull);
    expect(overview.ranked.total, 4);
    expect(overview.streakDays, 2);
    expect(overview.lastActivityDay, DateTime.utc(2026, 1, 15));
    expect(overview.titleProgress.remaining, 380);
    expect(overview.courses.single.isActive, isFalse);
    expect(overview.courseNameOf('anayasa-hukuku'), 'Anayasa Hukuku');
    expect(overview.courseNameOf('other'), isNull);
  });

  test('refuses an incomplete or contradicting profile', () {
    _expectStrict(parseProfileOverview, _overview, [
      {'coursePerformance': null},
      {
        'coursePerformance': [_course, _course],
      },
      // The two sources of the title must agree.
      {'titleProgress': _highest},
    ]);
    _Json part(String name, _Json data) => {..._overview, name: data};
    _expectStrict(
      (data) => parseProfileOverview(part('profile', data)),
      _profile,
      [
        {'firstName': ''},
        {'email': null},
        {'avatarPath': 1},
        {'leagueTier': 'LIG'},
        {'title': 'SAVCI'},
        {'membershipPlan': 'PREMIUM'},
      ],
    );
    _expectStrict(
      (data) => parseProfileOverview(part('practice', data)),
      _practice,
      [
        {'correctCount': -1},
        {'totalCount': 6},
        {'accuracyPercent': 60.5},
        {'accuracyPercent': 101},
        // No rate with answers, and none without.
        {'accuracyPercent': null},
        {'completedSessionCount': '1'},
      ],
    );
    _expectStrict(
      (data) => parseProfileOverview(part('ranked', data)),
      _duels,
      [
        {'forfeitWins': 3},
        {'forfeitLosses': 2},
        {'totalCount': 3},
        {'winRatePercent': null},
      ],
    );
    _expectStrict(
      (data) => parseProfileOverview(part('friendly', data)),
      _noDuels,
      [
        {'winRatePercent': 0},
      ],
    );
    _expectStrict(
      (data) => parseProfileOverview(part('streak', data)),
      _streak,
      [
        {'currentDays': null},
        {'lastActivityDayKey': '15.01.2026'},
        {'lastActivityDayKey': '2026-02-30'},
      ],
    );
    _expectStrict(
      (data) => parseProfileOverview(part('titleProgress', data)),
      _title,
      [
        {'nextTitle': null},
        {'nextTitle': 'HAKIM', 'nextThreshold': 1000},
        {'nextThreshold': 400},
        {'remainingDistinctCorrect': null},
      ],
    );
    _expectStrict(
      (data) => parseProfileOverview({
        ..._overview,
        'coursePerformance': [data],
      }),
      _course,
      [
        {'courseId': ''},
        {'isActive': null},
        {'totalCount': 4},
      ],
    );
  });

  test('the highest title has no next step', () {
    final overview = parseProfileOverview({
      ..._overview,
      'profile': {..._profile, 'title': 'HAKIM'},
      'titleProgress': _highest,
    });
    expect(overview.titleProgress.next, isNull);
    expect(overview.titleProgress.remaining, isNull);
  });

  test('reads all six badges and refuses contradictions', () {
    final achievements = parseAchievements(_badges(_earned));
    expect(achievements.badges, hasLength(6));
    expect(achievements.badges.first.code, BadgeCode.precedent);
    expect(achievements.badges.first.awardedAt, DateTime.utc(2026, 1, 15, 9));
    expect(achievements.badges.last.isEarned, isFalse);

    _expectStrict((data) => parseAchievements(_badges(data)), _badge, [
      {'badgeId': 'LEVEL_10'},
      {'badgeId': 'FIRST_FILE'},
      {'earned': true},
      {'awardedAt': '2026-01-15T09:00:00.000Z'},
      {'progressValue': 6},
      {'targetValue': 0},
      {'progressPercent': null},
    ]);
    _expectStrict((data) => parseAchievements(_badges(data)), _earned, [
      {'progressPercent': 80},
    ]);
    _expectStrict(parseAchievements, _badges(_badge), [
      {'badges': <Object?>[]},
      {
        'badges': [_badge],
      },
    ]);
  });

  test('reads the saved name', () {
    const saved = {
      'firstName': 'Ada',
      'lastName': 'Yeni',
      'updatedAt': '2026-01-15T09:00:00.000Z',
    };
    expect(parseProfileName(saved), (firstName: 'Ada', lastName: 'Yeni'));
    _expectStrict(parseProfileName, saved, [
      {'lastName': ''},
      {'updatedAt': 1},
    ]);
  });
}
