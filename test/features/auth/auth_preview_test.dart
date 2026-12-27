import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/app/app.dart';
import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/launch_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/theme/karine_theme.dart';

const _notice = 'Yerel önizleme — hesap işlemleri henüz etkin değil.';

void _setViewport(WidgetTester tester, Size size, {double textScale = 1}) {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = size;
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.view.reset);
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
}

Future<void> _settle(WidgetTester tester) => tester.pumpAndSettle(
  const Duration(milliseconds: 100),
  EnginePhase.sendSemanticsUpdate,
  const Duration(seconds: 5),
);

Future<void> _pumpApp(WidgetTester tester) async {
  await tester.pumpWidget(
    ProviderScope(key: UniqueKey(), child: const KarineApp()),
  );
  await _settle(tester);
}

Future<void> _tapText(WidgetTester tester, String text) async {
  final finder = find.text(text);
  await tester.ensureVisible(finder);
  await _settle(tester);
  await tester.tap(finder);
  await _settle(tester);
}

List<String> _svgAssets(WidgetTester tester) => [
  for (final picture in tester.widgetList<SvgPicture>(find.byType(SvgPicture)))
    (picture.bytesLoader as SvgAssetLoader).assetName,
];

List<String> _fieldLabels(WidgetTester tester) => [
  for (final field in tester.widgetList<AuthField>(find.byType(AuthField)))
    field.label,
];

void _expectClosedSubmit(WidgetTester tester, String label) {
  final button = find.widgetWithText(FilledButton, label);
  expect(tester.widget<FilledButton>(button).onPressed, isNull);
  expect(find.byType(FilledButton), findsOneWidget);
  expect(find.text(_notice), findsOneWidget);
  expect(find.byType(CircularProgressIndicator), findsNothing);
  expect(find.byType(SnackBar), findsNothing);
}

void main() {
  // TC-UI-FOUNDATION-001
  testWidgets('shows original Karine brand and login form', (tester) async {
    final semantics = tester.ensureSemantics();
    _setViewport(tester, const Size(390, 844));
    await _pumpApp(tester);

    expect(find.byType(LoginPage), findsOneWidget);
    expect(find.bySemanticsLabel('Karine'), findsOneWidget);
    expect(_svgAssets(tester), [
      'assets/brand/mark-small-light.svg',
      'assets/brand/mark-full-dark.svg',
    ]);
    expect(find.text('Tekrar hoş geldin'), findsOneWidget);
    expect(_fieldLabels(tester), ['E-posta', 'Şifre']);
    expect(find.text('ornek@eposta.com'), findsOneWidget);
    for (final field in tester.widgetList<TextField>(find.byType(TextField))) {
      expect(field.controller!.text, isEmpty);
    }
    expect(find.bySemanticsLabel(RegExp('^E-posta')), findsOneWidget);
    expect(find.bySemanticsLabel('Şifre'), findsOneWidget);
    expect(
      tester
          .widget<TextButton>(
            find.widgetWithText(TextButton, 'Şifremi unuttum'),
          )
          .onPressed,
      isNotNull,
    );
    expect(
      tester
          .widget<OutlinedButton>(
            find.widgetWithText(OutlinedButton, 'Hesap oluştur'),
          )
          .onPressed,
      isNotNull,
    );
    _expectClosedSubmit(tester, 'Giriş yap');
    semantics.dispose();
  });

  // TC-UI-FOUNDATION-002
  testWidgets('opens registration and returns to login', (tester) async {
    _setViewport(tester, const Size(390, 844));
    await _pumpApp(tester);
    await _tapText(tester, 'Hesap oluştur');

    expect(find.byType(RegisterPage), findsOneWidget);
    expect(_fieldLabels(tester), [
      'Ad',
      'Soyad',
      'Kullanıcı adı',
      'E-posta',
      'Şifre',
      'Şifre tekrarı',
    ]);
    expect(
      find.text('3–20 karakter; küçük harf, rakam veya _'),
      findsOneWidget,
    );
    expect(
      find.text('En az 8 karakter, büyük harf, küçük harf ve rakam.'),
      findsOneWidget,
    );
    expect(
      find.text('Kullanıcı adını daha sonra değiştiremezsin.'),
      findsOneWidget,
    );
    _expectClosedSubmit(tester, 'Kayıt ol');

    await _tapText(tester, 'Giriş ekranına dön');
    expect(find.byType(LoginPage), findsOneWidget);
    expect(find.byType(RegisterPage), findsNothing);
  });

  // TC-UI-FOUNDATION-003
  testWidgets('opens reset form without sending email', (tester) async {
    final semantics = tester.ensureSemantics();
    _setViewport(tester, const Size(390, 844));
    await _pumpApp(tester);
    await _tapText(tester, 'Şifremi unuttum');

    expect(find.byType(ForgotPasswordPage), findsOneWidget);
    expect(_svgAssets(tester), ['assets/brand/mark-small-light.svg']);
    expect(find.text('Şifremi unuttum'), findsOneWidget);
    expect(find.text('Şifreni sıfırla'), findsOneWidget);
    expect(
      find.text(
        'E-posta adresini gir. Uygunsa şifre sıfırlama bağlantısı '
        'gönderilecek.',
      ),
      findsOneWidget,
    );
    expect(_fieldLabels(tester), ['E-posta']);
    await tester.enterText(find.byType(TextField), 'ornek@eposta.com');
    await _settle(tester);
    _expectClosedSubmit(tester, 'Bağlantı gönder');

    await tester.tap(find.bySemanticsLabel('Geri'));
    await _settle(tester);
    expect(find.byType(LoginPage), findsOneWidget);
    expect(find.byType(ForgotPasswordPage), findsNothing);

    await _tapText(tester, 'Şifremi unuttum');
    await _tapText(tester, 'Giriş ekranına dön');
    expect(find.byType(LoginPage), findsOneWidget);
    expect(find.byType(ForgotPasswordPage), findsNothing);
    semantics.dispose();
  });

  // TC-UI-FOUNDATION-004
  testWidgets('password visibility is independent', (tester) async {
    final semantics = tester.ensureSemantics();
    _setViewport(tester, const Size(390, 1400));
    await _pumpApp(tester);
    await _tapText(tester, 'Hesap oluştur');

    List<bool> obscured() => [
      for (final field
          in tester.widgetList<TextField>(find.byType(TextField)).skip(4))
        field.obscureText,
    ];
    final show = find.bySemanticsLabel('Şifreyi göster');
    final hide = find.bySemanticsLabel('Şifreyi gizle');
    expect(obscured(), [true, true]);
    expect(show, findsNWidgets(2));
    for (final button in tester.widgetList<IconButton>(
      find.byType(IconButton),
    )) {
      final size = tester.getSize(find.byWidget(button));
      expect(size.shortestSide, greaterThanOrEqualTo(48));
    }

    await tester.tap(show.first);
    await _settle(tester);
    expect(obscured(), [false, true]);

    await tester.tap(show);
    await _settle(tester);
    expect(obscured(), [false, false]);

    await tester.tap(hide.first);
    await _settle(tester);
    expect(obscured(), [true, false]);

    await tester.tap(hide);
    await _settle(tester);
    expect(obscured(), [true, true]);
    semantics.dispose();
  });

  // TC-UI-FOUNDATION-005
  testWidgets('auth pages fit narrow large-text viewport', (tester) async {
    const viewport = Size(320, 568);
    _setViewport(tester, viewport, textScale: 1.3);
    const pages = [
      (null, 'Giriş yap', 'Hesap oluştur'),
      ('Hesap oluştur', 'Kayıt ol', 'Giriş ekranına dön'),
      ('Şifremi unuttum', 'Bağlantı gönder', 'Giriş ekranına dön'),
    ];
    for (final (link, submit, lastAction) in pages) {
      await _pumpApp(tester);
      if (link != null) {
        await _tapText(tester, link);
      }
      expect(tester.takeException(), isNull, reason: submit);

      for (final text in [submit, lastAction]) {
        final finder = find.text(text);
        await tester.scrollUntilVisible(
          finder,
          100,
          scrollable: find
              .descendant(
                of: find.byType(SingleChildScrollView),
                matching: find.byType(Scrollable),
              )
              .first,
        );
        await _settle(tester);

        expect(finder.hitTestable(), findsOneWidget, reason: text);
        final rect = tester.getRect(finder);
        expect(rect.left, greaterThanOrEqualTo(0), reason: text);
        expect(rect.right, lessThanOrEqualTo(viewport.width), reason: text);
      }
      expect(tester.takeException(), isNull, reason: submit);
    }
  });

  // TC-UI-FOUNDATION-006
  testWidgets('renders dark launch brand from local assets', (tester) async {
    final semantics = tester.ensureSemantics();
    _setViewport(tester, const Size(390, 844));
    await tester.pumpWidget(
      MaterialApp(theme: KarineTheme.light, home: const LaunchPage()),
    );
    await _settle(tester);

    final decoration = tester
        .widgetList<DecoratedBox>(
          find.descendant(
            of: find.byType(LaunchPage),
            matching: find.byType(DecoratedBox),
          ),
        )
        .map((box) => box.decoration)
        .whereType<BoxDecoration>()
        .singleWhere((decoration) => decoration.gradient != null);
    final gradient = decoration.gradient! as RadialGradient;
    expect(gradient.colors, const [
      Color(0xFF2B5341),
      KarineColors.primary,
      KarineColors.darkBase,
    ]);
    expect(gradient.stops, [0, 0.55, 1]);
    expect(_svgAssets(tester), ['assets/brand/mark-full-dark.svg']);
    expect(tester.getSize(find.byType(SvgPicture)), const Size.square(185));
    final letters = tester
        .widgetList<RichText>(find.byType(RichText))
        .map((text) => text.text.toPlainText());
    expect(letters.join(), 'KARINE');
    expect(find.bySemanticsLabel('Karine'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(tester.binding.transientCallbackCount, 0);

    await tester.pump(const Duration(seconds: 5));
    expect(find.byType(LaunchPage), findsOneWidget);
    semantics.dispose();
  });
}
