import 'package:karine_app/features/auth/data/models/auth_dto.dart';
import 'package:karine_app/features/auth/domain/entities/app_config.dart';
import 'package:karine_app/features/auth/domain/entities/registration_input.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';

Map<String, Object?> profilePayload(RegistrationInput input) => {
  'firstName': input.firstName,
  'lastName': input.lastName,
  'username': input.username,
};

/// Throws [FormatException] for a contradiction or an unknown state.
SessionAccess sessionAccessToDomain(SessionAccessDto dto) {
  final state = switch (dto.state) {
    'PROFILE_REQUIRED' when !dto.profileComplete =>
      SessionState.profileRequired,
    'EMAIL_VERIFICATION_REQUIRED'
        when dto.profileComplete && !dto.emailVerified =>
      SessionState.emailVerificationRequired,
    'READY' when dto.profileComplete && dto.emailVerified => SessionState.ready,
    'ACCOUNT_SUSPENDED' => SessionState.accountSuspended,
    'ACCOUNT_DELETING' => SessionState.accountDeleting,
    'ROLE_NOT_ALLOWED' => SessionState.roleNotAllowed,
    _ => throw const FormatException('session state'),
  };
  return SessionAccess(
    state: state,
    profileComplete: dto.profileComplete,
    emailVerified: dto.emailVerified,
  );
}

AppConfig appConfigToDomain(AppConfigDto dto) => AppConfig(
  androidMinBuild: dto.androidMinBuild,
  iosMinBuild: dto.iosMinBuild,
  maintenanceEnabled: dto.maintenanceEnabled,
  maintenanceMessage: dto.maintenanceMessage,
  configVersion: dto.configVersion,
  updatedAt: dto.updatedAt,
);
