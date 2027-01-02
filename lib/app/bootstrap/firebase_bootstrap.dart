import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_app_check/firebase_app_check.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

import 'package:karine_app/core/firebase/firebase_environment.dart';

const localProjectId = localFirebaseProjectId;

/// The dev values of the ignored config/karine-dev.local.json, by define name.
const _devConfig = {
  'FIREBASE_MESSAGING_SENDER_ID': String.fromEnvironment(
    'FIREBASE_MESSAGING_SENDER_ID',
  ),
  'FIREBASE_ANDROID_APP_ID': String.fromEnvironment('FIREBASE_ANDROID_APP_ID'),
  'FIREBASE_ANDROID_API_KEY': String.fromEnvironment(
    'FIREBASE_ANDROID_API_KEY',
  ),
  'FIREBASE_IOS_APP_ID': String.fromEnvironment('FIREBASE_IOS_APP_ID'),
  'FIREBASE_IOS_API_KEY': String.fromEnvironment('FIREBASE_IOS_API_KEY'),
  'FIREBASE_IOS_BUNDLE_ID': String.fromEnvironment('FIREBASE_IOS_BUNDLE_ID'),
};

/// The host machine as each virtual device reaches it (PDD-AUTH-001 2.1).
const _emulatorHosts = {
  TargetPlatform.android: '10.0.2.2',
  TargetPlatform.iOS: '127.0.0.1',
};

/// Returns the emulator host, or throws before any Firebase call.
String requireLocalEnvironment({
  required bool isDebug,
  required String appEnv,
  required String projectId,
  required TargetPlatform platform,
}) {
  final host = _emulatorHosts[platform];
  if (!isDebug ||
      appEnv != 'local' ||
      projectId != localProjectId ||
      host == null) {
    throw StateError('Only the local debug environment is supported.');
  }
  return host;
}

/// A local start that also carries dev values is a mixed configuration.
void requireNoDevelopmentConfig(Map<String, String> config) {
  if (config.values.any((value) => value.isNotEmpty)) {
    throw StateError('Local and dev configuration are mixed.');
  }
}

/// Returns the options of the dev project, or throws before any Firebase call.
/// Both platforms are checked; an error names the define, never its value.
/// A profile build is allowed because iOS opens a debug one only from a computer.
FirebaseOptions requireDevelopmentEnvironment({
  required bool isRelease,
  required String appEnv,
  required String projectId,
  required TargetPlatform platform,
  required Map<String, String> config,
}) {
  if (isRelease || appEnv != 'dev' || projectId != devFirebaseProjectId) {
    throw StateError('A release build or another project is not supported.');
  }
  String read(String name, String pattern) {
    final value = config[name] ?? '';
    if (!RegExp('^(?:$pattern)\$').hasMatch(value)) {
      throw StateError('$name is missing or invalid.');
    }
    return value;
  }

  // An API key is long and has no spaces, so a placeholder does not pass.
  const apiKey = r'\S{30,}';
  final senderId = read('FIREBASE_MESSAGING_SENDER_ID', r'\d+');
  final androidAppId = read(
    'FIREBASE_ANDROID_APP_ID',
    '1:$senderId:android:[0-9a-f]+',
  );
  final androidApiKey = read('FIREBASE_ANDROID_API_KEY', apiKey);
  final iosAppId = read('FIREBASE_IOS_APP_ID', '1:$senderId:ios:[0-9a-f]+');
  final iosApiKey = read('FIREBASE_IOS_API_KEY', apiKey);
  final iosBundleId = read(
    'FIREBASE_IOS_BUNDLE_ID',
    r'tr\.com\.karineapp\.mobile',
  );
  return switch (platform) {
    TargetPlatform.android => FirebaseOptions(
      apiKey: androidApiKey,
      appId: androidAppId,
      messagingSenderId: senderId,
      projectId: projectId,
    ),
    TargetPlatform.iOS => FirebaseOptions(
      apiKey: iosApiKey,
      appId: iosAppId,
      messagingSenderId: senderId,
      projectId: projectId,
      iosBundleId: iosBundleId,
    ),
    _ => throw StateError('Only Android and iOS are supported.'),
  };
}

/// Starts the environment named by the defines; there is no default.
Future<FirebaseApp> bootstrapFirebase() async {
  const appEnv = String.fromEnvironment('APP_ENV');
  const projectId = String.fromEnvironment('FIREBASE_PROJECT_ID');
  if (appEnv == 'dev') {
    return _bootstrapDevelopment(
      requireDevelopmentEnvironment(
        isRelease: kReleaseMode,
        appEnv: appEnv,
        projectId: projectId,
        platform: defaultTargetPlatform,
        config: _devConfig,
      ),
    );
  }
  final host = requireLocalEnvironment(
    isDebug: kDebugMode,
    appEnv: appEnv,
    projectId: projectId,
    platform: defaultTargetPlatform,
  );
  requireNoDevelopmentConfig(_devConfig);
  return _bootstrapLocal(host);
}

/// Connects every SDK to the local emulators before its first use.
Future<FirebaseApp> _bootstrapLocal(String host) async {
  // Firestore needs the default app, but a demo app is otherwise named after
  // its project.
  final app = await Firebase.initializeApp(
    name: defaultFirebaseAppName,
    demoProjectId: localProjectId,
  );
  _requireProject(app, localProjectId);

  // The hosts are final, so the SDKs must not map them a second time.
  final auth = FirebaseAuth.instanceFor(app: app);
  await auth.useAuthEmulator(host, 9099, automaticHostMapping: false);
  await auth.setLanguageCode('tr');
  FirebaseFirestore.instanceFor(app: app)
    ..settings = const Settings(persistenceEnabled: false)
    ..useFirestoreEmulator(host, 8080, automaticHostMapping: false);
  FirebaseFunctions.instanceFor(
    app: app,
    region: functionsRegionOf(app.options.projectId),
  ).useFunctionsEmulator(host, 5001, automaticHostMapping: false);
  return app;
}

/// Uses the online dev project; no emulator is connected.
Future<FirebaseApp> _bootstrapDevelopment(FirebaseOptions options) =>
    startDevelopment(
      initialize: () => Firebase.initializeApp(options: options),
      configure: (app) async {
        await FirebaseAuth.instanceFor(app: app).setLanguageCode('tr');
        FirebaseFirestore.instanceFor(app: app).settings = const Settings(
          persistenceEnabled: false,
        );
      },
    );

/// App Check is active before any other SDK of the dev project is touched.
/// The debug providers make their token on the device; it is registered by
/// hand in the Firebase Console and never read, logged or stored here.
@visibleForTesting
Future<FirebaseApp> startDevelopment({
  required Future<FirebaseApp> Function() initialize,
  required Future<void> Function(FirebaseApp app) configure,
}) async {
  final app = await initialize();
  _requireProject(app, devFirebaseProjectId);
  await FirebaseAppCheck.instanceFor(app: app).activate(
    providerAndroid: const AndroidDebugProvider(),
    providerApple: const AppleDebugProvider(),
  );
  await configure(app);
  return app;
}

/// A native default app may already exist with other options.
void _requireProject(FirebaseApp app, String projectId) {
  if (app.options.projectId != projectId) {
    throw StateError('Unexpected Firebase project.');
  }
}
