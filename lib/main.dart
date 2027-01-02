import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/app.dart';
import 'package:karine_app/app/bootstrap/firebase_bootstrap.dart';
import 'package:karine_app/app/di/auth_providers.dart';

Future<void> main() async {
  // No release yet: local is debug only, dev also allows a profile build.
  if (kReleaseMode) {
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
