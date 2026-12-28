import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/auth/presentation/pages/auth_blocked_page.dart';
import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/launch_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';
import 'package:karine_app/features/auth/presentation/pages/verify_email_page.dart';
import 'package:karine_app/features/home/presentation/pages/home_entry_page.dart';

import '../features/auth/auth_fakes.dart';

const _everyLocation = [
  ...['/', '/launch', '/login', '/register', '/verify-email'],
  ...['/forgot-password', '/home', '/profile', '/practice/session/1'],
  ...['/home?x=1', '/home#x', '/login?next=/home', 'karine://app/home'],
];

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
    if (!allowed.containsValue(HomeEntryPage)) {
      expect(find.byType(HomeEntryPage), findsNothing, reason: location);
    }
  }
}

void main() {
  testWidgets('has exactly the approved routes', (tester) async {
    await AppHarness().pump(tester);
    expect(
      [
        for (final route in AppHarness.router(
          tester,
        ).configuration.routes.cast<GoRoute>())
          (route.name, route.path, route.routes.length),
      ],
      [
        ('ui-auth-001', '/launch', 0),
        ('ui-auth-002', '/login', 0),
        ('ui-auth-003', '/register', 0),
        ('ui-auth-004', '/verify-email', 0),
        ('ui-auth-005', '/forgot-password', 0),
        ('home', '/home', 0),
      ],
    );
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
    expect(find.byType(HomeEntryPage), findsOneWidget);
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

  testWidgets('a ready account always lands on Home', (tester) async {
    final harness = AppHarness(signedIn: sessionA);
    harness.repository.access = accessOf(SessionState.ready);
    await harness.pump(tester);
    await _expectOnly(tester, {'/home': HomeEntryPage}, fallback: '/home');
  });

  testWidgets('sign-out removes Home and its history', (tester) async {
    final harness = AppHarness(signedIn: sessionA);
    harness.repository.access = accessOf(SessionState.ready);
    await harness.pump(tester);
    await tapText(tester, 'Oturumu kapat');

    expect(harness.repository.count('signOut'), 1);
    expect(AppHarness.location(tester), '/login');
    expect(AppHarness.router(tester).canPop(), isFalse);
    AppHarness.router(tester).go('/home');
    await settle(tester);
    expect(find.byType(LoginPage), findsOneWidget);
    expect(find.byType(HomeEntryPage), findsNothing);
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

    Future<void> resume() async {
      for (final state in [
        ...[AppLifecycleState.inactive, AppLifecycleState.hidden],
        ...[AppLifecycleState.paused, AppLifecycleState.hidden],
        ...[AppLifecycleState.inactive, AppLifecycleState.resumed],
      ]) {
        tester.binding.handleAppLifecycleStateChanged(state);
      }
      await settle(tester);
    }

    harness.repository.config = configOf(maintenance: true);
    await resume();
    expect(harness.repository.count('getAppConfig'), 2);
    expect(find.text('Bakım çalışması var.'), findsOneWidget);
    expect(find.byType(HomeEntryPage), findsNothing);

    harness.repository.config = configOf();
    await resume();
    expect(find.byType(HomeEntryPage), findsOneWidget);

    harness.repository.identityResult = failed(AppErrorCode.networkUnavailable);
    await resume();
    expect(find.text('İnternet bağlantısı yok.'), findsOneWidget);
    expect(find.byType(HomeEntryPage), findsNothing);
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
    expect(find.byType(HomeEntryPage), findsNothing);

    harness.repository.gate!.complete();
    await settle(tester);
    expect(find.byType(AuthBlockedPage), findsOneWidget);
  });
}
