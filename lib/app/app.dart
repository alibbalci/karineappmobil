import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/routing/app_router.dart';
import 'package:karine_app/features/auth/domain/usecases/resolve_access.dart';
import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/home/presentation/controllers/home_controller.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_review_controller.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_session_controller.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_setup_controller.dart';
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

  /// The visible page is refreshed only after its access has been confirmed
  /// again.
  Future<void> _resume() async {
    await _auth.recheck();
    if (!mounted) {
      return;
    }
    final access = ref.read(authControllerProvider);
    final uid = access.session?.uid;
    if (access.status != AccessStatus.ready || uid == null) {
      return;
    }
    final page = ref.read(appRouterProvider).state;
    final sessionKey = (uid: uid, sessionId: page.pathParameters['id'] ?? '');
    await switch (page.topRoute?.name) {
      'ui-home-001' => ref.read(homeControllerProvider.notifier).refresh(),
      'ui-practice-001' =>
        ref.read(practiceSetupControllerProvider(uid).notifier).load(),
      'ui-practice-002' =>
        ref.read(practiceSessionControllerProvider(sessionKey).notifier).load(),
      'ui-practice-003' || 'ui-practice-004' =>
        ref.read(practiceReviewControllerProvider(sessionKey).notifier).load(),
      _ => Future<void>.value(),
    };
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
