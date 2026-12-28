import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/usecases/verification_cooldown.dart';

final class SecureVerificationCooldownStore
    implements VerificationCooldownStore {
  const SecureVerificationCooldownStore(this._storage);

  final FlutterSecureStorage _storage;

  @override
  Future<Result<int?>> read(String uid) => _guard(() async {
    final text = await _storage.read(key: _key(uid));
    return text == null ? null : int.parse(text);
  });

  @override
  Future<Result<Unit>> write(String uid, int utcEpochMillis) =>
      _guard(() async {
        await _storage.write(key: _key(uid), value: '$utcEpochMillis');
        return Unit.value;
      });

  static String _key(String uid) => 'verification_sent_at.$uid';

  static Future<Result<T>> _guard<T>(Future<T> Function() action) async {
    try {
      return Success(await action());
    } on PlatformException {
      return Failure(AppFailure(AppErrorCode.storageUnavailable));
    } on FormatException {
      return Failure(AppFailure(AppErrorCode.storageUnavailable));
    }
  }
}
