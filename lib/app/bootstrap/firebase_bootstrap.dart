import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

const localProjectId = 'demo-karine-test';
const _functionsRegion = 'us-central1';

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

/// Connects every SDK to the local emulators before its first use.
Future<FirebaseApp> bootstrapFirebase() async {
  final host = requireLocalEnvironment(
    isDebug: kDebugMode,
    appEnv: const String.fromEnvironment('APP_ENV'),
    projectId: const String.fromEnvironment('FIREBASE_PROJECT_ID'),
    platform: defaultTargetPlatform,
  );
  // Firestore needs the default app, but a demo app is otherwise named after
  // its project.
  final app = await Firebase.initializeApp(
    name: defaultFirebaseAppName,
    demoProjectId: localProjectId,
  );
  if (app.options.projectId != localProjectId) {
    throw StateError('Unexpected Firebase project.');
  }

  // The hosts are final, so the SDKs must not map them a second time.
  final auth = FirebaseAuth.instanceFor(app: app);
  await auth.useAuthEmulator(host, 9099, automaticHostMapping: false);
  await auth.setLanguageCode('tr');
  FirebaseFirestore.instanceFor(app: app)
    ..settings = const Settings(persistenceEnabled: false)
    ..useFirestoreEmulator(host, 8080, automaticHostMapping: false);
  FirebaseFunctions.instanceFor(
    app: app,
    region: _functionsRegion,
  ).useFunctionsEmulator(host, 5001, automaticHostMapping: false);
  return app;
}
