import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/auth_session.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/auth/presentation/pages/auth_blocked_page.dart';
import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/launch_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';
import 'package:karine_app/features/auth/presentation/pages/verify_email_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_detail_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_history_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_lobby_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_play_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_result_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_review_page.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';
import 'package:karine_app/features/duel/presentation/pages/ranked_queue_page.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';
import 'package:karine_app/features/home/presentation/pages/home_page.dart';
import 'package:karine_app/features/league/presentation/pages/league_history_page.dart';
import 'package:karine_app/features/league/presentation/pages/league_page.dart';
import 'package:karine_app/features/notifications/presentation/pages/notifications_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_history_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_result_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_review_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_session_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_setup_page.dart';
import 'package:karine_app/features/profile/presentation/pages/edit_profile_page.dart';
import 'package:karine_app/features/profile/presentation/pages/profile_page.dart';
import 'package:karine_app/features/profile/presentation/pages/settings_page.dart';
import 'package:karine_app/features/profile/presentation/pages/statistics_page.dart';
import 'package:karine_app/shared/widgets/karine_bottom_nav.dart';

import '../features/auth/auth_fakes.dart';
import '../features/duel/duel_fakes.dart';
import '../features/home/home_fakes.dart';
import '../features/league/league_fakes.dart';
import '../features/profile/profile_fakes.dart';

const _session = '/practice/session/$practiceIdA';
const _duel = '/duel/$duelIdA';

const _everyLocation = [
  ...['/', '/launch', '/login', '/register', '/verify-email'],
  ...['/forgot-password', '/home', '/profile', '/practice/session/1'],
  ...['/home?x=1', '/home#x', '/login?next=/home', 'karine://app/home'],
  ...['/practice', '/duel', '/league', '/notifications', '/unknown'],
  ...['/practice?x=1', '/practice?courseId=a&x=1', '/practice?courseId=a#x'],
  ...['/duel?courseId=a', '/profile/settings', '/practice/session/1/result'],
  ...[_session, '$_session/result', '$_session/review/0', '$_session/review'],
  ...['$_session?x=1', '$_session#x', '$_session/review/10'],
  ...['$_session/result?a=B', '$_session/review/-1', '$_session/other'],
  ...[_duel, '$_duel/play', '$_duel/result', '$_duel/review/0'],
  ...['$_duel?x=1', '$_duel#x', '$_duel/review/5', '$_duel/review'],
  ...['$_duel/ready', '$_duel/play?x=1', '/duel/1', '/duel/1/play'],
  ...['/duel/33333333-3333-1333-8333-333333333333', '/duel/ranked'],
  ...['/duel?mode=ranked', '/duel?mode=friendly', '/duel?mode=ranked&x=1'],
  ...['/duel?mode=ranked#x', '/duel/queue', '/duel/queue?x=1'],
  ...['/duel/queue/play', '/league/history', '/league/history?x=1'],
  ...['/league?x=1', '/league/2026-01-12', '/league/history/2026-01-12'],
  ...['/profile/statistics', '/profile/practice-history'],
  ...['/profile/duel-history', '/profile/edit', '/profile/uid-b'],
  ...['/profile?uid=uid-b', '/profile/edit?x=1', '/profile/edit#x'],
  ...['/notifications?x=1', '/notifications/1', '/notifications#x'],
];

Future<AppHarness> _openReady(
  WidgetTester tester, {
  HomeOverview? overview,
}) async {
  final harness = AppHarness(signedIn: sessionA);
  harness.repository.access = accessOf(SessionState.ready);
  harness.home.result = Success(overview ?? overviewOf());
  await harness.pump(tester);
  return harness;
}

Future<void> _go(WidgetTester tester, String location) async {
  AppHarness.router(tester).go(location);
  await settle(tester);
}

Future<void> _tapTab(WidgetTester tester, String label) async {
  await tester.tap(
    find.descendant(
      of: find.byType(KarineBottomNav),
      matching: find.text(label),
    ),
  );
  await settle(tester);
}

Future<void> _resume(WidgetTester tester) async {
  for (final state in [
    ...[AppLifecycleState.inactive, AppLifecycleState.hidden],
    ...[AppLifecycleState.paused, AppLifecycleState.hidden],
    ...[AppLifecycleState.inactive, AppLifecycleState.resumed],
  ]) {
    tester.binding.handleAppLifecycleStateChanged(state);
  }
  await settle(tester);
}

/// Opens each location and expects the page the decision allows.
Future<void> _expectOnly(
  WidgetTester tester,
  Map<String, Type> allowed, {
  required String fallback,
}) async {
  final router = AppHarness.router(tester);
  for (final location in _everyLocation) {
    router.go(location);
    await settle(tester);

    final expected = allowed.containsKey(location) ? location : fallback;
    expect(tester.takeException(), isNull, reason: location);
    expect(AppHarness.location(tester), expected, reason: location);
    expect(find.byType(allowed[expected]!), findsOneWidget, reason: location);
    expect(router.canPop(), isFalse, reason: location);
    if (!allowed.containsValue(HomePage)) {
      expect(find.byType(HomePage), findsNothing, reason: location);
    }
  }
}

const _duelPages = {
  _duel: DuelDetailPage,
  '$_duel/play': DuelPlayPage,
  '$_duel/result': DuelResultPage,
  '$_duel/review/0': DuelReviewPage,
};

/// A cold start of [sessionA] while maintenance is on.
Future<AppHarness> _openInMaintenance(
  WidgetTester tester, {
  void Function(AppHarness harness)? script,
}) async {
  final harness = AppHarness(signedIn: sessionA);
  harness.repository
    ..access = accessOf(SessionState.ready)
    ..config = configOf(maintenance: true);
  script?.call(harness);
  await harness.pump(tester);
  return harness;
}

void main() {
  testWidgets('has exactly the approved routes', (tester) async {
    await AppHarness().pump(tester);
    final routes = AppHarness.router(tester).configuration.routes;
    List<(String?, String, int)> describe(Iterable<RouteBase> routes) => [
      for (final route in routes.whereType<GoRoute>())
        (route.name, route.path, route.routes.length),
    ];
    expect(describe(routes), [
      ('ui-auth-001', '/launch', 0),
      ('ui-auth-002', '/login', 0),
      ('ui-auth-003', '/register', 0),
      ('ui-auth-004', '/verify-email', 0),
      ('ui-auth-005', '/forgot-password', 0),
      ('ui-notif-001', '/notifications', 0),
      ('ui-notif-002', '/notifications/:id', 0),
      ('ui-league-002', '/league/history', 0),
      ('ui-profile-002', '/profile/statistics', 0),
      ('ui-profile-003', '/profile/practice-history', 0),
      ('ui-profile-004', '/profile/duel-history', 0),
      ('ui-profile-005', '/profile/settings', 0),
      ('ui-profile-006', '/profile/edit', 0),
      ('ui-practice-002', '/practice/session/:id', 0),
      ('ui-practice-003', '/practice/session/:id/result', 0),
      ('ui-practice-004', '/practice/session/:id/review/:questionIndex', 0),
      ('ui-duel-003', '/duel/queue', 0),
      ('ui-duel-002', '/duel/:id', 0),
      ('ui-duel-004', '/duel/:id/play', 0),
      ('ui-duel-005', '/duel/:id/wait', 0),
      ('ui-duel-006', '/duel/:id/result', 0),
      ('ui-duel-007', '/duel/:id/review/:questionIndex', 0),
    ]);
    expect(describe(routes.whereType<ShellRoute>().single.routes), [
      ('ui-home-001', '/home', 0),
      ('ui-practice-001', '/practice', 0),
      ('ui-duel-001', '/duel', 0),
      ('ui-league-001', '/league', 0),
      ('ui-profile-001', '/profile', 0),
    ]);
  });

  // UI-AUTH-TC-001
  testWidgets('shows only the launch frame until access is known', (
    tester,
  ) async {
    final harness = AppHarness(signedIn: sessionA);
    harness.repository
      ..access = accessOf(SessionState.ready)
      ..gate = Completer();
    await harness.pump(tester);
    await _expectOnly(tester, {'/launch': LaunchPage}, fallback: '/launch');

    harness.repository.gate!.complete();
    await settle(tester);
    expect(AppHarness.location(tester), '/home');
    expect(find.byType(HomePage), findsOneWidget);
    // Dark icons stay readable on the light page after the dark launch.
    expect(SystemChrome.latestStyle, SystemUiOverlayStyle.dark);
  });

  // UI-AUTH-TC-014
  testWidgets('a guest reaches only the guest pages', (tester) async {
    await AppHarness().pump(tester);
    expect(AppHarness.location(tester), '/login');
    await _expectOnly(tester, {
      '/login': LoginPage,
      '/register': RegisterPage,
      '/forgot-password': ForgotPasswordPage,
    }, fallback: '/login');
  });

  // TC-AUTH-001/003, UI-AUTH-TC-002
  testWidgets('an incomplete account reaches only its next step', (
    tester,
  ) async {
    final harness = AppHarness(signedIn: sessionA);
    await harness.pump(tester);
    await _expectOnly(tester, {
      '/register': RegisterPage,
    }, fallback: '/register');

    harness.repository.access = accessOf(
      SessionState.emailVerificationRequired,
    );
    await harness.pump(tester);
    await _expectOnly(tester, {
      '/verify-email': VerifyEmailPage,
    }, fallback: '/verify-email');
  });

  testWidgets('a blocked account stays on the launch surface', (tester) async {
    final harness = AppHarness(signedIn: sessionA);
    harness.repository.access = accessOf(SessionState.accountSuspended);
    await harness.pump(tester);
    await _expectOnly(tester, {
      '/launch': AuthBlockedPage,
    }, fallback: '/launch');
  });

  testWidgets('a ready account reaches only the approved locations', (
    tester,
  ) async {
    final harness = await _openReady(tester);
    harness.duel
      ..states = [Success(betweenOf(0))]
      ..opened = [Success(openOf(0))];
    await _expectOnly(tester, {
      '/home': HomePage,
      '/duel': DuelLobbyPage,
      '/duel?mode=ranked': DuelLobbyPage,
      '/duel/queue': RankedQueuePage,
      '/league': LeaguePage,
      '/league/history': LeagueHistoryPage,
      '/profile': ProfilePage,
      '/profile/statistics': StatisticsPage,
      '/profile/practice-history': PracticeHistoryPage,
      '/profile/duel-history': DuelHistoryPage,
      '/profile/settings': SettingsPage,
      '/profile/edit': EditProfilePage,
      '/notifications': NotificationsPage,
      '/practice': PracticeSetupPage,
      _session: PracticeSessionPage,
      '$_session/result': PracticeResultPage,
      '$_session/review/0': PracticeReviewPage,
      ..._duelPages,
    }, fallback: '/home');
  });

  testWidgets('no protected page or data without access', (tester) async {
    for (final state in [
      SessionState.profileRequired,
      SessionState.emailVerificationRequired,
      SessionState.accountSuspended,
    ]) {
      final harness = AppHarness(signedIn: sessionA);
      harness.repository.access = accessOf(state);
      await harness.pump(tester);
      for (final location in _everyLocation) {
        await _go(tester, location);
        expect(find.byType(HomePage), findsNothing);
        expect(find.byType(NotificationsPage), findsNothing);
        expect(find.byType(KarineBottomNav), findsNothing);
      }
      expect(harness.home.calls, 0);
      expect(harness.practice.calls, isEmpty);
      expect(harness.duel.calls, isEmpty);
      expect(harness.league.calls, isEmpty);
      expect(harness.profile.calls, isEmpty);
      expect(harness.notifications.calls, isEmpty);
    }
  });

  // UI-HOME-TC-007/008
  testWidgets('five tabs show their page and the selected tab', (tester) async {
    final harness = await _openReady(tester);
    expect(harness.home.calls, 1);
    for (final (index, (label, path)) in [
      ('Ana sayfa', '/home'),
      ('Soru çöz', '/practice'),
      ('Düello', '/duel'),
      ('Lig', '/league'),
      ('Profil', '/profile'),
    ].indexed) {
      await _tapTab(tester, label);
      expect(AppHarness.location(tester), path);
      final nav = tester.widget<KarineBottomNav>(find.byType(KarineBottomNav));
      expect(nav.selectedIndex, index);
      expect(nav.dark, path == '/duel' || path == '/league');
      expect(
        SystemChrome.latestStyle,
        nav.dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
      );
    }
    // Coming back to Home loads the summary again (UI-HOME-TC-015).
    final calls = harness.home.calls;
    await _tapTab(tester, 'Ana sayfa');
    expect(harness.home.calls, calls + 1);
  });

  testWidgets('notifications have no tabs and lead back to Home', (
    tester,
  ) async {
    await _openReady(tester);
    await tester.tap(find.byIcon(Icons.notifications_none));
    await settle(tester);
    expect(AppHarness.location(tester), '/notifications');
    expect(find.text('Bildirimler'), findsOneWidget);
    expect(find.byType(KarineBottomNav), findsNothing);
    await tester.tap(find.byTooltip('Geri'));
    await settle(tester);
    expect(find.byType(HomePage), findsOneWidget);

    await _go(tester, '/notifications');
    await tester.binding.handlePopRoute();
    await settle(tester);
    expect(find.byType(HomePage), findsOneWidget);
  });

  testWidgets('a course is preselected only from the loaded list', (
    tester,
  ) async {
    await _openReady(tester);
    await tapText(tester, 'Medeni Hukuk');
    expect(AppHarness.location(tester), '/practice?courseId=medeni+hukuk%261');
    PracticeSetupPage page() =>
        tester.widget<PracticeSetupPage>(find.byType(PracticeSetupPage));
    expect(page().courseId, courseB.courseId);
    final nav = tester.widget<KarineBottomNav>(find.byType(KarineBottomNav));
    expect(nav.selectedIndex, 1);

    for (final (location, expected) in [
      ('/practice?courseId=missing', '/practice'),
      ('/practice?courseId=', '/practice'),
      ('/practice?courseId=anayasa-hukuku&courseId=x', '/practice'),
      ('/practice?courseId=anayasa-hukuku&next=/duel', '/home'),
      ('/practice?courseId=anayasa-hukuku#top', '/home'),
      (
        '/practice?courseId=anayasa-hukuku',
        '/practice?courseId=anayasa-hukuku',
      ),
    ]) {
      await _go(tester, location);
      expect(AppHarness.location(tester), expected, reason: location);
    }
    expect(page().courseId, courseA.courseId);
  });

  // The server, not the overview, decides whose session it is.
  testWidgets('a session opens from Home and by its own link', (tester) async {
    final harness = await _openReady(
      tester,
      overview: overviewOf(practice: practiceA),
    );
    await tapText(tester, 'Devam et');
    expect(AppHarness.location(tester), _session);
    expect(find.byType(PracticeSessionPage), findsOneWidget);
    expect(find.byType(KarineBottomNav), findsNothing);
    final calls = harness.home.calls;
    harness.home.result = Success(overviewOf());
    await tester.tap(find.byTooltip('Geri'));
    await settle(tester);
    expect(AppHarness.location(tester), '/home');
    expect(harness.home.calls, calls + 1);
    expect(find.text('Devam et'), findsNothing);

    await _go(tester, _session);
    expect(find.byType(PracticeSessionPage), findsOneWidget);
    expect(harness.practice.count('session'), 2);
  });

  testWidgets('another account never sees the open session', (tester) async {
    final harness = await _openReady(tester);
    await _go(tester, _session);
    expect(find.text('Soru kökü 1'), findsOneWidget);
    harness.practice.session = failed(AppErrorCode.accessDenied);
    const other = AuthSession(
      uid: 'uid-b',
      email: 'karine_test_002@example.test',
      emailVerified: true,
    );
    harness.repository
      ..current = other
      ..emit(const Success(other));
    await settle(tester);
    expect(find.text('Soru kökü 1'), findsNothing);
    await _go(tester, _session);
    expect(find.text('Soru kökü 1'), findsNothing);
    expect(find.text('Bu içeriğe artık ulaşılamıyor.'), findsOneWidget);
  });

  testWidgets('sign-out from Profile removes Home and its history', (
    tester,
  ) async {
    final harness = await _openReady(tester);
    await _tapTab(tester, 'Profil');
    await signOutFromPage(tester);

    expect(harness.repository.count('signOut'), 1);
    expect(AppHarness.location(tester), '/login');
    expect(AppHarness.router(tester).canPop(), isFalse);
    for (final location in ['/home', '/profile', '/notifications']) {
      await _go(tester, location);
      expect(find.byType(LoginPage), findsOneWidget);
      expect(find.byType(HomePage), findsNothing);
      expect(find.text('Merhaba, Ada.'), findsNothing);
    }
  });

  // UI-PROFILE-TC-002
  testWidgets('another account never sees the earlier profile', (tester) async {
    final harness = await _openReady(tester);
    await _tapTab(tester, 'Profil');
    expect(find.text('Ada Test'), findsOneWidget);
    final late = harness.profile.gate = Completer();
    AppHarness.router(tester).go('/profile/settings');
    await tester.pump();
    await tester.pump();
    harness.profile
      ..gate = null
      ..overview = Success(profileOf(firstName: 'Bora'));
    const other = AuthSession(
      uid: 'uid-b',
      email: 'karine_test_002@example.test',
      emailVerified: true,
    );
    harness.repository
      ..current = other
      ..emit(const Success(other));
    await settle(tester);
    late.complete();
    await settle(tester);
    await _go(tester, '/profile');
    expect(find.text('Bora Test'), findsOneWidget);
    expect(find.text('Ada Test'), findsNothing);
  });

  testWidgets('a refusal by the profile is judged by the access check', (
    tester,
  ) async {
    final harness = await _openReady(tester);
    harness.profile.overview = profileFailed(AppErrorCode.accountSuspended);
    harness.repository.access = accessOf(SessionState.accountSuspended);
    await _tapTab(tester, 'Profil');
    expect(find.byType(AuthBlockedPage), findsOneWidget);
  });

  testWidgets('returning to the app refreshes the open profile page', (
    tester,
  ) async {
    final harness = await _openReady(tester);
    for (final (location, calls) in [
      ('/profile', () => harness.profile.count('achievements')),
      ('/profile/statistics', () => harness.profile.count('overview')),
      ('/profile/settings', () => harness.profile.count('overview')),
      ('/profile/edit', () => harness.profile.count('overview')),
      ('/profile/practice-history', () => harness.practice.count('history')),
      ('/profile/duel-history', () => harness.duel.count('history')),
    ]) {
      await _go(tester, location);
      final before = calls();
      await _resume(tester);
      expect(calls(), before + 1, reason: location);
      expect(AppHarness.location(tester), location);
    }
  });

  testWidgets('a refusal by Home is judged by the access check', (
    tester,
  ) async {
    final harness = await _openReady(tester);
    harness.home.result = Failure(AppFailure(AppErrorCode.accountSuspended));
    harness.repository.access = accessOf(SessionState.accountSuspended);
    await _tapTab(tester, 'Profil');
    await _tapTab(tester, 'Ana sayfa');
    expect(find.byType(AuthBlockedPage), findsOneWidget);
    expect(find.text('Hesabına erişim şu anda kısıtlandı.'), findsOneWidget);
  });

  testWidgets('a disagreeing refusal shows an error without a loop', (
    tester,
  ) async {
    final harness = await _openReady(tester);
    harness.home.result = Failure(AppFailure(AppErrorCode.maintenance));
    await _tapTab(tester, 'Profil');
    await _tapTab(tester, 'Ana sayfa');
    expect(find.text('Ana sayfa yüklenemedi.'), findsOneWidget);
    expect(find.text('Merhaba, Ada.'), findsNothing);
    expect(harness.home.calls, 2);
    expect(harness.repository.count('getSessionState'), 2);
  });

  testWidgets('another account never sees the earlier summary', (tester) async {
    final harness = await _openReady(tester);
    await _tapTab(tester, 'Profil');
    final late = harness.home.gate = Completer();
    AppHarness.router(tester).go('/home');
    // The spinner of the running refresh never settles.
    await tester.pump();
    await tester.pump();
    harness.home.gate = null;
    harness.home.result = Success(overviewOf(firstName: 'Bora'));
    const other = AuthSession(
      uid: 'uid-b',
      email: 'karine_test_002@example.test',
      emailVerified: true,
    );
    harness.repository
      ..current = other
      ..emit(const Success(other));
    await settle(tester);
    late.complete(Success(overviewOf()));
    await settle(tester);
    expect(find.text('Merhaba, Bora.'), findsOneWidget);
    expect(find.text('Merhaba, Ada.'), findsNothing);
  });

  testWidgets('an ended session closes Home from the auth stream', (
    tester,
  ) async {
    final harness = AppHarness(signedIn: sessionA);
    harness.repository.access = accessOf(SessionState.ready);
    await harness.pump(tester);
    harness.repository.current = null;
    harness.repository.emit(const Success(null));
    await settle(tester);
    expect(AppHarness.location(tester), '/login');
  });

  testWidgets('returning to the app checks access again', (tester) async {
    final harness = AppHarness(signedIn: sessionA);
    harness.repository.access = accessOf(SessionState.ready);
    await harness.pump(tester);
    expect(harness.repository.count('getAppConfig'), 1);

    await _resume(tester);
    expect(harness.repository.count('getAppConfig'), 2);
    expect(harness.home.calls, 2);

    harness.repository.config = configOf(maintenance: true);
    await _resume(tester);
    expect(harness.repository.count('getAppConfig'), 3);
    expect(find.text('Bakım çalışması var.'), findsOneWidget);
    expect(find.byType(HomePage), findsNothing);

    harness.repository.config = configOf();
    await _resume(tester);
    expect(find.byType(HomePage), findsOneWidget);

    harness.repository.identityResult = failed(AppErrorCode.networkUnavailable);
    await _resume(tester);
    expect(find.text('İnternet bağlantısı yok.'), findsOneWidget);
    expect(find.byType(HomePage), findsNothing);
  });

  group('maintenance', () {
    testWidgets('a cold start offers only the running work', (tester) async {
      await _openInMaintenance(
        tester,
        script: (harness) {
          harness.home.result = Success(overviewOf(practice: practiceA));
          harness.duel
            ..lobbies = [
              Success(lobbyOf(incoming: [invitationOf()])),
            ]
            ..states = [Success(betweenOf(0, item: invitationOf()))];
        },
      );
      expect(AppHarness.location(tester), '/launch');
      expect(find.text('Bakım çalışması var.'), findsOneWidget);
      expect(find.text('Devam eden çalışmalar'), findsOneWidget);
      expect(find.byType(KarineBottomNav), findsNothing);

      await tapText(tester, 'Devam et');
      expect(AppHarness.location(tester), _session);
      expect(find.byType(PracticeSessionPage), findsOneWidget);
      await tester.tap(find.byTooltip('Geri'));
      await settle(tester);
      expect(AppHarness.location(tester), '/launch');

      await tapText(tester, 'bora_test ile düello');
      expect(AppHarness.location(tester), _duel);
      // An invitation can be refused, but nothing new starts.
      final accept = find.ancestor(
        of: find.text('Daveti kabul et'),
        matching: find.bySubtype<ButtonStyleButton>(),
      );
      expect(tester.widget<ButtonStyleButton>(accept).enabled, isFalse);
      expect(
        find.text('Bakım sırasında yeni düello kabul edilemez.'),
        findsOneWidget,
      );
      expect(find.text('Reddet'), findsOneWidget);
      await tester.tap(find.byTooltip('Geri'));
      await settle(tester);
      expect(AppHarness.location(tester), '/launch');
    });

    testWidgets('no other page opens', (tester) async {
      final harness = await _openInMaintenance(tester);
      expect(find.text('Devam eden çalışman yok.'), findsOneWidget);
      harness.duel
        ..states = [Success(betweenOf(0))]
        ..opened = [Success(openOf(0))];
      await _expectOnly(tester, {
        '/launch': AuthBlockedPage,
        _session: PracticeSessionPage,
        '$_session/result': PracticeResultPage,
        '$_session/review/0': PracticeReviewPage,
        '/duel/queue': RankedQueuePage,
        ..._duelPages,
      }, fallback: '/launch');
    });

    testWidgets('a running search and ranked duel can be finished', (
      tester,
    ) async {
      final harness = await _openInMaintenance(
        tester,
        script: (harness) => harness.duel
          ..lobbies = [
            Success(
              lobbyOf(
                activeRanked: duelItemOf(type: DuelType.ranked),
                queue: queueOf(RankedQueueStatus.waiting),
              ),
            ),
          ]
          ..results = [Success(duelResultOf(type: DuelType.ranked, lpDelta: 3))]
          ..queues = [Success(queueOf(RankedQueueStatus.waiting))],
      );
      expect(find.text('bora_test ile düello'), findsOneWidget);
      await tapText(tester, 'Rakip aranıyor');
      expect(AppHarness.location(tester), '/duel/queue');
      expect(find.text('Aramayı iptal et'), findsOneWidget);
      await _resume(tester);
      expect(AppHarness.location(tester), '/duel/queue');
      await tester.tap(find.byTooltip('Geri'));
      await settle(tester);
      expect(AppHarness.location(tester), '/launch');
      // The league itself is closed, so the verdict does not lead there.
      await _go(tester, '$_duel/result');
      expect(find.text('+3 LP'), findsOneWidget);
      expect(find.text('Lige git'), findsNothing);
      expect(harness.league.calls, isEmpty);
    });

    testWidgets('running work survives its start and end', (tester) async {
      final harness = await _openReady(tester);
      harness.duel.states = [Success(openOf(0))];
      await _go(tester, '$_duel/play');
      expect(find.text('Düello sorusu 1'), findsOneWidget);

      harness.repository.config = configOf(maintenance: true);
      await _resume(tester);
      expect(AppHarness.location(tester), '$_duel/play');
      expect(find.text('Düello sorusu 1'), findsOneWidget);
      harness.repository.config = configOf();
      await _resume(tester);
      expect(AppHarness.location(tester), '$_duel/play');

      harness.repository.config = configOf(maintenance: true);
      await _go(tester, '/duel');
      await _resume(tester);
      expect(AppHarness.location(tester), '/launch');
      harness.repository.config = configOf();
      await tapText(tester, 'Tekrar kontrol et');
      expect(AppHarness.location(tester), '/home');
    });

    testWidgets('a refused list says so without a loop', (tester) async {
      final harness = await _openInMaintenance(
        tester,
        script: (harness) =>
            harness.home.result = Failure(AppFailure(AppErrorCode.maintenance)),
      );
      expect(
        find.text('Devam eden çalışmaların tamamı yüklenemedi.'),
        findsOneWidget,
      );
      expect(find.text('Devam eden çalışman yok.'), findsNothing);
      expect(harness.home.calls, lessThan(4));
    });

    testWidgets('another account or a sign-out closes it', (tester) async {
      final harness = await _openInMaintenance(
        tester,
        script: (harness) => harness.duel
          ..lobbies = [
            Success(lobbyOf(active: [duelItemOf()])),
            Success(lobbyOf()),
          ]
          ..states = [Success(openOf(0))],
      );
      expect(find.text('bora_test ile düello'), findsOneWidget);
      const other = AuthSession(
        uid: 'uid-c',
        email: 'karine_test_003@example.test',
        emailVerified: true,
      );
      harness.repository
        ..current = other
        ..emit(const Success(other));
      await settle(tester);
      expect(find.text('bora_test ile düello'), findsNothing);
      await _go(tester, '$_duel/play');
      harness.repository
        ..current = null
        ..emit(const Success(null));
      await settle(tester);
      expect(AppHarness.location(tester), '/login');
      expect(find.text('Düello sorusu 1'), findsNothing);
    });
  });

  group('league membership', () {
    // UI-LEAGUE-TC-001
    testWidgets('a missing one is asked for once and refreshes Home', (
      tester,
    ) async {
      final harness = AppHarness(signedIn: sessionA);
      harness.repository.access = accessOf(SessionState.ready);
      harness.league
        ..gate = Completer()
        ..ensured = [Success(leagueOf())];
      await harness.pump(tester);
      expect(harness.home.calls, 1);
      harness.home.result = Success(overviewOf(card: readyCard()));
      harness.league.gate!.complete();
      await settle(tester);
      expect(harness.home.calls, 2);
      expect(harness.league.count('ensure'), 1);
      expect(harness.league.count('overview'), 0);

      await _tapTab(tester, 'Profil');
      await _tapTab(tester, 'Ana sayfa');
      expect(harness.league.count('ensure'), 1);
    });

    testWidgets('one that stays pending causes no loop', (tester) async {
      final harness = await _openReady(tester);
      expect(harness.home.calls, 1);
      expect(harness.league.count('ensure'), 1);
      harness.league.ensured = [Success(leagueOf())];
      await _resume(tester);
      // Home still says pending; the known membership is not asked again.
      expect(harness.home.calls, lessThan(5));
      expect(harness.league.count('ensure'), lessThan(4));
    });

    testWidgets('another account never sees the earlier league', (
      tester,
    ) async {
      final harness = await _openReady(
        tester,
        overview: overviewOf(card: readyCard()),
      );
      harness.league.overviews = [Success(leagueOf(lp: 9))];
      await _tapTab(tester, 'Lig');
      expect(find.text('1. sıra · 9 LP'), findsOneWidget);
      harness.league.overviews = [leagueFailed(AppErrorCode.internalError)];
      const other = AuthSession(
        uid: 'uid-b',
        email: 'karine_test_002@example.test',
        emailVerified: true,
      );
      harness.repository
        ..current = other
        ..emit(const Success(other));
      await settle(tester);
      await _go(tester, '/league');
      expect(find.byType(LeaguePage), findsOneWidget);
      expect(find.textContaining('9 LP'), findsNothing);
    });
  });

  testWidgets('an outside link to Home waits for a new decision', (
    tester,
  ) async {
    final harness = AppHarness(signedIn: sessionA);
    harness.repository.access = accessOf(SessionState.ready);
    await harness.pump(tester);
    harness.repository
      ..access = accessOf(SessionState.accountSuspended)
      ..gate = Completer();

    await tester.binding.defaultBinaryMessenger.handlePlatformMessage(
      SystemChannels.navigation.name,
      SystemChannels.navigation.codec.encodeMethodCall(
        const MethodCall('pushRouteInformation', {'location': '/home'}),
      ),
      (_) {},
    );
    await settle(tester);
    expect(find.byType(LaunchPage), findsOneWidget);
    expect(find.byType(HomePage), findsNothing);

    harness.repository.gate!.complete();
    await settle(tester);
    expect(find.byType(AuthBlockedPage), findsOneWidget);
  });
}
