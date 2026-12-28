enum ClientPlatform { android, ios }

/// The running build, compared with the minimum of its own platform.
final class ClientBuild {
  const ClientBuild({required this.platform, required this.buildNumber});

  final ClientPlatform platform;
  final int buildNumber;
}
