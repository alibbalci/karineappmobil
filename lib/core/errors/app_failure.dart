import 'package:karine_app/core/errors/app_error_code.dart';

/// A safe failure: fixed codes only, never raw messages or private values.
final class AppFailure {
  AppFailure(
    this.code, {
    this.operationId,
    Map<String, String> fieldErrors = const {},
    this.retryAfterSeconds,
    this.activeSessionId,
    this.rankedDuelId,
  }) : fieldErrors = Map.unmodifiable(fieldErrors);

  final AppErrorCode code;
  final String? operationId;
  final Map<String, String> fieldErrors;
  final int? retryAfterSeconds;

  /// The own running session; only with [AppErrorCode.activePracticeExists].
  final String? activeSessionId;

  /// The own ranked duel; only with [AppErrorCode.activeRankedExists] and
  /// [AppErrorCode.queueAlreadyMatched].
  final String? rankedDuelId;
}
