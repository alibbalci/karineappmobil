import 'dart:async';

import 'package:cloud_functions/cloud_functions.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/firebase/callable_failure.dart';

/// Maps the expected SDK and parsing errors; the raw text is dropped.
AppFailure mapPracticeFailure(
  Exception error, {
  required String? operationId,
}) => switch (error) {
  // The backend always sends details. Without them Android reports a lost
  // connection as `unavailable` and iOS reports it as `unknown`.
  FirebaseFunctionsException(code: 'unavailable' || 'unknown', details: null) =>
    AppFailure(AppErrorCode.networkUnavailable, operationId: operationId),
  FirebaseFunctionsException() => mapCallableFailure(
    error,
    operationId: operationId,
  ),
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
