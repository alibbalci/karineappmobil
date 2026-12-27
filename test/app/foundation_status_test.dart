import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/app/app.dart';
import 'package:karine_app/app/foundation/foundation_status_page.dart';

const _title = 'Karine';
const _status = 'Kurulum aşaması\nYerel geliştirme';

void _setViewport(WidgetTester tester, Size size) {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = size;
  addTearDown(tester.view.reset);
}

Future<void> _pumpApp(WidgetTester tester) async {
  await tester.pumpWidget(const ProviderScope(child: KarineApp()));
  await tester.pumpAndSettle(
    const Duration(milliseconds: 100),
    EnginePhase.sendSemanticsUpdate,
    const Duration(seconds: 5),
  );
}

void main() {
  // TC-SETUP-001
  testWidgets('renders the closed local foundation', (tester) async {
    _setViewport(tester, const Size(390, 844));
    await _pumpApp(tester);

    expect(find.text(_title), findsOneWidget);
    expect(find.text(_status), findsOneWidget);
    expect(find.byType(MaterialApp), findsOneWidget);
    expect(find.byType(FoundationStatusPage), findsOneWidget);
    expect(find.byType(TextField), findsNothing);
    expect(find.byType(ElevatedButton), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsNothing);

    final router = GoRouter.of(
      tester.element(find.byType(FoundationStatusPage)),
    );
    expect(router.routeInformationProvider.value.uri.toString(), '/launch');
  });

  // TC-SETUP-002
  testWidgets('foundation fits a narrow viewport', (tester) async {
    const viewport = Size(320, 568);
    _setViewport(tester, viewport);
    await _pumpApp(tester);

    expect(tester.takeException(), isNull);
    for (final text in [_title, _status]) {
      final finder = find.text(text);
      expect(finder.hitTestable(), findsOneWidget);
      final rect = tester.getRect(finder);
      expect(rect.left, greaterThanOrEqualTo(0));
      expect(rect.top, greaterThanOrEqualTo(0));
      expect(rect.right, lessThanOrEqualTo(viewport.width));
      expect(rect.bottom, lessThanOrEqualTo(viewport.height));
    }
  });
}
