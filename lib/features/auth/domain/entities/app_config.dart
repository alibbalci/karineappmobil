/// The start-up configuration of PDD-04 10.4, read from the server.
final class AppConfig {
  const AppConfig({
    required this.androidMinBuild,
    required this.iosMinBuild,
    required this.maintenanceEnabled,
    required this.maintenanceMessage,
    required this.configVersion,
    required this.updatedAt,
  });

  final int androidMinBuild;
  final int iosMinBuild;
  final bool maintenanceEnabled;
  final String? maintenanceMessage;
  final int configVersion;
  final DateTime updatedAt;

  @override
  bool operator ==(Object other) =>
      other is AppConfig &&
      other.androidMinBuild == androidMinBuild &&
      other.iosMinBuild == iosMinBuild &&
      other.maintenanceEnabled == maintenanceEnabled &&
      other.maintenanceMessage == maintenanceMessage &&
      other.configVersion == configVersion &&
      other.updatedAt == updatedAt;

  @override
  int get hashCode => Object.hash(
    androidMinBuild,
    iosMinBuild,
    maintenanceEnabled,
    maintenanceMessage,
    configVersion,
    updatedAt,
  );
}

enum ClientPlatform { android, ios }

/// The running build, compared with the minimum of its own platform.
final class ClientBuild {
  const ClientBuild({required this.platform, required this.buildNumber});

  final ClientPlatform platform;
  final int buildNumber;
}
