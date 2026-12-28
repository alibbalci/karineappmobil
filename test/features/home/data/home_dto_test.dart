import 'dart:async';

import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/firebase/callable_failure.dart';
import 'package:karine_app/features/home/data/mappers/home_mapper.dart';
import 'package:karine_app/features/home/data/models/home_overview_dto.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';

import '../home_fakes.dart';

typedef _Json = Map<String, Object?>;

const _Json _practice = {
  'sessionId': '11111111-1111-4111-8111-111111111111',
  'courseId': 'anayasa-hukuku',
  'topicId': null,
  'actualCount': 5,
  'excludedCount': 0,
  'evaluatedCount': 5,
  'answeredCount': 2,
  'currentIndex': 2,
};
const _Json _course = {
  'courseId': 'anayasa-hukuku',
  'name': 'Anayasa Hukuku',
  'displayOrder': 1,
  'eligibleQuestionCount': 200,
  'distinctAnsweredCount': 50,
  'progressPercent': 25,
};
const _Json _ready = {
  'state': 'READY',
  'leagueTier': 'ASLIYE',
  'seasonId': '2026-12-21',
  'lp': 7,
  'rank': 2,
  'groupSize': 8,
  'promotionZone': 'IN_ZONE',
  'incomingInviteCount': 0,
};
const _Json _pending = {
  'state': 'PENDING_MEMBERSHIP',
  'leagueTier': 'SULH',
  'seasonId': null,
  'lp': null,
  'rank': null,
  'groupSize': null,
  'promotionZone': null,
  'incomingInviteCount': 1,
};
const _Json _overview = {
  'firstName': 'Ada',
  'unreadNotificationCount': 2,
  'activePractice': _practice,
  'courses': [_course],
  'leagueCard': _ready,
};

HomeOverview _parse(_Json json) =>
    homeOverviewToDomain(HomeOverviewDto.fromJson(json));

FirebaseFunctionsException _callableError(String code, Object? details) =>
    FirebaseFunctionsException(message: 'raw', code: code, details: details);

_Json _details(String appCode) => {
  'appCode': appCode,
  'operationId': null,
  'fieldErrors': <Object?, Object?>{},
  'retryAfterSeconds': null,
};

void main() {
  test('reads a ready and a pending overview', () {
    expect(
      _parse(_overview),
      overviewOf(
        unread: 2,
        practice: practiceA,
        courses: const [courseA],
        card: readyCard(),
      ),
    );
    final pending = _parse({
      ..._overview,
      'activePractice': null,
      'courses': const <Object?>[],
      'leagueCard': _pending,
    });
    expect(
      pending,
      overviewOf(
        unread: 2,
        courses: const [],
        card: pendingCard(tier: LeagueTier.sulh, invites: 1),
      ),
    );
    expect(() => pending.courses.add(courseA), throwsUnsupportedError);
  });

  test('knows every tier and zone of the contract', () {
    final tiers = ['SULH', 'ASLIYE', 'ISTINAF', 'YARGITAY', 'GENEL_KURUL'];
    for (final (index, tier) in tiers.indexed) {
      final card = _parse({
        ..._overview,
        'leagueCard': {..._ready, 'leagueTier': tier},
      }).leagueCard;
      expect(card.leagueTier, LeagueTier.values[index]);
    }
    final zones = ['IN_ZONE', 'OUT_OF_ZONE', 'NOT_APPLICABLE'];
    for (final (index, zone) in zones.indexed) {
      final card = _parse({
        ..._overview,
        'leagueCard': {..._ready, 'promotionZone': zone},
      }).leagueCard;
      expect(card.promotionZone, PromotionZone.values[index]);
    }
  });

  test('refuses missing, extra, mistyped and contradictory fields', () {
    final broken = <_Json>[
      {..._overview, 'uid': 'uid-a'},
      {..._overview}..remove('courses'),
      {..._overview, 'firstName': ''},
      {..._overview, 'firstName': null},
      {..._overview, 'unreadNotificationCount': -1},
      {..._overview, 'unreadNotificationCount': '2'},
      {..._overview, 'courses': null},
      {
        ..._overview,
        'courses': [_course, _course],
      },
      for (final change in <_Json>[
        {'courseId': ''},
        {'name': 1},
        {'displayOrder': 1.5},
        {'eligibleQuestionCount': 49},
        {'distinctAnsweredCount': -1},
        {'progressPercent': 101},
        {'progressPercent': -1},
        {'progressPercent': null},
        {'extra': 1},
      ])
        {
          ..._overview,
          'courses': [
            {..._course, ...change},
          ],
        },
      for (final change in <_Json>[
        {'sessionId': ''},
        {'courseId': null},
        {'topicId': ''},
        {'actualCount': 11, 'evaluatedCount': 11},
        {'excludedCount': 1},
        {'excludedCount': 5, 'evaluatedCount': 0, 'answeredCount': 0},
        {'excludedCount': -1, 'evaluatedCount': 6},
        {'answeredCount': 6},
        {'answeredCount': -1},
        {'currentIndex': 5},
        {'currentIndex': -1},
        {'questionRefs': <Object?>[]},
      ])
        {
          ..._overview,
          'activePractice': {..._practice, ...change},
        },
      for (final change in <_Json>[
        {'state': 'CLOSED'},
        {'state': 'PENDING_MEMBERSHIP'},
        {'leagueTier': 'KANUN'},
        {'leagueTier': null},
        {'seasonId': 'week-1'},
        {'seasonId': null},
        {'lp': -1},
        {'lp': null},
        {'rank': 0},
        {'rank': 9},
        {'groupSize': 9},
        {'promotionZone': 'PROMOTED'},
        {'promotionZone': null},
        {'incomingInviteCount': -1},
        {'incomingInviteCount': null},
      ])
        {
          ..._overview,
          'leagueCard': {..._ready, ...change},
        },
      for (final change in <_Json>[
        {'state': 'READY'},
        {'lp': 0},
        {'rank': 1},
        {'leagueTier': 'KANUN'},
        {'seasonId': ''},
      ])
        {
          ..._overview,
          'leagueCard': {..._pending, ...change},
        },
    ];
    for (final json in broken) {
      expect(() => _parse(json), throwsFormatException, reason: '$json');
    }
  });

  test('maps shared errors and a lost connection', () {
    AppErrorCode codeOf(String code, Object? details) =>
        mapCallException(_callableError(code, details)).code;

    expect(
      codeOf('permission-denied', _details('EMAIL_NOT_VERIFIED')),
      AppErrorCode.emailNotVerified,
    );
    expect(
      codeOf('failed-precondition', _details('PROFILE_REQUIRED')),
      AppErrorCode.profileRequired,
    );
    expect(
      codeOf('failed-precondition', _details('UPDATE_REQUIRED')),
      AppErrorCode.updateRequired,
    );
    expect(
      codeOf('failed-precondition', _details('MAINTENANCE')),
      AppErrorCode.maintenance,
    );
    expect(
      codeOf('unavailable', _details('TEMPORARILY_UNAVAILABLE')),
      AppErrorCode.temporarilyUnavailable,
    );
    // Without the backend's details the request never arrived.
    expect(codeOf('unavailable', null), AppErrorCode.networkUnavailable);
    expect(codeOf('unknown', null), AppErrorCode.networkUnavailable);
    expect(codeOf('internal', null), AppErrorCode.unexpected);
    expect(codeOf('deadline-exceeded', null), AppErrorCode.timeout);
    expect(mapCallException(TimeoutException('x')).code, AppErrorCode.timeout);
    expect(
      mapCallException(const FormatException('x')).code,
      AppErrorCode.invalidResponse,
    );
    expect(
      mapCallException(PlatformException(code: 'x')).code,
      AppErrorCode.unexpected,
    );
  });

  test('entities compare every contract field', () {
    final base = overviewOf(practice: practiceA, card: readyCard());
    expect(base, overviewOf(practice: practiceA, card: readyCard()));
    expect(
      base.hashCode,
      overviewOf(practice: practiceA, card: readyCard()).hashCode,
    );
    for (final other in [
      overviewOf(firstName: 'Bora', practice: practiceA, card: readyCard()),
      overviewOf(unread: 1, practice: practiceA, card: readyCard()),
      overviewOf(card: readyCard()),
      overviewOf(practice: practiceA, card: readyCard(invites: 1)),
      overviewOf(
        practice: practiceA,
        card: readyCard(),
        courses: const [courseB, courseA],
      ),
      overviewOf(
        practice: practiceA,
        card: readyCard(),
        courses: const [courseA],
      ),
    ]) {
      expect(base, isNot(other));
    }
    expect(base.courseById(courseB.courseId), courseB);
    expect(base.courseById('missing'), isNull);
  });
}
