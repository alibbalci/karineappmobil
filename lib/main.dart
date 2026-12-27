import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/app.dart';
import 'package:karine_app/app/bootstrap/firebase_bootstrap.dart';
import 'package:karine_app/app/di/auth_providers.dart';

Future<void> main() async {
  // Only the local debug environment exists; there is no cloud backend yet.
  if (!kDebugMode) {
    throw StateError('Local build is not distributable.');
  }
  WidgetsFlutterBinding.ensureInitialized();
  final firebaseApp = await bootstrapFirebase();
  runApp(
    ProviderScope(
      overrides: [firebaseAppProvider.overrideWithValue(firebaseApp)],
      child: const KarineApp(),
    ),
  );
}
