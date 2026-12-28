import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/routing/app_router.dart';
import 'package:karine_app/features/auth/domain/usecases/resolve_access.dart';
import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/home/presentation/controllers/home_controller.dart';
import 'package:karine_app/shared/theme/karine_theme.dart';

final class KarineApp extends ConsumerStatefulWidget {
  const KarineApp({super.key});

  @override
  ConsumerState<KarineApp> createState() => _KarineAppState();
}

final class _KarineAppState extends ConsumerState<KarineApp>
    with WidgetsBindingObserver {
  AuthController get _auth => ref.read(authControllerProvider.notifier);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance
      ..addObserver(this)
      ..addPostFrameCallback((_) {
        if (mounted) {
          _auth.start();
        }
      });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(_resume());
    }
  }

  /// Home is refreshed only after its access has been confirmed again.
  Future<void> _resume() async {
    await _auth.recheck();
    if (mounted &&
        ref.read(authControllerProvider).status == AccessStatus.ready &&
        ref.read(appRouterProvider).state.uri.path == '/home') {
      await ref.read(homeControllerProvider.notifier).refresh();
    }
  }

  /// A link from outside must not open a page on an older decision.
  @override
  Future<bool> didPushRouteInformation(RouteInformation routeInformation) {
    unawaited(_auth.recheck(concealProtected: true));
    return SynchronousFuture(false);
  }

  @override
  Widget build(BuildContext context) {
    final router = ref.watch(appRouterProvider);
    return MaterialApp.router(
      title: 'Karine',
      theme: KarineTheme.light,
      routerConfig: router,
      debugShowCheckedModeBanner: false,
    );
  }
}
