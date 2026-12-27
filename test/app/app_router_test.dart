import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/app/app.dart';
import 'package:karine_app/app/routing/app_router.dart';
import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/launch_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';

Future<void> _settle(WidgetTester tester) => tester.pumpAndSettle(
  const Duration(milliseconds: 100),
  EnginePhase.sendSemanticsUpdate,
  const Duration(seconds: 5),
);

Future<GoRouter> _pumpFreshApp(WidgetTester tester) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = const Size(390, 844);
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(key: UniqueKey(), child: const KarineApp()),
  );
  await _settle(tester);
  final context = tester.element(find.byType(KarineApp));
  return ProviderScope.containerOf(context).read(appRouterProvider);
}

String _location(GoRouter router) =>
    router.routeInformationProvider.value.uri.toString();

void main() {
  // TC-UI-FOUNDATION-007
  testWidgets('only guest preview routes are available', (tester) async {
    final router = await _pumpFreshApp(tester);
    expect(_location(router), '/login');
    expect(find.byType(LoginPage), findsOneWidget);
    expect(
      [
        for (final route in router.configuration.routes.cast<GoRoute>())
          (route.name, route.path, route.routes.length),
      ],
      [
        ('ui-auth-001', '/launch', 0),
        ('ui-auth-002', '/login', 0),
        ('ui-auth-003', '/register', 0),
        ('ui-auth-005', '/forgot-password', 0),
      ],
    );

    const pages = {
      '/launch': LaunchPage,
      '/login': LoginPage,
      '/register': RegisterPage,
      '/forgot-password': ForgotPasswordPage,
    };
    for (final MapEntry(key: location, value: page) in pages.entries) {
      router.go(location);
      await _settle(tester);

      expect(_location(router), location);
      expect(find.byType(page), findsOneWidget, reason: location);
    }

    const rejected = [
      '/',
      '/home',
      '/verify-email',
      '/profile',
      '/practice/session/1',
      '/unknown',
      '/register?next=/home',
      '/launch#x',
      '/login?email=x',
      'karine://app/register',
    ];
    final seenRouters = {router};
    for (final location in rejected) {
      final fresh = await _pumpFreshApp(tester);
      expect(seenRouters.add(fresh), isTrue, reason: location);
      fresh.go('/register');
      await _settle(tester);

      fresh.go(location);
      await _settle(tester);

      expect(tester.takeException(), isNull, reason: location);
      expect(_location(fresh), '/login', reason: location);
      expect(find.byType(LoginPage), findsOneWidget, reason: location);
      expect(find.byType(Scaffold), findsOneWidget, reason: location);
      expect(fresh.canPop(), isFalse, reason: location);
    }
  });
}
