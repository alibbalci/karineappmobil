import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/app.dart';

void main() {
  // Temporary gate: the foundation shell has no auth or environment guard yet.
  if (!kDebugMode) {
    throw StateError('Foundation build is not distributable.');
  }
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const ProviderScope(child: KarineApp()));
}
