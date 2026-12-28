import 'package:karine_app/core/config/client_build.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/app_config.dart';
import 'package:karine_app/features/auth/domain/entities/auth_session.dart';
import 'package:karine_app/features/auth/domain/entities/registration_input.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/auth/domain/repositories/auth_repository.dart';
import 'package:karine_app/features/auth/domain/usecases/auth_validation.dart';
import 'package:karine_app/features/auth/domain/usecases/resolve_access.dart';

final class WatchAuth {
  const WatchAuth(this._repository);

  final AuthRepository _repository;

  Stream<Result<AuthSession?>> call() => _repository.watchAuth();
}

final class SignIn {
  const SignIn(this._repository);

  final AuthRepository _repository;

  /// The password goes to the provider exactly as it was typed.
  Future<Result<AuthSession>> call(String email, String password) async {
    final normalizedEmail = normalizeEmail(email);
    if (normalizedEmail == null || password.isEmpty) {
      return Failure(AppFailure(AppErrorCode.invalidInput));
    }
    return _repository.signIn(normalizedEmail, password);
  }
}

final class SignUp {
  const SignUp(this._repository);

  final AuthRepository _repository;

  Future<Result<AuthSession>> call(String email, String password) async {
    final normalizedEmail = normalizeEmail(email);
    if (normalizedEmail == null || !isValidNewPassword(password)) {
      return Failure(AppFailure(AppErrorCode.invalidInput));
    }
    return _repository.signUp(normalizedEmail, password);
  }
}

/// Repeats an unchanged request under its first operation ID, so a lost
/// answer can never create a second logical operation.
final class CreateProfile {
  CreateProfile(this._repository, this._newOperationId);

  final AuthRepository _repository;
  final String Function() _newOperationId;
  ({String uid, RegistrationInput input, String operationId})? _request;

  Future<Result<Unit>> call(String uid, RegistrationInput input) {
    var request = _request;
    if (request == null || request.uid != uid || request.input != input) {
      request = (uid: uid, input: input, operationId: _newOperationId());
      _request = request;
    }
    return _repository.createUserProfile(input, request.operationId);
  }
}

final class RequestPasswordReset {
  const RequestPasswordReset(this._repository);

  final AuthRepository _repository;

  Future<Result<Unit>> call(String email) async {
    final normalizedEmail = normalizeEmail(email);
    if (normalizedEmail == null) {
      return Failure(AppFailure(AppErrorCode.invalidInput));
    }
    return _repository.sendPasswordReset(normalizedEmail);
  }
}

/// Asks for a fresh identity, session state and configuration, in order.
final class RefreshAccess {
  const RefreshAccess(this._repository, this._build);

  final AuthRepository _repository;
  final ClientBuild _build;

  Future<AccessDecision> call(String uid) async {
    final identity = await _repository.refreshIdentity();
    Result<SessionAccess>? access;
    Result<AppConfig>? config;
    if (identity case Success(value: AuthSession(uid: final current))
        when current == uid) {
      access = await _repository.getSessionState();
      if (access case Success(
        value: SessionAccess(state: SessionState.ready),
      )) {
        config = await _repository.getAppConfig();
      }
    }
    return resolveAccess(
      expectedUid: uid,
      identity: identity,
      access: access,
      config: config,
      build: _build,
    );
  }
}

final class SignOut {
  const SignOut(this._repository);

  final AuthRepository _repository;

  Future<Result<Unit>> call() => _repository.signOut();
}
