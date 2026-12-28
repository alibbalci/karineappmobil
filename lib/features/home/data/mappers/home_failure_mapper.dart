import 'dart:async';

import 'package:cloud_functions/cloud_functions.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/firebase/callable_failure.dart';

/// Maps the expected SDK and parsing errors; the raw text is dropped.
AppFailure mapHomeFailure(Exception error) => switch (error) {
  // The backend always sends details. Without them Android reports a lost
  // connection as `unavailable` and iOS reports it as `unknown`.
  FirebaseFunctionsException(code: 'unavailable' || 'unknown', details: null) =>
    AppFailure(AppErrorCode.networkUnavailable),
  FirebaseFunctionsException() => mapCallableFailure(error),
  TimeoutException() => AppFailure(AppErrorCode.timeout),
  FormatException() => AppFailure(AppErrorCode.invalidResponse),
  _ => AppFailure(AppErrorCode.unexpected),
};
