import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/app_config.dart';
import 'package:karine_app/features/auth/domain/entities/auth_session.dart';
import 'package:karine_app/features/auth/domain/entities/registration_input.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';

abstract interface class AuthRepository {
  Stream<Result<AuthSession?>> watchAuth();
  Future<Result<AuthSession>> signIn(String email, String password);
  Future<Result<AuthSession>> signUp(String email, String password);
  Future<Result<Unit>> createUserProfile(
    RegistrationInput input,
    String operationId,
  );
  Future<Result<SessionAccess>> getSessionState();

  /// Reloads the account and forces a new ID token.
  Future<Result<AuthSession>> refreshIdentity();
  Future<Result<Unit>> sendEmailVerification();

  /// Succeeds alike for known and unknown addresses.
  Future<Result<Unit>> sendPasswordReset(String email);
  Future<Result<AppConfig>> getAppConfig();
  Future<Result<Unit>> signOut();
}
