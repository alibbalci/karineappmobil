import 'dart:async';

import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/usecases/verification_cooldown.dart';

import '../auth_fakes.dart';

void main() {
  late FakeAuthRepository repository;
  late FakeCooldownStore store;
  late DateTime now;

  VerificationCooldown create() =>
      VerificationCooldown(repository, store, () => now);

  setUp(() {
    repository = FakeAuthRepository(current: sessionA);
    store = FakeCooldownStore();
    now = t0;
  });

  Future<int?> remaining(VerificationCooldown cooldown, [String uid = 'a']) =>
      cooldown
          .remainingSeconds(uid)
          .then(
            (result) => switch (result) {
              Success(:final value) => value,
              Failure() => null,
            },
          );

  AppErrorCode? codeOf(Result<Unit> result) => switch (result) {
    Success() => null,
    Failure(:final error) => error.code,
  };

  // SEC-AUTH-TC-009, API-AUTH-TC-014, UI-AUTH-TC-010
  test('blocks at 59 seconds and allows at 60', () async {
    final cooldown = create();
    expect(await remaining(cooldown), 0);
    expect(codeOf(await cooldown.send('a')), isNull);
    expect(store.values, {'a': t0.millisecondsSinceEpoch});
    expect(await remaining(cooldown), 60);

    now = t0.add(const Duration(milliseconds: 58001));
    expect(await remaining(cooldown), 2);
    now = t0.add(const Duration(seconds: 59));
    expect(await remaining(cooldown), 1);
    final refused = await cooldown.send('a');
    expect(codeOf(refused), AppErrorCode.rateLimited);
    expect((refused as Failure<Unit>).error.retryAfterSeconds, 1);
    expect(repository.count('sendEmailVerification'), 1);

    now = t0.add(const Duration(seconds: 60));
    expect(await remaining(cooldown), 0);
    expect(codeOf(await cooldown.send('a')), isNull);
    expect(repository.count('sendEmailVerification'), 2);
  });

  // SEC-AUTH-TC-015
  test('survives a restart and stays separate per account', () async {
    await create().send('a');
    now = t0.add(const Duration(seconds: 30));

    final reopened = create();
    expect(await remaining(reopened), 30);
    expect(await remaining(reopened, 'b'), 0);
    expect(codeOf(await reopened.send('a')), AppErrorCode.rateLimited);
  });

  // API-AUTH-TC-015, UI-AUTH-TC-011
  test('a failed mail starts no wait', () async {
    repository.mailResult = failed(AppErrorCode.networkUnavailable);
    final cooldown = create();
    expect(codeOf(await cooldown.send('a')), AppErrorCode.networkUnavailable);
    expect(store.values, isEmpty);
    expect(await remaining(cooldown), 0);
  });

  test('two sends at once reach the provider once', () async {
    final cooldown = create();
    repository.gate = Completer();
    final first = cooldown.send('a');
    expect(codeOf(await cooldown.send('a')), AppErrorCode.operationConflict);
    repository.gate!.complete();
    expect(codeOf(await first), isNull);
    expect(repository.count('sendEmailVerification'), 1);
  });

  test('a clock moved back restarts the wait', () async {
    await create().send('a');
    now = t0.subtract(const Duration(hours: 1));
    final cooldown = create();
    expect(await remaining(cooldown), 60);
    expect(store.values['a'], now.millisecondsSinceEpoch);
    now = now.add(const Duration(seconds: 60));
    expect(await remaining(cooldown), 0);

    await cooldown.send('a');
    now = now.subtract(const Duration(seconds: 5));
    store.failsWrite = true;
    expect(await remaining(cooldown), isNull);
  });

  test('a storage problem blocks sending instead of guessing', () async {
    store.failsRead = true;
    final blocked = create();
    expect(await remaining(blocked), isNull);
    expect(codeOf(await blocked.send('a')), AppErrorCode.storageUnavailable);
    expect(repository.calls, isEmpty);

    store
      ..failsRead = false
      ..failsWrite = true;
    final cooldown = create();
    expect(codeOf(await cooldown.send('a')), AppErrorCode.storageUnavailable);
    // The mail did leave, so the wait still counts.
    expect(await remaining(cooldown), 60);
  });
}
