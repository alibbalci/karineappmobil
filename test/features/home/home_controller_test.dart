import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/app/di/home_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';
import 'package:karine_app/features/home/presentation/controllers/home_controller.dart';

import 'home_fakes.dart';

Failure<HomeOverview> _failed(AppErrorCode code) => Failure(AppFailure(code));

void main() {
  late FakeHomeRepository repository;
  late ProviderContainer container;

  setUp(() {
    repository = FakeHomeRepository();
    container = ProviderContainer(
      overrides: [homeRepositoryProvider.overrideWithValue(repository)],
    );
    addTearDown(container.dispose);
  });

  HomeController controller() =>
      container.read(homeControllerProvider.notifier);
  HomeState state() => container.read(homeControllerProvider);

  test('asks nothing before an account is known', () async {
    expect(state().overview, isNull);
    await controller().refresh();
    expect(repository.calls, 0);
  });

  // UI-HOME-TC-011
  test('shares one running load', () async {
    final gate = repository.gate = Completer();
    final loads = [
      controller().load('uid-a'),
      controller().load('uid-a'),
      controller().refresh(),
    ];
    expect(state().isLoading, isTrue);
    expect(state().overview, isNull);
    gate.complete(repository.result);
    await Future.wait(loads);
    expect(repository.calls, 1);
    expect(state().overview, overviewOf());
    expect(state().isLoading, isFalse);
  });

  // UI-HOME-TC-015, TC-HOME-018
  test('keeps the last summary while refreshing and after an error', () async {
    await controller().load('uid-a');
    final gate = repository.gate = Completer();
    final refresh = controller().refresh();
    expect(state().isLoading, isTrue);
    expect(state().overview, overviewOf());
    gate.complete(_failed(AppErrorCode.internalError));
    await refresh;
    expect(state().overview, overviewOf());
    expect(state().failure?.code, AppErrorCode.internalError);
    expect(state().isOffline, isFalse);

    repository
      ..gate = null
      ..result = Success(overviewOf(unread: 3));
    await controller().refresh();
    expect(state().overview?.unreadNotificationCount, 3);
    expect(state().failure, isNull);
  });

  test('takes over a newer unread count of the same account', () async {
    await controller().load('uid-a');
    controller().applyUnreadCount('uid-a', 7);
    expect(state().overview?.unreadNotificationCount, 7);
    controller().applyUnreadCount('uid-b', 1);
    expect(state().overview?.unreadNotificationCount, 7);

    // A summary that was asked for before the change must not undo it.
    final gate = repository.gate = Completer();
    final refresh = controller().refresh();
    controller().applyUnreadCount('uid-a', 6);
    gate.complete(Success(overviewOf(unread: 7)));
    await refresh;
    expect(state().overview?.unreadNotificationCount, 6);
    repository.gate = null;
    repository.result = Success(overviewOf(unread: 2));
    await controller().refresh();
    expect(state().overview?.unreadNotificationCount, 2);
  });

  // UI-HOME-TC-012, TC-HOME-021/023
  test('invents nothing without a connection', () async {
    repository.result = _failed(AppErrorCode.networkUnavailable);
    await controller().load('uid-a');
    expect(state().isOffline, isTrue);
    expect(state().overview, isNull);
  });

  test(
    'drops the late answer of another account or a signed-out one',
    () async {
      final late = repository.gate = Completer();
      final oldLoad = controller().load('uid-a');
      repository
        ..gate = null
        ..result = Success(overviewOf(firstName: 'Bora'));
      await controller().load('uid-b');
      late.complete(Success(overviewOf(firstName: 'Ada')));
      await oldLoad;
      expect(state().uid, 'uid-b');
      expect(state().overview?.firstName, 'Bora');

      final afterSignOut = repository.gate = Completer();
      final load = controller().refresh();
      controller().clear();
      afterSignOut.complete(repository.result);
      await load;
      expect(state().uid, isNull);
      expect(state().overview, isNull);
      expect(state().isLoading, isFalse);
    },
  );

  test('never shows one account the summary of another', () async {
    await controller().load('uid-a');
    repository.gate = Completer();
    unawaited(controller().load('uid-b'));
    expect(state().uid, 'uid-b');
    expect(state().overview, isNull);
  });

  test('a refused account loses its summary', () async {
    for (final code in [
      AppErrorCode.authRequired,
      AppErrorCode.sessionInvalid,
      AppErrorCode.emailNotVerified,
      AppErrorCode.accountSuspended,
      AppErrorCode.accountDeleting,
      AppErrorCode.roleNotAllowed,
      AppErrorCode.profileRequired,
      AppErrorCode.updateRequired,
      AppErrorCode.maintenance,
    ]) {
      repository.result = Success(overviewOf());
      await controller().load('uid-a');
      repository.result = _failed(code);
      await controller().refresh();
      expect(state().isAccessLost, isTrue, reason: '$code');
      expect(state().overview, isNull, reason: '$code');
    }
  });

  test('ignores an answer after disposal', () async {
    final gate = repository.gate = Completer();
    final load = controller().load('uid-a');
    container.dispose();
    gate.complete(repository.result);
    await load;
  });
}
