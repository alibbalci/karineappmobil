import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/config/client_build.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/app_config.dart';
import 'package:karine_app/features/auth/domain/entities/auth_session.dart';
import 'package:karine_app/features/auth/domain/entities/registration_input.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/auth/domain/usecases/auth_actions.dart';
import 'package:karine_app/features/auth/domain/usecases/resolve_access.dart';

import '../auth_fakes.dart';

const _build = ClientBuild(platform: ClientPlatform.android, buildNumber: 1);

AccessStatus _statusOf({
  String expectedUid = 'uid-a',
  Result<AuthSession> identity = const Success(sessionA),
  Result<SessionAccess>? access,
  Result<AppConfig>? config,
  ClientBuild build = _build,
}) => resolveAccess(
  expectedUid: expectedUid,
  identity: identity,
  access: access,
  config: config,
  build: build,
).status;

void main() {
  final ready = accessOf(SessionState.ready);

  // TC-AUTH-001/003, SEC-AUTH-TC-007/008
  test('every server state has its own decision', () {
    const expected = {
      SessionState.profileRequired: AccessStatus.profileRequired,
      SessionState.emailVerificationRequired:
          AccessStatus.emailVerificationRequired,
      SessionState.accountSuspended: AccessStatus.accountSuspended,
      SessionState.accountDeleting: AccessStatus.accountDeleting,
      SessionState.roleNotAllowed: AccessStatus.roleNotAllowed,
      SessionState.ready: AccessStatus.ready,
    };
    expect(expected.keys, unorderedEquals(SessionState.values));
    for (final MapEntry(key: state, value: status) in expected.entries) {
      expect(_statusOf(access: accessOf(state), config: configOf()), status);
    }
  });

  // SEC-AUTH-TC-012
  test('account restrictions win over update and maintenance', () {
    final closed = configOf(minimumBuild: 2, maintenance: true);
    expect(
      _statusOf(
        access: accessOf(SessionState.accountSuspended),
        config: closed,
      ),
      AccessStatus.accountSuspended,
    );
    expect(
      _statusOf(access: ready, config: closed),
      AccessStatus.updateRequired,
    );
    expect(
      _statusOf(access: ready, config: configOf(maintenance: true)),
      AccessStatus.maintenance,
    );
  });

  test('the minimum build is compared per platform', () {
    final config = Success(
      AppConfig(
        androidMinBuild: 1,
        iosMinBuild: 2,
        maintenanceEnabled: false,
        maintenanceMessage: null,
        configVersion: 1,
        updatedAt: t0,
      ),
    );
    const ios = ClientBuild(platform: ClientPlatform.ios, buildNumber: 1);
    expect(_statusOf(access: ready, config: config), AccessStatus.ready);
    expect(
      _statusOf(access: ready, config: config, build: ios),
      AccessStatus.updateRequired,
    );
  });

  test('maintenance keeps its verified message', () {
    final decision = resolveAccess(
      expectedUid: 'uid-a',
      identity: const Success(sessionA),
      access: ready,
      config: configOf(maintenance: true, message: 'Kısa bakım'),
      build: _build,
    );
    expect(decision.maintenanceMessage, 'Kısa bakım');
    expect(decision.session, sessionA);
  });

  // SEC-AUTH-TC-014, TC-AUTH-016
  test('missing or failed answers never open Home', () {
    expect(_statusOf(), AccessStatus.unavailable);
    expect(_statusOf(access: ready), AccessStatus.configUnavailable);
    for (final code in [
      AppErrorCode.invalidResponse,
      AppErrorCode.networkUnavailable,
    ]) {
      expect(
        _statusOf(access: ready, config: failed(code)),
        AccessStatus.configUnavailable,
      );
    }
    expect(
      _statusOf(expectedUid: 'uid-b', access: ready, config: configOf()),
      AccessStatus.unavailable,
    );
  });

  // SEC-AUTH-TC-008, TC-AUTH-017
  test('a refused session differs from an unreachable server', () {
    const expected = {
      AppErrorCode.authRequired: AccessStatus.signedOut,
      AppErrorCode.sessionInvalid: AccessStatus.signedOut,
      AppErrorCode.accountSuspended: AccessStatus.accountSuspended,
      AppErrorCode.accountDeleting: AccessStatus.accountDeleting,
      AppErrorCode.roleNotAllowed: AccessStatus.roleNotAllowed,
      AppErrorCode.accessDenied: AccessStatus.roleNotAllowed,
      AppErrorCode.invalidContractVersion: AccessStatus.updateRequired,
      AppErrorCode.networkUnavailable: AccessStatus.offline,
      AppErrorCode.timeout: AccessStatus.offline,
      AppErrorCode.internalError: AccessStatus.unavailable,
      AppErrorCode.unexpected: AccessStatus.unavailable,
    };
    for (final MapEntry(key: code, value: status) in expected.entries) {
      expect(_statusOf(identity: failed(code)), status, reason: code.name);
      expect(_statusOf(access: failed(code)), status, reason: code.name);
    }
  });

  test('checks run in order and stop at the first obstacle', () async {
    final repository = FakeAuthRepository(current: sessionA);
    final refresh = RefreshAccess(repository, _build);

    expect((await refresh('uid-a')).status, AccessStatus.profileRequired);
    expect(repository.calls, ['refreshIdentity', 'getSessionState']);

    repository
      ..calls.clear()
      ..access = ready;
    expect((await refresh('uid-a')).status, AccessStatus.ready);
    expect(repository.calls, [
      'refreshIdentity',
      'getSessionState',
      'getAppConfig',
    ]);

    repository.calls.clear();
    expect((await refresh('uid-b')).status, AccessStatus.unavailable);
    expect(repository.calls, ['refreshIdentity']);
  });

  test('invalid credentials never reach the provider', () async {
    final repository = FakeAuthRepository();
    for (final result in [
      await SignIn(repository)('ali', 'x'),
      await SignIn(repository)('ali@example.com', ''),
      await SignUp(repository)('ali@example.com', 'short'),
      await RequestPasswordReset(repository)('ali@example'),
    ]) {
      expect(result, isA<Failure<Object>>());
    }
    expect(repository.calls, isEmpty);
  });

  // API-AUTH-TC-003
  test('only an unchanged profile request keeps its operation', () async {
    final repository = FakeAuthRepository();
    var next = 0;
    final create = CreateProfile(repository, () => 'operation-${++next}');
    const changed = RegistrationInput(
      firstName: 'Ada',
      lastName: 'Test',
      username: 'karine_test_002',
    );
    await create('uid-a', inputA);
    await create('uid-a', inputA);
    await create('uid-a', changed);
    await create('uid-b', changed);
    expect(
      [for (final (_, operation) in repository.profileRequests) operation],
      ['operation-1', 'operation-1', 'operation-2', 'operation-3'],
    );
  });

  test('entities compare by every value', () {
    expect(ready, isNot(accessOf(SessionState.accountSuspended)));
    final (first, second) = (
      (configOf() as Success<AppConfig>).value,
      (configOf() as Success<AppConfig>).value,
    );
    expect(first, second);
    expect(first.hashCode, second.hashCode);
    final (one, two) = (
      (ready as Success<SessionAccess>).value,
      (accessOf(SessionState.ready) as Success<SessionAccess>).value,
    );
    expect(one, two);
    expect(one.hashCode, two.hashCode);
    expect(
      const AuthSession(uid: 'uid-a', email: 'a@b.test', emailVerified: false),
      isNot(sessionA),
    );
    expect({sessionA}, contains(sessionA));
  });
}
