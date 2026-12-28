import 'dart:async';

import 'package:cloud_functions/cloud_functions.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/firebase/callable_envelope.dart';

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
    AppErrorCode.duplicateDuel,
  },
  'failed-precondition': {
    AppErrorCode.profileRequired,
    AppErrorCode.updateRequired,
    AppErrorCode.maintenance,
    AppErrorCode.invalidState,
    AppErrorCode.reauthRequired,
    AppErrorCode.operationIdReused,
    AppErrorCode.noEligibleQuestions,
    AppErrorCode.activePracticeExists,
    AppErrorCode.answerAlreadyLocked,
    AppErrorCode.contentWithdrawn,
    AppErrorCode.friendlyLimitReached,
    AppErrorCode.noDuelQuestions,
    AppErrorCode.invitationExpired,
    AppErrorCode.questionTimeExpired,
    AppErrorCode.resultNotReady,
    AppErrorCode.leagueMembershipPending,
    AppErrorCode.activeRankedExists,
    AppErrorCode.queueAlreadyWaiting,
    AppErrorCode.queueAlreadyMatched,
  },
  'not-found': {
    AppErrorCode.resourceNotFound,
    AppErrorCode.opponentUnavailable,
  },
  'resource-exhausted': {AppErrorCode.rateLimited},
  'aborted': {AppErrorCode.operationConflict},
  'unavailable': {AppErrorCode.temporarilyUnavailable},
  'internal': {AppErrorCode.internalError},
};

final _resourceKeys = {
  AppErrorCode.activePracticeExists.wireCode: 'sessionId',
  AppErrorCode.activeRankedExists.wireCode: 'duelId',
  AppErrorCode.queueAlreadyMatched.wireCode: 'duelId',
};

/// Maps the expected SDK and parsing errors of a call; the raw text is dropped.
AppFailure mapCallException(Exception error, {String? operationId}) =>
    switch (error) {
      // The backend always sends details. Without them Android reports a lost
      // connection as `unavailable` and iOS reports it as `unknown`.
      FirebaseFunctionsException(
        code: 'unavailable' || 'unknown',
        details: null,
      ) =>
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

/// Maps the error details of PDD-11 2.4; without valid details only the
/// transport code counts. [fieldNames] are the form fields of the caller.
AppFailure mapCallableFailure(
  FirebaseFunctionsException error, {
  String? operationId,
  Set<String> fieldNames = const {},
}) {
  try {
    final appCode = parseWireMap(error.details, null)['appCode'];
    // Only these codes name an own resource (PDD-11 6.3 and 7.5).
    final resourceKey = _resourceKeys[appCode];
    final details = parseWireMap(error.details, {
      'appCode',
      'operationId',
      'fieldErrors',
      'retryAfterSeconds',
      ?resourceKey,
    });
    if (resourceKey != null && !isWireUuid(details[resourceKey])) {
      throw const FormatException('own resource');
    }
    final code = _transportCodes[error.code]?.where(
      (code) => code.wireCode == appCode,
    );
    final detailsOperationId = details['operationId'];
    final retryAfterSeconds = details['retryAfterSeconds'];
    if (code != null &&
        code.isNotEmpty &&
        (detailsOperationId == null || detailsOperationId == operationId)) {
      return AppFailure(
        code.single,
        operationId: operationId,
        fieldErrors: _fieldErrors(details['fieldErrors'], fieldNames),
        retryAfterSeconds: retryAfterSeconds is int && retryAfterSeconds >= 0
            ? retryAfterSeconds
            : null,
        activeSessionId: details['sessionId'] as String?,
        rankedDuelId: details['duelId'] as String?,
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

Map<String, String> _fieldErrors(Object? value, Set<String> fieldNames) => {
  for (final MapEntry(:key, :value) in parseWireMap(value, null).entries)
    if (fieldNames.contains(key) && value == 'INVALID_FORMAT')
      key: 'INVALID_FORMAT',
};
