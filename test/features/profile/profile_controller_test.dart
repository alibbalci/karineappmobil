import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/app/di/profile_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/profile/presentation/controllers/profile_controller.dart';

import 'profile_fakes.dart';

const _name = (firstName: 'Ada', lastName: 'Yeni');

void main() {
  late FakeProfileRepository repository;
  late ProviderContainer container;

  setUp(() {
    repository = FakeProfileRepository();
    var operations = 0;
    container = ProviderContainer(
      overrides: [
        profileRepositoryProvider.overrideWithValue(repository),
        operationIdProvider.overrideWithValue(() => 'op-${++operations}'),
      ],
    );
    addTearDown(container.dispose);
  });

  ProfileController controller() =>
      container.read(profileControllerProvider.notifier);
  ProfileState state() => container.read(profileControllerProvider);

  test('shares running loads and keeps old values after a failure', () async {
    repository.gate = Completer();
    final loads = [controller().load('uid-a'), controller().load('uid-a')];
    expect(state().overview.isLoading, isTrue);
    repository.gate!.complete();
    await Future.wait(loads);
    expect(repository.calls, ['overview', 'achievements']);
    expect(state().overview.value?.identity.fullName, 'Ada Test');

    repository.overview = profileFailed(AppErrorCode.networkUnavailable);
    await controller().load('uid-a');
    expect(state().overview.value, isNotNull);
    expect(state().overview.isOffline, isTrue);
    expect(state().achievements.failure, isNull);
  });

  // UI-PROFILE-TC-010
  test('badges fail and recover on their own', () async {
    repository.achievements = profileFailed(AppErrorCode.internalError);
    await controller().load('uid-a');
    expect(state().overview.value, isNotNull);
    expect(state().achievements.value, isNull);
    expect(state().achievements.failure, isNotNull);

    repository.achievements = Success(badgesOf());
    await controller().loadAchievements('uid-a');
    expect(state().achievements.value?.badges, hasLength(6));
    expect(repository.count('overview'), 1);
  });

  test('a late answer never reaches another account', () async {
    final late = repository.gate = Completer();
    final first = controller().load('uid-a');
    repository
      ..gate = null
      ..overview = Success(profileOf(firstName: 'Bora'));
    await controller().load('uid-b');
    late.complete();
    await first;
    expect(state().uid, 'uid-b');
    expect(state().overview.value?.identity.firstName, 'Bora');

    final afterClear = repository.gate = Completer();
    final last = controller().load('uid-b');
    controller().clear();
    afterClear.complete();
    await last;
    expect(state().uid, isNull);
    expect(state().overview.value, isNull);
  });

  test('a refusal drops everything private', () async {
    await controller().load('uid-a');
    repository.achievements = profileFailed(AppErrorCode.accountSuspended);
    await controller().loadAchievements('uid-a');
    expect(state().isAccessLost, isTrue);
    expect(state().overview.value, isNull);
    expect(state().achievements.value, isNull);
  });

  group('saving the name', () {
    test('shows the saved name and reads the profile again', () async {
      await controller().loadOverview('uid-a');
      expect(await controller().saveName('uid-a', _name), isTrue);
      expect(state().overview.value?.identity.lastName, 'Yeni');
      expect(state().isSaving, isFalse);
      await pumpEventQueue();
      expect(repository.calls, [
        'overview',
        'update Ada|Yeni op-1',
        'overview',
      ]);
    });

    test('an older profile answer never brings the old name back', () async {
      await controller().loadOverview('uid-a');
      final late = repository.gate = Completer();
      final refresh = controller().loadOverview('uid-a');
      repository.gate = null;
      expect(await controller().saveName('uid-a', _name), isTrue);
      await pumpEventQueue();
      late.complete();
      await refresh;
      expect(state().overview.value?.identity.lastName, 'Yeni');
      expect(state().overview.isLoading, isFalse);
    });

    test('an unknown outcome is retried as the same operation', () async {
      repository.updated = profileFailed(AppErrorCode.timeout);
      expect(await controller().saveName('uid-a', _name), isFalse);
      expect(state().saveFailure?.code, AppErrorCode.timeout);
      repository.updated = null;
      expect(await controller().saveName('uid-a', _name), isTrue);
      expect(state().saveFailure, isNull);
      expect(repository.calls.where((call) => call.startsWith('update')), [
        'update Ada|Yeni op-1',
        'update Ada|Yeni op-1',
      ]);
    });

    test('runs once at a time and stops for a changed account', () async {
      await controller().loadOverview('uid-a');
      repository.gate = Completer();
      final save = controller().saveName('uid-a', _name);
      expect(state().isSaving, isTrue);
      expect(await controller().saveName('uid-a', _name), isFalse);
      controller().clear();
      repository.gate!.complete();
      expect(await save, isFalse);
      expect(state().uid, isNull);
      expect(repository.count('update'), 1);
    });
  });
}
