import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/repositories/auth_repository.dart';

/// Keeps the time of the last successful mail per UID on this installation.
abstract interface class VerificationCooldownStore {
  Future<Result<int?>> read(String uid);
  Future<Result<Unit>> write(String uid, int utcEpochMillis);
}

/// Sends the verification mail at most once per minute (PDD-06 3.3).
final class VerificationCooldown {
  VerificationCooldown(this._repository, this._store, this._now);

  static const _waitMillis = 60 * 1000;

  final AuthRepository _repository;
  final VerificationCooldownStore _store;
  final DateTime Function() _now;

  /// Covers a send whose time could not be saved.
  final Map<String, int> _lastSentMillis = {};
  bool _isSending = false;

  /// Whole seconds until the next mail is allowed, rounded up.
  Future<Result<int>> remainingSeconds(String uid) async {
    var last = _lastSentMillis[uid];
    if (last == null) {
      switch (await _store.read(uid)) {
        case Failure(:final error):
          return Failure(error);
        case Success(:final value):
          last = value;
      }
    }
    if (last == null) {
      return const Success(0);
    }
    final now = _nowMillis();
    if (now < last) {
      // The device clock went back: restart the wait instead of ending it.
      last = now;
      if (await _store.write(uid, now) case Failure(:final error)) {
        return Failure(error);
      }
    }
    _lastSentMillis[uid] = last;
    final remaining = _waitMillis - (now - last);
    return Success(remaining <= 0 ? 0 : (remaining / 1000).ceil());
  }

  Future<Result<Unit>> send(String uid) async {
    if (_isSending) {
      return Failure(AppFailure(AppErrorCode.operationConflict));
    }
    _isSending = true;
    try {
      switch (await remainingSeconds(uid)) {
        case Failure(:final error):
          return Failure(error);
        case Success(value: final seconds) when seconds > 0:
          return Failure(
            AppFailure(AppErrorCode.rateLimited, retryAfterSeconds: seconds),
          );
        case Success():
      }
      final sent = await _repository.sendEmailVerification();
      if (sent is Failure<Unit>) {
        return sent;
      }
      final now = _nowMillis();
      _lastSentMillis[uid] = now;
      return await _store.write(uid, now);
    } finally {
      _isSending = false;
    }
  }

  int _nowMillis() => _now().toUtc().millisecondsSinceEpoch;
}
