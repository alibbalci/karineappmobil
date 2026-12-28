import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/routing/app_router.dart';
import 'package:karine_app/features/auth/domain/usecases/resolve_access.dart';
import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_lobby_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_play_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_result_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/ranked_queue_controller.dart';
import 'package:karine_app/features/home/presentation/controllers/home_controller.dart';
import 'package:karine_app/features/league/presentation/controllers/league_controller.dart';
import 'package:karine_app/features/league/presentation/controllers/league_history_controller.dart';
import 'package:karine_app/features/notifications/presentation/controllers/notification_controller.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_history_controller.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_review_controller.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_session_controller.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_setup_controller.dart';
import 'package:karine_app/features/profile/presentation/controllers/profile_controller.dart';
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
    final isWorkAllowed =
        access.status == AccessStatus.ready ||
        access.status == AccessStatus.maintenance;
    if (!isWorkAllowed || uid == null) {
      return;
    }
    final page = ref.read(appRouterProvider).state;
    final id = page.pathParameters['id'] ?? '';
    final sessionKey = (uid: uid, sessionId: id);
    final duelKey = (uid: uid, duelId: id);
    final duelLobby = duelLobbyControllerProvider(uid).notifier;
    await switch (page.topRoute?.name) {
      'ui-home-001' => ref.read(homeControllerProvider.notifier).refresh(),
      // During maintenance this page lists the running work.
      'ui-auth-001' => Future.wait([
        ref.read(homeControllerProvider.notifier).load(uid),
        ref.read(duelLobby).load(),
      ]),
      'ui-duel-001' => Future.wait([
        ref.read(duelLobby).load(),
        ref.read(duelLobby).loadHistory(),
      ]),
      'ui-duel-002' || 'ui-duel-005' =>
        ref.read(duelControllerProvider(duelKey).notifier).load(),
      'ui-duel-003' =>
        ref.read(rankedQueueControllerProvider(uid).notifier).load(),
      'ui-duel-004' =>
        ref.read(duelPlayControllerProvider(duelKey).notifier).load(),
      'ui-duel-006' || 'ui-duel-007' =>
        ref.read(duelResultControllerProvider(duelKey).notifier).load(),
      'ui-league-001' => ref.read(leagueControllerProvider.notifier).load(uid),
      'ui-league-002' =>
        ref.read(leagueHistoryControllerProvider(uid).notifier).load(),
      'ui-notif-001' =>
        ref.read(notificationControllerProvider.notifier).load(uid),
      'ui-notif-002' =>
        ref.read(notificationControllerProvider.notifier).checkAnnouncement(id),
      'ui-practice-001' =>
        ref.read(practiceSetupControllerProvider(uid).notifier).load(),
      'ui-practice-002' =>
        ref.read(practiceSessionControllerProvider(sessionKey).notifier).load(),
      'ui-practice-003' || 'ui-practice-004' =>
        ref.read(practiceReviewControllerProvider(sessionKey).notifier).load(),
      'ui-profile-001' =>
        ref.read(profileControllerProvider.notifier).load(uid),
      'ui-profile-002' || 'ui-profile-005' || 'ui-profile-006' =>
        ref.read(profileControllerProvider.notifier).loadOverview(uid),
      'ui-profile-003' =>
        ref.read(practiceHistoryControllerProvider(uid).notifier).load(),
      'ui-profile-004' => ref.read(duelLobby).loadHistory(),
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
