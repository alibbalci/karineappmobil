import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/routing/app_router.dart';

final class KarineApp extends ConsumerWidget {
  const KarineApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(appRouterProvider);
    return MaterialApp.router(
      title: 'Karine',
      routerConfig: router,
      debugShowCheckedModeBanner: false,
    );
  }
}
