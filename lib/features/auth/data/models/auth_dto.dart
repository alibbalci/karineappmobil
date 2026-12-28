import 'package:karine_app/features/auth/data/models/callable_envelope.dart';

/// The wire result of `createUserProfile` (PDD-11 3.3).
final class ProfileCreationDto {
  const ProfileCreationDto._();

  factory ProfileCreationDto.fromJson(Map<String, Object?> json) {
    final fields = parseWireMap(json, const {'profileStatus', 'nextState'});
    if (!const {
          'CREATED',
          'ALREADY_CREATED',
        }.contains(fields['profileStatus']) ||
        !const {
          'EMAIL_VERIFICATION_REQUIRED',
          'READY',
        }.contains(fields['nextState'])) {
      throw const FormatException('profile creation');
    }
    return const ProfileCreationDto._();
  }
}

/// The wire result of `getSessionState` (PDD-11 3.4).
final class SessionAccessDto {
  const SessionAccessDto({
    required this.state,
    required this.profileComplete,
    required this.emailVerified,
  });

  factory SessionAccessDto.fromJson(Map<String, Object?> json) =>
      switch (parseWireMap(json, const {
        'state',
        'profileComplete',
        'emailVerified',
      })) {
        {
          'state': final String state,
          'profileComplete': final bool profileComplete,
          'emailVerified': final bool emailVerified,
        } =>
          SessionAccessDto(
            state: state,
            profileComplete: profileComplete,
            emailVerified: emailVerified,
          ),
        _ => throw const FormatException('session state'),
      };

  final String state;
  final bool profileComplete;
  final bool emailVerified;
}

/// The stored fields of `app_config/mobile`; the time is already converted.
final class AppConfigDto {
  const AppConfigDto({
    required this.androidMinBuild,
    required this.iosMinBuild,
    required this.maintenanceEnabled,
    required this.maintenanceMessage,
    required this.configVersion,
    required this.updatedAt,
  });

  factory AppConfigDto.fromJson(Map<String, Object?> json) => switch (json) {
    {
      'androidMinBuild': final int androidMinBuild,
      'iosMinBuild': final int iosMinBuild,
      'maintenanceEnabled': final bool maintenanceEnabled,
      'maintenanceMessage': final String? maintenanceMessage,
      'configVersion': final int configVersion,
      'updatedAt': final DateTime updatedAt,
    }
        when androidMinBuild > 0 && iosMinBuild > 0 && configVersion > 0 =>
      AppConfigDto(
        androidMinBuild: androidMinBuild,
        iosMinBuild: iosMinBuild,
        maintenanceEnabled: maintenanceEnabled,
        maintenanceMessage: maintenanceMessage,
        configVersion: configVersion,
        updatedAt: updatedAt,
      ),
    _ => throw const FormatException('app config'),
  };

  final int androidMinBuild;
  final int iosMinBuild;
  final bool maintenanceEnabled;
  final String? maintenanceMessage;
  final int configVersion;
  final DateTime updatedAt;
}
