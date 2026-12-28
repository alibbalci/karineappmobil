import 'dart:async';

import 'package:firebase_core/firebase_core.dart';

import 'package:karine_app/core/config/client_build.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/features/auth/data/datasources/auth_remote_data_source.dart';
import 'package:karine_app/features/auth/data/mappers/auth_failure_mapper.dart';
import 'package:karine_app/features/auth/data/mappers/auth_mapper.dart';
import 'package:karine_app/features/auth/data/models/auth_dto.dart';
import 'package:karine_app/features/auth/domain/entities/app_config.dart';
import 'package:karine_app/features/auth/domain/entities/auth_session.dart';
import 'package:karine_app/features/auth/domain/entities/registration_input.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/auth/domain/repositories/auth_repository.dart';

final class AuthRepositoryImpl implements AuthRepository {
  const AuthRepositoryImpl(this._remote, this._client);

  final AuthRemoteDataSource _remote;
  final ClientBuild _client;

  @override
  Stream<Result<AuthSession?>> watchAuth() => _remote.watchAuth().transform(
    StreamTransformer.fromHandlers(
      handleData: (session, sink) => sink.add(Success(session)),
      handleError: (error, _, sink) => sink.add(Failure(mapAuthFailure(error))),
    ),
  );

  @override
  Future<Result<AuthSession>> signIn(String email, String password) =>
      _guard(() => _remote.signIn(email, password));

  @override
  Future<Result<AuthSession>> signUp(String email, String password) =>
      _guard(() => _remote.signUp(email, password));

  @override
  Future<Result<Unit>> createUserProfile(
    RegistrationInput input,
    String operationId,
  ) => _guard(() async {
    ProfileCreationDto.fromJson(
      await _call('createUserProfile', operationId, profilePayload(input)),
    );
    return Unit.value;
  }, operationId: operationId);

  @override
  Future<Result<SessionAccess>> getSessionState() => _guard(
    () async => sessionAccessToDomain(
      SessionAccessDto.fromJson(await _call('getSessionState', null, const {})),
    ),
  );

  @override
  Future<Result<AuthSession>> refreshIdentity() async {
    final result = await _guard(_remote.refreshIdentity);
    // For a signed-in account a refused identity is an ended session.
    return switch (result) {
      Failure(error: AppFailure(code: AppErrorCode.credentialsRejected)) =>
        Failure(AppFailure(AppErrorCode.sessionInvalid)),
      _ => result,
    };
  }

  @override
  Future<Result<Unit>> sendEmailVerification() =>
      _guard(() => _done(_remote.sendEmailVerification()));

  @override
  Future<Result<Unit>> sendPasswordReset(String email) async {
    final result = await _guard(() => _done(_remote.sendPasswordReset(email)));
    // An unknown address must look exactly like a known one.
    return switch (result) {
      Failure(error: AppFailure(code: AppErrorCode.credentialsRejected)) =>
        const Success(Unit.value),
      _ => result,
    };
  }

  @override
  Future<Result<AppConfig>> getAppConfig() => _guard(
    () async =>
        appConfigToDomain(AppConfigDto.fromJson(await _remote.readAppConfig())),
  );

  @override
  Future<Result<Unit>> signOut() => _guard(() => _done(_remote.signOut()));

  Future<Map<String, Object?>> _call(
    String name,
    String? operationId,
    Map<String, Object?> payload,
  ) async {
    final response = await _remote.call(
      name,
      callableRequest(
        operationId: operationId,
        client: _client,
        payload: payload,
      ),
    );
    return parseCallableData(response, operationId: operationId);
  }

  static Future<Unit> _done(Future<void> action) async {
    await action;
    return Unit.value;
  }

  /// Turns the expected errors into failures; defects still surface.
  static Future<Result<T>> _guard<T>(
    Future<T> Function() action, {
    String? operationId,
  }) async {
    try {
      return Success(await action());
    } on FirebaseException catch (error) {
      return Failure(mapAuthFailure(error, operationId: operationId));
    } on TimeoutException catch (error) {
      return Failure(mapAuthFailure(error, operationId: operationId));
    } on FormatException catch (error) {
      return Failure(mapAuthFailure(error, operationId: operationId));
    }
  }
}
