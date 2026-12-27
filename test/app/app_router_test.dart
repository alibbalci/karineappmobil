import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/app/app.dart';
import 'package:karine_app/app/foundation/foundation_status_page.dart';
import 'package:karine_app/app/routing/app_router.dart';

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
  // TC-SETUP-003
  testWidgets('starts at the launch route', (tester) async {
    final router = await _pumpFreshApp(tester);

    expect(_location(router), '/launch');
    final route = router.configuration.routes.single as GoRoute;
    expect(route.path, '/launch');
    expect(route.name, 'ui-auth-001');
    expect(route.routes, isEmpty);
  });

  // TC-SETUP-004
  testWidgets('redirects every non-launch location to launch', (tester) async {
    const locations = [
      '/home',
      '/profile',
      '/unknown',
      '/launch?next=/home',
      '/launch#x',
      '/',
    ];
    final seenRouters = <GoRouter>{};
    for (final location in locations) {
      final router = await _pumpFreshApp(tester);
      expect(seenRouters.add(router), isTrue, reason: location);

      router.go(location);
      await _settle(tester);

      expect(tester.takeException(), isNull, reason: location);
      expect(_location(router), '/launch', reason: location);
      expect(
        find.byType(FoundationStatusPage),
        findsOneWidget,
        reason: location,
      );
      expect(find.byType(Scaffold), findsOneWidget, reason: location);
      expect(router.canPop(), isFalse, reason: location);
    }
  });
}
