import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/app/di/league_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';
import 'package:karine_app/features/league/presentation/controllers/league_controller.dart';
import 'package:karine_app/features/league/presentation/controllers/league_history_controller.dart';

import 'league_fakes.dart';

void main() {
  late FakeLeagueRepository repository;
  late ProviderContainer container;
  late Duration now;

  setUp(() {
    repository = FakeLeagueRepository();
    now = Duration.zero;
    var operations = 0;
    container = ProviderContainer(
      overrides: [
        leagueRepositoryProvider.overrideWithValue(repository),
        operationIdProvider.overrideWithValue(() => 'op-${++operations}'),
        monotonicClockProvider.overrideWithValue(() => now),
      ],
    );
    addTearDown(container.dispose);
  });

  LeagueController controller() =>
      container.read(leagueControllerProvider.notifier);
  LeagueState state() => container.read(leagueControllerProvider);

  // UI-LEAGUE-TC-001/002
  test('asks for a membership only when the server misses one', () async {
    repository.ensured = [Success(leagueOf())];
    await controller().load('uid-a');
    expect(repository.calls, ['overview', 'ensure op-1']);
    expect(state().overview?.standing?.lp, 0);

    repository.overviews = [Success(leagueOf(lp: 3))];
    await controller().load('uid-a');
    expect(repository.count('ensure'), 1);
    expect(state().overview?.standing?.lp, 3);
  });

  test(
    'an unanswered request keeps its ID, a pending answer ends it',
    () async {
      repository.ensured = [
        leagueFailed(AppErrorCode.timeout),
        Success(pendingLeague()),
        Success(leagueOf()),
      ];
      for (var round = 0; round < 3; round++) {
        await controller().enroll('uid-a');
      }
      expect(repository.calls, ['ensure op-1', 'ensure op-1', 'ensure op-2']);
      expect(state().overview?.standing, isNotNull);
    },
  );

  test('shares one running load', () async {
    repository
      ..overviews = [Success(leagueOf())]
      ..gate = Completer();
    final loads = [
      controller().load('uid-a'),
      controller().load('uid-a'),
      controller().enroll('uid-a'),
    ];
    expect(state().isLoading, isTrue);
    repository.gate!.complete();
    await Future.wait(loads);
    expect(repository.calls, ['overview']);
    expect(state().isLoading, isFalse);
  });

  // UI-LEAGUE-TC-012
  test('keeps the known league offline and drops it without access', () async {
    repository.overviews = [
      Success(leagueOf()),
      leagueFailed(AppErrorCode.networkUnavailable),
      leagueFailed(AppErrorCode.accountSuspended),
    ];
    await controller().load('uid-a');
    await controller().load('uid-a');
    expect(state().isOffline, isTrue);
    expect(state().overview, isNotNull);
    await controller().load('uid-a');
    expect(state().isAccessLost, isTrue);
    expect(state().overview, isNull);
  });

  test('a late answer never reaches another account', () async {
    repository
      ..overviews = [Success(leagueOf(lp: 9)), Success(leagueOf(lp: 1))]
      ..gate = Completer();
    final late = controller().load('uid-a');
    final next = controller().load('uid-b');
    expect(state().uid, 'uid-b');
    repository.gate!.complete();
    await Future.wait([late, next]);
    expect(state().overview?.standing?.lp, 1);
    controller().clear();
    expect(state().uid, isNull);
  });

  // UI-LEAGUE-TC-019
  test('the rest of the week follows the server and a steady clock', () async {
    repository.overviews = [Success(leagueOf())];
    now = const Duration(hours: 5);
    await controller().load('uid-a');
    expect(state().remainingAt(now), const Duration(days: 3, hours: 12));
    now += const Duration(days: 3);
    expect(state().remainingAt(now), const Duration(hours: 12));
    now += const Duration(days: 3);
    expect(state().remainingAt(now), Duration.zero);
  });

  // UI-LEAGUE-TC-013
  test('the history pages without repeating a week', () async {
    final provider = leagueHistoryControllerProvider('uid-a');
    final read = container.listen(provider, (_, _) {}).read;
    final history = container.read(provider.notifier);
    LeagueHistory page(List<String> ids, {String? cursor}) => LeagueHistory(
      items: [for (final id in ids) closedWeekOf(seasonId: id)],
      nextCursor: cursor,
    );
    repository.histories = [
      Success(page(['2026-01-05', '2025-12-29'], cursor: 'next')),
      leagueFailed(AppErrorCode.internalError),
      Success(page(['2025-12-29', '2025-12-22'])),
      leagueFailed(AppErrorCode.sessionInvalid),
    ];
    await history.load();
    await history.loadMore();
    expect(read().history?.items, hasLength(2));
    expect(read().failure, isNotNull);
    await Future.wait([history.loadMore(), history.loadMore()]);
    expect(repository.calls, ['history null', 'history next', 'history next']);
    expect(read().history?.items.map((item) => item.season.seasonId), [
      ...['2026-01-05', '2025-12-29', '2025-12-22'],
    ]);
    await history.loadMore();
    expect(repository.count('history'), 3);
    await history.load();
    expect(read().history, isNull);
    expect(read().isAccessLost, isTrue);
  });
}
