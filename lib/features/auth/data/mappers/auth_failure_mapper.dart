import 'dart:async';

import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_core/firebase_core.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/firebase/callable_failure.dart';

const _profileFields = {'firstName', 'lastName', 'username'};

/// Maps the expected SDK and parsing errors; the raw text is dropped.
AppFailure mapAuthFailure(Object error, {String? operationId}) =>
    switch (error) {
      FirebaseFunctionsException() => mapCallableFailure(
        error,
        operationId: operationId,
        fieldNames: _profileFields,
      ),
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
