import 'package:karine_app/core/config/client_build.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/app_config.dart';
import 'package:karine_app/features/auth/domain/entities/auth_session.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';

/// What the app may show now. Only [ready] opens protected content.
enum AccessStatus {
  loading,
  signedOut,
  profileRequired,
  emailVerificationRequired,
  accountSuspended,
  accountDeleting,
  roleNotAllowed,
  updateRequired,
  maintenance,
  configUnavailable,
  offline,
  unavailable,
  ready;

  /// The server's answer is unknown, so an earlier safe page may stay.
  bool get isTransient => this == offline || this == unavailable;
}

final class AccessDecision {
  const AccessDecision(
    this.status, {
    this.session,
    this.maintenanceMessage,
    this.failure,
  });

  final AccessStatus status;
  final AuthSession? session;
  final String? maintenanceMessage;
  final AppFailure? failure;
}

/// Applies PDD-06 3.4 and then PDD-11 11.6; the first match wins.
///
/// [expectedUid] is the account the checks were started for. A null [access]
/// or [config] means that the step was not reached, which never opens READY.
AccessDecision resolveAccess({
  required String expectedUid,
  required Result<AuthSession> identity,
  required Result<SessionAccess>? access,
  required Result<AppConfig>? config,
  required ClientBuild build,
}) {
  final AuthSession session;
  switch (identity) {
    case Failure(:final error):
      return _failed(error, null);
    case Success(:final value):
      session = value;
  }
  if (session.uid != expectedUid) {
    return const AccessDecision(AccessStatus.unavailable);
  }
  switch (access) {
    case null:
      return AccessDecision(AccessStatus.unavailable, session: session);
    case Failure(:final error):
      return _failed(error, session);
    case Success(:final value):
      final status = switch (value.state) {
        SessionState.profileRequired => AccessStatus.profileRequired,
        SessionState.emailVerificationRequired =>
          AccessStatus.emailVerificationRequired,
        SessionState.accountSuspended => AccessStatus.accountSuspended,
        SessionState.accountDeleting => AccessStatus.accountDeleting,
        SessionState.roleNotAllowed => AccessStatus.roleNotAllowed,
        SessionState.ready => AccessStatus.ready,
      };
      if (status != AccessStatus.ready) {
        return AccessDecision(status, session: session);
      }
  }
  switch (config) {
    case null || Failure():
      return AccessDecision(AccessStatus.configUnavailable, session: session);
    case Success(:final value):
      final minimumBuild = switch (build.platform) {
        ClientPlatform.android => value.androidMinBuild,
        ClientPlatform.ios => value.iosMinBuild,
      };
      if (build.buildNumber < minimumBuild) {
        return AccessDecision(AccessStatus.updateRequired, session: session);
      }
      if (value.maintenanceEnabled) {
        return AccessDecision(
          AccessStatus.maintenance,
          session: session,
          maintenanceMessage: value.maintenanceMessage,
        );
      }
      return AccessDecision(AccessStatus.ready, session: session);
  }
}

AccessDecision _failed(AppFailure failure, AuthSession? session) {
  final status = switch (failure.code) {
    AppErrorCode.authRequired ||
    AppErrorCode.sessionInvalid => AccessStatus.signedOut,
    AppErrorCode.accountSuspended => AccessStatus.accountSuspended,
    AppErrorCode.accountDeleting => AccessStatus.accountDeleting,
    AppErrorCode.roleNotAllowed ||
    AppErrorCode.accessDenied => AccessStatus.roleNotAllowed,
    AppErrorCode.invalidContractVersion ||
    AppErrorCode.updateRequired => AccessStatus.updateRequired,
    AppErrorCode.networkUnavailable ||
    AppErrorCode.timeout => AccessStatus.offline,
    _ => AccessStatus.unavailable,
  };
  return AccessDecision(status, session: session, failure: failure);
}
