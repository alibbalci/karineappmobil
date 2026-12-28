import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/app/app.dart';
import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/app/di/duel_providers.dart';
import 'package:karine_app/app/di/home_providers.dart';
import 'package:karine_app/app/di/league_providers.dart';
import 'package:karine_app/app/di/notifications_providers.dart';
import 'package:karine_app/app/di/practice_providers.dart';
import 'package:karine_app/app/di/profile_providers.dart';
import 'package:karine_app/app/routing/app_router.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/app_config.dart';
import 'package:karine_app/features/auth/domain/entities/auth_session.dart';
import 'package:karine_app/features/auth/domain/entities/registration_input.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/auth/domain/repositories/auth_repository.dart';
import 'package:karine_app/features/auth/domain/usecases/verification_cooldown.dart';

import '../duel/duel_fakes.dart';
import '../home/home_fakes.dart';
import '../league/league_fakes.dart';
import '../notifications/notification_fakes.dart';
import '../practice/practice_fakes.dart';
import '../profile/profile_fakes.dart';

/// The fixed test time T0 of PDD-08 3.1.
final t0 = DateTime.utc(2026, 1, 15, 9);

const sessionA = AuthSession(
  uid: 'uid-a',
  email: 'karine_test_001@example.test',
  emailVerified: false,
);

const inputA = RegistrationInput(
  firstName: 'Ada',
  lastName: 'Test',
  username: 'karine_test_001',
);

Result<T> failed<T>(
  AppErrorCode code, {
  Map<String, String> fields = const {},
}) => Failure(AppFailure(code, fieldErrors: fields));

Result<SessionAccess> accessOf(SessionState state) => Success(
  SessionAccess(
    state: state,
    profileComplete: state != SessionState.profileRequired,
    emailVerified: state == SessionState.ready,
  ),
);

Result<AppConfig> configOf({
  int minimumBuild = 1,
  bool maintenance = false,
  String? message,
}) => Success(
  AppConfig(
    androidMinBuild: minimumBuild,
    iosMinBuild: minimumBuild,
    maintenanceEnabled: maintenance,
    maintenanceMessage: message,
    configVersion: 1,
    updatedAt: t0,
  ),
);

final class FakeCooldownStore implements VerificationCooldownStore {
  final Map<String, int> values = {};
  bool failsRead = false;
  bool failsWrite = false;

  @override
  Future<Result<int?>> read(String uid) async => failsRead
      ? failed(AppErrorCode.storageUnavailable)
      : Success(values[uid]);

  @override
  Future<Result<Unit>> write(String uid, int utcEpochMillis) async {
    if (failsWrite) {
      return failed(AppErrorCode.storageUnavailable);
    }
    values[uid] = utcEpochMillis;
    return const Success(Unit.value);
  }
}

/// A scripted provider and backend; [calls] records every request by name.
final class FakeAuthRepository implements AuthRepository {
  FakeAuthRepository({this.current});

  final _events = StreamController<Result<AuthSession?>>.broadcast();
  final List<String> calls = [];
  final List<(RegistrationInput, String)> profileRequests = [];

  AuthSession? current;
  Result<Unit> signInResult = const Success(Unit.value);
  Result<Unit> signUpResult = const Success(Unit.value);
  Result<Unit> profileResult = const Success(Unit.value);
  Result<Unit> mailResult = const Success(Unit.value);
  Result<Unit> resetResult = const Success(Unit.value);
  Result<Unit> signOutResult = const Success(Unit.value);
  Result<AuthSession>? identityResult;
  Result<SessionAccess> access = accessOf(SessionState.profileRequired);
  Result<AppConfig> config = configOf();

  /// Holds back every answer until it completes, when set.
  Completer<void>? gate;

  int count(String call) => calls.where((name) => name == call).length;

  void emit(Result<AuthSession?> event) => _events.add(event);

  Future<void> _record(String call) async {
    calls.add(call);
    await gate?.future;
  }

  Result<AuthSession> _enter(Result<Unit> result, String email) {
    switch (result) {
      case Failure(:final error):
        return Failure(error);
      case Success():
        final session = AuthSession(
          uid: sessionA.uid,
          email: email,
          emailVerified: false,
        );
        current = session;
        // The SDK reports the account before the caller gets its answer.
        emit(Success(session));
        return Success(session);
    }
  }

  @override
  Stream<Result<AuthSession?>> watchAuth() async* {
    yield Success(current);
    yield* _events.stream;
  }

  @override
  Future<Result<AuthSession>> signIn(String email, String password) async {
    await _record('signIn');
    return _enter(signInResult, email);
  }

  @override
  Future<Result<AuthSession>> signUp(String email, String password) async {
    await _record('signUp');
    return _enter(signUpResult, email);
  }

  @override
  Future<Result<Unit>> createUserProfile(
    RegistrationInput input,
    String operationId,
  ) async {
    profileRequests.add((input, operationId));
    await _record('createUserProfile');
    if (profileResult is Success<Unit>) {
      access = accessOf(SessionState.emailVerificationRequired);
    }
    return profileResult;
  }

  @override
  Future<Result<SessionAccess>> getSessionState() async {
    await _record('getSessionState');
    return access;
  }

  @override
  Future<Result<AuthSession>> refreshIdentity() async {
    await _record('refreshIdentity');
    final session = current;
    return identityResult ??
        (session == null
            ? failed(AppErrorCode.sessionInvalid)
            : Success(session));
  }

  @override
  Future<Result<Unit>> sendEmailVerification() async {
    await _record('sendEmailVerification');
    return mailResult;
  }

  @override
  Future<Result<Unit>> sendPasswordReset(String email) async {
    await _record('sendPasswordReset');
    return resetResult;
  }

  @override
  Future<Result<AppConfig>> getAppConfig() async {
    await _record('getAppConfig');
    return config;
  }

  @override
  Future<Result<Unit>> signOut() async {
    await _record('signOut');
    if (signOutResult is Success<Unit>) {
      current = null;
      emit(const Success(null));
    }
    return signOutResult;
  }
}

/// The real app on fake ports, a manual clock and a fixed UUID sequence.
final class AppHarness {
  AppHarness({AuthSession? signedIn, FakeCooldownStore? store})
    : repository = FakeAuthRepository(current: signedIn),
      store = store ?? FakeCooldownStore();

  final FakeAuthRepository repository;
  final FakeCooldownStore store;
  final home = FakeHomeRepository();
  final practice = FakePracticeRepository();
  final duel = FakeDuelRepository();
  final league = FakeLeagueRepository();
  final profile = FakeProfileRepository();
  final notifications = FakeNotificationRepository();
  DateTime now = t0;
  int _operations = 0;

  static String operationId(int index) =>
      '00000000-0000-4000-8000-${'$index'.padLeft(12, '0')}';

  Future<void> pump(
    WidgetTester tester, {
    Size size = const Size(390, 844),
    double textScale = 1,
    bool settles = true,
  }) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = size;
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    final started = tester.binding.clock.now();
    await tester.pumpWidget(
      ProviderScope(
        key: UniqueKey(),
        overrides: [
          authRepositoryProvider.overrideWithValue(repository),
          homeRepositoryProvider.overrideWithValue(home),
          practiceRepositoryProvider.overrideWithValue(practice),
          duelRepositoryProvider.overrideWithValue(duel),
          leagueRepositoryProvider.overrideWithValue(league),
          profileRepositoryProvider.overrideWithValue(profile),
          notificationRepositoryProvider.overrideWithValue(notifications),
          verificationCooldownStoreProvider.overrideWithValue(store),
          clockProvider.overrideWithValue(() => now),
          // Runs with the frames of the test and never with the wall clock.
          monotonicClockProvider.overrideWithValue(
            () => tester.binding.clock.now().difference(started),
          ),
          operationIdProvider.overrideWithValue(
            () => operationId(++_operations),
          ),
        ],
        child: const KarineApp(),
      ),
    );
    if (settles) {
      await settle(tester);
    }
  }

  static GoRouter router(WidgetTester tester) =>
      ProviderScope.containerOf(tester.element(find.byType(KarineApp)))
          .read(appRouterProvider);

  static String location(WidgetTester tester) =>
      router(tester).routeInformationProvider.value.uri.toString();
}

/// Settles pages and answers; bounded because the cooldown timer repeats.
Future<void> settle(WidgetTester tester) => tester.pumpAndSettle(
  const Duration(milliseconds: 100),
  EnginePhase.sendSemanticsUpdate,
  const Duration(seconds: 5),
);

Future<void> tapText(WidgetTester tester, String text) =>
    tapOn(tester, find.text(text));

Future<void> tapOn(WidgetTester tester, Finder finder) async {
  await tester.ensureVisible(finder);
  await settle(tester);
  await tester.tap(finder);
  await settle(tester);
}

/// Presses "Oturumu kapat" on the page and then in the question about it.
Future<void> signOutFromPage(WidgetTester tester) async {
  await tapText(tester, 'Oturumu kapat');
  await tapOn(
    tester,
    find.descendant(
      of: find.byType(AlertDialog),
      matching: find.text('Oturumu kapat'),
    ),
  );
}
