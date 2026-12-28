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
  },
  'not-found': {AppErrorCode.resourceNotFound},
  'resource-exhausted': {AppErrorCode.rateLimited},
  'aborted': {AppErrorCode.operationConflict},
  'unavailable': {AppErrorCode.temporarilyUnavailable},
  'internal': {AppErrorCode.internalError},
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
    // Only this code names a resource (PDD-11 6.3).
    final namesSession = appCode == AppErrorCode.activePracticeExists.wireCode;
    final details = parseWireMap(error.details, {
      'appCode',
      'operationId',
      'fieldErrors',
      'retryAfterSeconds',
      if (namesSession) 'sessionId',
    });
    final activeSessionId = details['sessionId'];
    if (namesSession && !isWireUuid(activeSessionId)) {
      throw const FormatException('active session');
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
        activeSessionId: namesSession ? activeSessionId! as String : null,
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
