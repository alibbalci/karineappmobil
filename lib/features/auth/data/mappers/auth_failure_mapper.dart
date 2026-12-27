import 'dart:async';

import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_core/firebase_core.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/features/auth/data/models/callable_envelope.dart';

const _transportCodes = {
  'unauthenticated': {AppErrorCode.authRequired, AppErrorCode.sessionInvalid},
  'permission-denied': {
    AppErrorCode.emailNotVerified,
    AppErrorCode.accountSuspended,
    AppErrorCode.accountDeleting,
    AppErrorCode.roleNotAllowed,
    AppErrorCode.accessDenied,
  },
  'invalid-argument': {
    AppErrorCode.invalidInput,
    AppErrorCode.invalidContractVersion,
  },
  'already-exists': {
    AppErrorCode.usernameTaken,
    AppErrorCode.profileAlreadyCreated,
  },
  'failed-precondition': {
    AppErrorCode.profileRequired,
    AppErrorCode.updateRequired,
    AppErrorCode.maintenance,
    AppErrorCode.invalidState,
    AppErrorCode.reauthRequired,
    AppErrorCode.operationIdReused,
  },
  'not-found': {AppErrorCode.resourceNotFound},
  'resource-exhausted': {AppErrorCode.rateLimited},
  'aborted': {AppErrorCode.operationConflict},
  'unavailable': {AppErrorCode.temporarilyUnavailable},
  'internal': {AppErrorCode.internalError},
};

const _profileFields = {'firstName', 'lastName', 'username'};

/// Maps the expected SDK and parsing errors; the raw text is dropped.
AppFailure mapAuthFailure(Object error, {String? operationId}) =>
    switch (error) {
      FirebaseFunctionsException() => _callableFailure(error, operationId),
      FirebaseException() => AppFailure(_providerCode(error.code)),
      TimeoutException() => AppFailure(
        AppErrorCode.timeout,
        operationId: operationId,
      ),
      FormatException() => AppFailure(
        AppErrorCode.invalidResponse,
        operationId: operationId,
      ),
      _ => AppFailure(AppErrorCode.unexpected, operationId: operationId),
    };

AppErrorCode _providerCode(String code) => switch (code) {
  'network-request-failed' || 'unavailable' => AppErrorCode.networkUnavailable,
  'deadline-exceeded' => AppErrorCode.timeout,
  'too-many-requests' || 'quota-exceeded' => AppErrorCode.rateLimited,
  // One shared code, so the reason never tells whether an account exists.
  'invalid-credential' ||
  'INVALID_LOGIN_CREDENTIALS' ||
  'wrong-password' ||
  'user-not-found' ||
  'user-disabled' ||
  'invalid-email' ||
  'email-already-in-use' ||
  'weak-password' => AppErrorCode.credentialsRejected,
  'user-token-expired' ||
  'invalid-user-token' ||
  'user-token-revoked' ||
  'no-current-user' => AppErrorCode.sessionInvalid,
  _ => AppErrorCode.unexpected,
};

AppFailure _callableFailure(
  FirebaseFunctionsException error,
  String? operationId,
) {
  try {
    final details = parseWireMap(error.details, const {
      'appCode',
      'operationId',
      'fieldErrors',
      'retryAfterSeconds',
    });
    final code = _transportCodes[error.code]?.where(
      (code) => code.wireCode == details['appCode'],
    );
    final detailsOperationId = details['operationId'];
    final retryAfterSeconds = details['retryAfterSeconds'];
    if (code != null &&
        code.isNotEmpty &&
        (detailsOperationId == null || detailsOperationId == operationId)) {
      return AppFailure(
        code.single,
        operationId: operationId,
        fieldErrors: _fieldErrors(details['fieldErrors']),
        retryAfterSeconds: retryAfterSeconds is int && retryAfterSeconds >= 0
            ? retryAfterSeconds
            : null,
      );
    }
  } on FormatException {
    // Falls through to the transport code.
  }
  return AppFailure(switch (error.code) {
    'permission-denied' => AppErrorCode.accessDenied,
    'unavailable' => AppErrorCode.temporarilyUnavailable,
    'deadline-exceeded' => AppErrorCode.timeout,
    _ => AppErrorCode.unexpected,
  }, operationId: operationId);
}

Map<String, String> _fieldErrors(Object? value) => {
  for (final MapEntry(:key, :value) in parseWireMap(value, null).entries)
    if (_profileFields.contains(key) && value == 'INVALID_FORMAT')
      key: 'INVALID_FORMAT',
};
