import 'dart:async';

import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/features/auth/data/mappers/auth_failure_mapper.dart';
import 'package:karine_app/features/auth/data/mappers/auth_mapper.dart';
import 'package:karine_app/features/auth/data/models/auth_dto.dart';
import 'package:karine_app/features/auth/data/models/callable_envelope.dart';
import 'package:karine_app/features/auth/domain/entities/app_config.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';

import '../auth_fakes.dart';

const _operation = '00000000-0000-4000-8000-000000000001';

Map<Object?, Object?> _response([Map<String, Object?> changes = const {}]) => {
  'contractVersion': 1,
  'operationId': _operation,
  'serverTime': '2026-01-15T09:00:00.000Z',
  'data': <Object?, Object?>{'state': 'READY'},
  ...changes,
};

FirebaseFunctionsException _callableError(String code, Object? details) =>
    FirebaseFunctionsException(
      message: 'raw provider text',
      code: code,
      details: details,
    );

Map<Object?, Object?> _details([Map<String, Object?> changes = const {}]) => {
  'appCode': 'INVALID_INPUT',
  'operationId': _operation,
  'fieldErrors': <Object?, Object?>{},
  'retryAfterSeconds': null,
  ...changes,
};

void main() {
  // API-AUTH-TC-006
  test('the request carries exactly the contract fields', () {
    expect(
      callableRequest(
        operationId: _operation,
        client: const ClientBuild(platform: ClientPlatform.ios, buildNumber: 1),
        payload: profilePayload(inputA),
      ),
      {
        'contractVersion': 1,
        'operationId': _operation,
        'client': {'platform': 'IOS', 'buildNumber': 1},
        'payload': {
          'firstName': 'Ada',
          'lastName': 'Test',
          'username': 'karine_test_001',
        },
      },
    );
  });

  test('only the matching success envelope is accepted', () {
    expect(parseCallableData(_response(), operationId: _operation), {
      'state': 'READY',
    });
    for (final response in <Object?>[
      null,
      'READY',
      _response({'contractVersion': 2}),
      _response({'operationId': null}),
      _response({'serverTime': '2026-01-15T09:00:00Z'}),
      _response({'serverTime': '2026-02-31T09:00:00.000Z'}),
      _response({'data': null}),
      _response({'extra': 1}),
      _response()..remove('serverTime'),
      _response({
        'data': {1: 2},
      }),
    ]) {
      expect(
        () => parseCallableData(response, operationId: _operation),
        throwsFormatException,
        reason: '$response',
      );
    }
  });

  // API-AUTH-TC-007
  test('session states must be known and free of contradiction', () {
    SessionState parse(String state, bool complete, bool verified) =>
        sessionAccessToDomain(
          SessionAccessDto.fromJson({
            'state': state,
            'profileComplete': complete,
            'emailVerified': verified,
          }),
        ).state;

    expect(parse('READY', true, true), SessionState.ready);
    expect(
      parse('PROFILE_REQUIRED', false, true),
      SessionState.profileRequired,
    );
    expect(
      parse('EMAIL_VERIFICATION_REQUIRED', true, false),
      SessionState.emailVerificationRequired,
    );
    expect(
      parse('ACCOUNT_SUSPENDED', true, true),
      SessionState.accountSuspended,
    );
    expect(
      parse('ACCOUNT_DELETING', false, false),
      SessionState.accountDeleting,
    );
    expect(parse('ROLE_NOT_ALLOWED', true, true), SessionState.roleNotAllowed);
    for (final (state, complete, verified) in [
      ('READY', true, false),
      ('READY', false, true),
      ('PROFILE_REQUIRED', true, true),
      ('EMAIL_VERIFICATION_REQUIRED', true, true),
      ('ready', true, true),
      ('OWNER', true, true),
    ]) {
      expect(() => parse(state, complete, verified), throwsFormatException);
    }
    expect(
      () => SessionAccessDto.fromJson(const {
        'state': 'READY',
        'profileComplete': 'true',
        'emailVerified': true,
      }),
      throwsFormatException,
    );
  });

  test('profile results must be known', () {
    ProfileCreationDto.fromJson(const {
      'profileStatus': 'ALREADY_CREATED',
      'nextState': 'READY',
    });
    for (final (status, next) in [
      ('CREATED', 'ACCOUNT_DELETING'),
      ('UPDATED', 'READY'),
      (null, null),
    ]) {
      expect(
        () => ProfileCreationDto.fromJson({
          'profileStatus': status,
          'nextState': next,
        }),
        throwsFormatException,
      );
    }
  });

  test('a broken configuration is refused', () {
    final json = <String, Object?>{
      'androidMinBuild': 1,
      'iosMinBuild': 1,
      'maintenanceEnabled': false,
      'maintenanceMessage': null,
      'configVersion': 1,
      'updatedAt': t0,
    };
    expect(appConfigToDomain(AppConfigDto.fromJson(json)).updatedAt, t0);
    for (final broken in [
      {...json, 'androidMinBuild': 0},
      {...json, 'iosMinBuild': '1'},
      {...json, 'maintenanceEnabled': null},
      {...json, 'maintenanceMessage': 1},
      {...json, 'updatedAt': '2026-01-15'},
      {...json}..remove('configVersion'),
      {...json}..remove('maintenanceMessage'),
    ]) {
      expect(() => AppConfigDto.fromJson(broken), throwsFormatException);
    }
  });

  // API-AUTH-TC-009
  test('a trusted app code needs its transport and operation', () {
    AppErrorCode codeOf(String transport, Object? details) => mapAuthFailure(
      _callableError(transport, details),
      operationId: _operation,
    ).code;

    expect(codeOf('invalid-argument', _details()), AppErrorCode.invalidInput);
    expect(
      codeOf('already-exists', _details({'appCode': 'USERNAME_TAKEN'})),
      AppErrorCode.usernameTaken,
    );
    expect(
      codeOf('unauthenticated', _details({'appCode': 'SESSION_INVALID'})),
      AppErrorCode.sessionInvalid,
    );
    // Without trusted details nothing ends the session.
    expect(codeOf('unauthenticated', null), AppErrorCode.unexpected);
    expect(
      codeOf('internal', _details({'appCode': 'SESSION_INVALID'})),
      AppErrorCode.unexpected,
    );
    expect(
      codeOf('invalid-argument', _details({'operationId': 'other'})),
      AppErrorCode.unexpected,
    );
    expect(codeOf('permission-denied', null), AppErrorCode.accessDenied);
    expect(codeOf('unavailable', 'x'), AppErrorCode.temporarilyUnavailable);
    expect(codeOf('deadline-exceeded', null), AppErrorCode.timeout);
  });

  test('failures keep only allowed fields and no raw text', () {
    final failure = mapAuthFailure(
      _callableError(
        'invalid-argument',
        _details({
          'fieldErrors': {
            'username': 'INVALID_FORMAT',
            'firstName': 'raw text',
            'password': 'INVALID_FORMAT',
          },
          'retryAfterSeconds': -1,
        }),
      ),
      operationId: _operation,
    );
    expect(failure.fieldErrors, {'username': 'INVALID_FORMAT'});
    expect(failure.retryAfterSeconds, isNull);
    expect(failure.operationId, _operation);
    expect(() => failure.fieldErrors['x'] = 'y', throwsUnsupportedError);
  });

  // UI-AUTH-TC-004, SEC-AUTH-TC-010
  test('provider errors never reveal whether an account exists', () {
    AppErrorCode codeOf(String code) =>
        mapAuthFailure(FirebaseAuthException(code: code)).code;

    for (final code in ['wrong-password', 'user-not-found', 'user-disabled']) {
      expect(codeOf(code), codeOf('invalid-credential'));
    }
    expect(codeOf('network-request-failed'), AppErrorCode.networkUnavailable);
    expect(codeOf('too-many-requests'), AppErrorCode.rateLimited);
    expect(codeOf('user-token-expired'), AppErrorCode.sessionInvalid);
    expect(codeOf('new-provider-code'), AppErrorCode.unexpected);
    expect(mapAuthFailure(TimeoutException('x')).code, AppErrorCode.timeout);
    expect(
      mapAuthFailure(const FormatException('x')).code,
      AppErrorCode.invalidResponse,
    );
    expect(
      mapAuthFailure(PlatformException(code: 'x')).code,
      AppErrorCode.unexpected,
    );
  });
}
