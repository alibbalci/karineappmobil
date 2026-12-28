import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/auth_session.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/auth/presentation/pages/auth_blocked_page.dart';
import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/launch_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';
import 'package:karine_app/features/auth/presentation/pages/verify_email_page.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/home/presentation/pages/home_entry_page.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/theme/karine_theme.dart';

import 'auth_fakes.dart';

const _password = 'Test1234';
const _usernameTaken =
    'Bu kullanıcı adı kullanılıyor. Başka bir kullanıcı adı seç.';

final _validForm = {
  'Ad': 'Ada',
  'Soyad': 'Test',
  'Kullanıcı adı': 'karine_test_001',
  'E-posta': sessionA.email,
  'Şifre': _password,
  'Şifre tekrarı': _password,
};

Finder _input(String label) => find.descendant(
  of: find.byWidgetPredicate(
    (widget) => widget is AuthField && widget.label == label,
  ),
  matching: find.byType(TextField),
);

Future<void> _fill(WidgetTester tester, Map<String, String> values) async {
  for (final MapEntry(key: label, value: text) in values.entries) {
    await tester.ensureVisible(_input(label));
    await tester.enterText(_input(label), text);
  }
  await settle(tester);
}

String _textIn(WidgetTester tester, String label) =>
    tester.widget<TextField>(_input(label)).controller!.text;

List<String> _fieldLabels(WidgetTester tester) => [
  for (final field in tester.widgetList<AuthField>(find.byType(AuthField)))
    field.label,
];

List<String> _svgAssets(WidgetTester tester) => [
  for (final picture in tester.widgetList<SvgPicture>(find.byType(SvgPicture)))
    (picture.bytesLoader as SvgAssetLoader).assetName,
];

bool _isEnabled(WidgetTester tester, String label) => tester
    .widget<ButtonStyleButton>(
      find.ancestor(
        of: find.text(label),
        matching: find.bySubtype<ButtonStyleButton>(),
      ),
    )
    .enabled;

Future<AppHarness> _openRegister(WidgetTester tester) async {
  final harness = AppHarness();
  await harness.pump(tester);
  await tapText(tester, 'Hesap oluştur');
  return harness;
}

void main() {
  group('login', () {
    // UI-AUTH-TC-016/020, TC-UI-FOUNDATION-001
    testWidgets('shows the original brand, form and active actions', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await AppHarness().pump(tester);

      expect(find.byType(LoginPage), findsOneWidget);
      expect(find.bySemanticsLabel('Karine'), findsOneWidget);
      expect(_svgAssets(tester), [
        'assets/brand/mark-small-light.svg',
        'assets/brand/mark-full-dark.svg',
      ]);
      expect(find.text('Tekrar hoş geldin'), findsOneWidget);
      expect(_fieldLabels(tester), ['E-posta', 'Şifre']);
      expect(find.bySemanticsLabel(RegExp('^E-posta')), findsOneWidget);
      for (final label in ['Giriş yap', 'Hesap oluştur', 'Şifremi unuttum']) {
        expect(_isEnabled(tester, label), isTrue, reason: label);
      }
      final button = find.byType(FilledButton);
      final material = tester.widget<Material>(
        find.descendant(of: button, matching: find.byType(Material)).first,
      );
      expect(material.color, KarineColors.primary);
      expect(find.textContaining('önizleme'), findsNothing);
      expect(find.textContaining('Google'), findsNothing);
      expect(find.textContaining('Apple'), findsNothing);
      semantics.dispose();
    });

    // UI-AUTH-TC-003
    testWidgets('validates before any provider call', (tester) async {
      final harness = AppHarness();
      await harness.pump(tester);
      await tapText(tester, 'Giriş yap');
      expect(find.text('E-posta adresini gir.'), findsOneWidget);
      expect(find.text('Şifreni gir.'), findsOneWidget);

      await _fill(tester, {'E-posta': 'ali@example', 'Şifre': 'x'});
      expect(find.text('Şifreni gir.'), findsNothing);
      await tapText(tester, 'Giriş yap');
      expect(find.text('Geçerli bir e-posta adresi gir.'), findsOneWidget);
      expect(harness.repository.calls, isEmpty);
    });

    // UI-AUTH-TC-004/018, SEC-AUTH-TC-010
    testWidgets('shows safe errors and allows another try', (tester) async {
      final harness = AppHarness();
      await harness.pump(tester);
      await _fill(tester, {'E-posta': sessionA.email, 'Şifre': 'kısa'});
      const texts = {
        AppErrorCode.credentialsRejected: 'E-posta veya şifre hatalı.',
        AppErrorCode.networkUnavailable: 'Bağlantı hatası. Tekrar dene.',
        AppErrorCode.rateLimited:
            'Çok fazla deneme yapıldı. Bir süre sonra tekrar dene.',
        AppErrorCode.unexpected: 'Bir sorun oluştu. Tekrar dene.',
      };
      for (final MapEntry(key: code, value: text) in texts.entries) {
        harness.repository.signInResult = failed(code);
        await tapText(tester, 'Giriş yap');
        expect(find.text(text), findsOneWidget, reason: code.name);
        expect(find.byType(LoginPage), findsOneWidget);
        expect(_textIn(tester, 'E-posta'), sessionA.email);
      }
    });

    // UI-AUTH-TC-017
    testWidgets('runs one request at a time and opens Home', (tester) async {
      final harness = AppHarness();
      await harness.pump(tester);
      harness.repository
        ..access = accessOf(SessionState.ready)
        ..gate = Completer();
      await _fill(tester, {'E-posta': sessionA.email, 'Şifre': _password});
      await tester.ensureVisible(find.text('Giriş yap'));
      await tester.tap(find.text('Giriş yap'));
      await tester.tap(find.text('Giriş yap'));
      await settle(tester);

      expect(find.text('Giriş yapılıyor…'), findsOneWidget);
      expect(_isEnabled(tester, 'Giriş yapılıyor…'), isFalse);
      expect(_isEnabled(tester, 'Hesap oluştur'), isFalse);
      expect(harness.repository.calls, ['signIn']);

      harness.repository.gate!.complete();
      await settle(tester);
      expect(find.byType(HomeEntryPage), findsOneWidget);
      expect(find.text('Hoş geldin'), findsOneWidget);
      expect(find.text('Karine hesabın hazır.'), findsOneWidget);
      expect(harness.repository.calls, [
        'signIn',
        'refreshIdentity',
        'getSessionState',
        'getAppConfig',
      ]);
    });

    testWidgets('forgets the password when another page opens', (tester) async {
      await AppHarness().pump(tester);
      await _fill(tester, {'E-posta': sessionA.email, 'Şifre': _password});
      await tapText(tester, 'Hesap oluştur');
      await tapText(tester, 'Giriş ekranına dön');
      expect(_textIn(tester, 'Şifre'), isEmpty);
    });

    // SEC-AUTH-TC-008
    testWidgets('a refused session ends on login', (tester) async {
      final harness = AppHarness(signedIn: sessionA);
      harness.repository.access = failed(AppErrorCode.sessionInvalid);
      await harness.pump(tester);
      expect(harness.repository.count('signOut'), 1);
      expect(find.byType(LoginPage), findsOneWidget);
    });
  });

  group('registration', () {
    // UI-AUTH-TC-005, TC-UI-FOUNDATION-002
    testWidgets('has the six fields in order', (tester) async {
      await _openRegister(tester);
      expect(find.byType(RegisterPage), findsOneWidget);
      expect(_fieldLabels(tester), _validForm.keys);
      for (final text in [
        '3–20 karakter; küçük harf, rakam veya _',
        'En az 8 karakter, büyük harf, küçük harf ve rakam.',
        'Kullanıcı adını daha sonra değiştiremezsin.',
      ]) {
        expect(find.text(text), findsOneWidget);
      }
      await tapText(tester, 'Giriş ekranına dön');
      expect(find.byType(LoginPage), findsOneWidget);
    });

    // UI-AUTH-TC-006/007, TC-AUTH-007-015
    testWidgets('shows every local error without a provider call', (
      tester,
    ) async {
      final harness = await _openRegister(tester);
      await tapText(tester, 'Kayıt ol');
      const username =
          'Kullanıcı adı yalnız küçük harf, rakam ve alt çizgi içermeli; '
          '3–20 karakter olmalı.';
      for (final text in [
        'Ad 2–50 karakter olmalı.',
        'Soyad 2–50 karakter olmalı.',
        username,
        'E-posta adresini gir.',
        'Şifre en az 8 karakter olmalı ve büyük harf, küçük harf, rakam '
            'içermeli.',
        'Şifreler eşleşmiyor.',
      ]) {
        expect(find.text(text), findsOneWidget, reason: text);
      }
      // The first refused field is scrolled into view.
      expect(find.text('Ad 2–50 karakter olmalı.').hitTestable(), findsOne);

      await _fill(tester, {
        ..._validForm,
        'Kullanıcı adı': 'Ali',
        'Şifre tekrarı': 'Test12345',
      });
      await tapText(tester, 'Kayıt ol');
      expect(find.text(username), findsOneWidget);
      expect(_textIn(tester, 'Kullanıcı adı'), 'Ali');
      expect(find.text('Şifreler eşleşmiyor.'), findsOneWidget);
      expect(harness.repository.calls, isEmpty);
    });

    // UI-AUTH-TC-008/017/019, TC-AUTH-020
    testWidgets('creates account, profile and one mail', (tester) async {
      final harness = await _openRegister(tester);
      harness.repository.gate = Completer();
      await _fill(tester, {..._validForm, 'Ad': ' Ada '});
      await tester.ensureVisible(find.text('Kayıt ol'));
      await tester.tap(find.text('Kayıt ol'));
      await tester.tap(find.text('Kayıt ol'));
      await settle(tester);
      expect(find.text('Hesap oluşturuluyor…'), findsOneWidget);
      expect(harness.repository.calls, ['signUp']);

      harness.repository.gate!.complete();
      await settle(tester);
      expect(harness.repository.calls, [
        'signUp',
        'createUserProfile',
        'refreshIdentity',
        'getSessionState',
        'sendEmailVerification',
      ]);
      expect(harness.repository.profileRequests, [
        (inputA, AppHarness.operationId(1)),
      ]);
      expect(find.byType(VerifyEmailPage), findsOneWidget);
      expect(find.text('Doğrulama e-postası gönderildi.'), findsOneWidget);
      expect(find.text(sessionA.email), findsOneWidget);
      expect(_isEnabled(tester, 'Yeniden gönder (60 sn)'), isFalse);
    });

    testWidgets('a refused account keeps the form', (tester) async {
      final harness = await _openRegister(tester);
      harness.repository.signUpResult = failed(
        AppErrorCode.credentialsRejected,
      );
      await _fill(tester, _validForm);
      await tapText(tester, 'Kayıt ol');
      expect(
        find.text(
          'Bu bilgilerle kayıt tamamlanamadı. Hesabın varsa giriş '
          'yapabilirsin.',
        ),
        findsOneWidget,
      );
      expect(_textIn(tester, 'Kullanıcı adı'), inputA.username);
      expect(harness.repository.count('createUserProfile'), 0);
    });

    // UI-AUTH-TC-008
    testWidgets('a taken username continues with the same account', (
      tester,
    ) async {
      final harness = await _openRegister(tester);
      harness.repository.profileResult = failed(AppErrorCode.usernameTaken);
      await _fill(tester, _validForm);
      await tapText(tester, 'Kayıt ol');

      expect(find.text('Profilini tamamla'), findsOneWidget);
      expect(_fieldLabels(tester), ['Ad', 'Soyad', 'Kullanıcı adı']);
      expect(find.text(_usernameTaken), findsOneWidget);
      expect(find.text('E-posta: ${sessionA.email}'), findsOneWidget);
      expect(_textIn(tester, 'Ad'), 'Ada');
      expect(AppHarness.router(tester).canPop(), isFalse);

      harness.repository.profileResult = const Success(Unit.value);
      await _fill(tester, {'Kullanıcı adı': 'karine_test_002'});
      expect(find.text(_usernameTaken), findsNothing);
      await tapText(tester, 'Profili tamamla');

      expect(harness.repository.count('signUp'), 1);
      expect(
        [
          for (final (input, operation) in harness.repository.profileRequests)
            (input.username, operation),
        ],
        [
          ('karine_test_001', AppHarness.operationId(1)),
          ('karine_test_002', AppHarness.operationId(2)),
        ],
      );
      expect(find.byType(VerifyEmailPage), findsOneWidget);
    });

    // UI-AUTH-TC-009, API-AUTH-TC-003
    testWidgets('a lost connection repeats the same operation', (tester) async {
      final harness = await _openRegister(tester);
      harness.repository
        ..profileResult = failed(AppErrorCode.timeout)
        ..identityResult = failed(AppErrorCode.networkUnavailable);
      await _fill(tester, _validForm);
      await tapText(tester, 'Kayıt ol');
      expect(find.text('Profilini tamamla'), findsOneWidget);
      expect(
        find.text('Profilin henüz tamamlanmadı. Bilgilerini tamamla.'),
        findsOneWidget,
      );
      expect(find.text('Bağlantı hatası. Tekrar dene.'), findsOneWidget);

      await tapText(tester, 'Profili tamamla');
      expect(find.text('Bağlantı hatası. Tekrar dene.'), findsOneWidget);

      harness.repository
        ..profileResult = const Success(Unit.value)
        ..identityResult = null;
      await tapText(tester, 'Profili tamamla');
      expect(find.byType(VerifyEmailPage), findsOneWidget);
      expect(harness.repository.count('signUp'), 1);
      expect(
        {for (final (_, id) in harness.repository.profileRequests) id},
        {AppHarness.operationId(1)},
      );
    });

    testWidgets('a lost answer is settled by the session state', (
      tester,
    ) async {
      final harness = await _openRegister(tester);
      harness.repository
        ..profileResult = failed(AppErrorCode.timeout)
        ..access = accessOf(SessionState.emailVerificationRequired);
      await _fill(tester, _validForm);
      await tapText(tester, 'Kayıt ol');
      expect(find.byType(VerifyEmailPage), findsOneWidget);
      expect(harness.repository.count('createUserProfile'), 1);
      expect(harness.repository.count('sendEmailVerification'), 1);
    });

    // UI-AUTH-TC-009/014
    testWidgets('a reopened app finishes the profile or signs out', (
      tester,
    ) async {
      final harness = AppHarness(signedIn: sessionA);
      await harness.pump(tester);
      expect(find.text('Profilini tamamla'), findsOneWidget);
      expect(_fieldLabels(tester), ['Ad', 'Soyad', 'Kullanıcı adı']);
      expect(harness.repository.count('createUserProfile'), 0);

      await tapText(tester, 'Oturumu kapat');
      expect(find.byType(LoginPage), findsOneWidget);
    });

    testWidgets('a blocked account cannot continue', (tester) async {
      final harness = await _openRegister(tester);
      harness.repository
        ..profileResult = failed(AppErrorCode.accountDeleting)
        ..access = accessOf(SessionState.accountDeleting);
      await _fill(tester, _validForm);
      await tapText(tester, 'Kayıt ol');
      expect(find.text('Hesabının silinmesi sürüyor.'), findsOneWidget);
      expect(harness.repository.count('sendEmailVerification'), 0);
    });
  });

  group('verification', () {
    Future<AppHarness> open(WidgetTester tester, {FakeCooldownStore? store}) {
      final harness = AppHarness(signedIn: sessionA, store: store);
      harness.repository.access = accessOf(
        SessionState.emailVerificationRequired,
      );
      return harness.pump(tester).then((_) => harness);
    }

    // UI-AUTH-TC-012, SEC-AUTH-TC-006
    testWidgets('opens Home only after a fresh server decision', (
      tester,
    ) async {
      final harness = await open(tester);
      expect(find.text('E-posta adresini doğrula'), findsOneWidget);
      expect(find.text(sessionA.email), findsOneWidget);
      expect(harness.repository.count('sendEmailVerification'), 0);

      harness.repository.current = AuthSession(
        uid: sessionA.uid,
        email: sessionA.email,
        emailVerified: true,
      );
      await tapText(tester, 'Doğruladım, kontrol et');
      expect(find.text('E-posta adresin henüz doğrulanmadı.'), findsOneWidget);
      expect(harness.repository.count('refreshIdentity'), 2);

      harness.repository.identityResult = failed(
        AppErrorCode.networkUnavailable,
      );
      await tapText(tester, 'Doğruladım, kontrol et');
      expect(find.text('Bağlantı hatası. Tekrar dene.'), findsOneWidget);
      expect(find.byType(VerifyEmailPage), findsOneWidget);

      harness.repository
        ..identityResult = null
        ..access = accessOf(SessionState.ready);
      await tapText(tester, 'Doğruladım, kontrol et');
      expect(find.byType(HomeEntryPage), findsOneWidget);
    });

    // UI-AUTH-TC-010, SEC-AUTH-TC-015
    testWidgets('counts the resend wait down across a restart', (tester) async {
      final harness = await open(tester);
      await tapText(tester, 'Yeniden gönder');
      expect(find.text('Doğrulama e-postası gönderildi.'), findsOneWidget);
      expect(_isEnabled(tester, 'Yeniden gönder (60 sn)'), isFalse);

      harness.now = t0.add(const Duration(seconds: 59));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump();
      expect(_isEnabled(tester, 'Yeniden gönder (1 sn)'), isFalse);

      harness.now = t0.add(const Duration(seconds: 30));
      final reopened = await open(tester, store: harness.store);
      reopened.now = t0.add(const Duration(seconds: 30));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump();
      expect(find.text('Yeniden gönder (30 sn)'), findsOneWidget);
      expect(reopened.repository.count('sendEmailVerification'), 0);

      reopened.now = t0.add(const Duration(seconds: 60));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump();
      expect(_isEnabled(tester, 'Yeniden gönder'), isTrue);
    });

    // UI-AUTH-TC-011
    testWidgets('a failed mail is reported and can be repeated', (
      tester,
    ) async {
      final harness = await _openRegister(tester);
      harness.repository.mailResult = failed(AppErrorCode.unexpected);
      await _fill(tester, _validForm);
      await tapText(tester, 'Kayıt ol');
      expect(find.text('E-posta gönderilemedi. Tekrar dene.'), findsOneWidget);
      expect(find.text('Doğrulama e-postası gönderildi.'), findsNothing);
      expect(harness.store.values, isEmpty);

      harness.repository.mailResult = const Success(Unit.value);
      await tapText(tester, 'Yeniden gönder');
      expect(find.text('Doğrulama e-postası gönderildi.'), findsOneWidget);
      expect(harness.repository.count('signUp'), 1);
    });

    testWidgets('unknown wait time blocks the mail', (tester) async {
      final store = FakeCooldownStore()..failsRead = true;
      final harness = await open(tester, store: store);
      expect(find.text('E-posta gönderilemedi. Tekrar dene.'), findsOneWidget);
      expect(_isEnabled(tester, 'Yeniden gönder'), isFalse);
      expect(_isEnabled(tester, 'Oturumu kapat'), isTrue);

      store.failsRead = false;
      await tapText(tester, 'Doğruladım, kontrol et');
      expect(_isEnabled(tester, 'Yeniden gönder'), isTrue);
      expect(harness.repository.count('sendEmailVerification'), 0);
    });

    // UI-AUTH-TC-014, SEC-AUTH-TC-015
    testWidgets('sign-out discards a late answer of the old account', (
      tester,
    ) async {
      final harness = await open(tester);
      final late = harness.repository.gate = Completer();
      harness.repository.access = accessOf(SessionState.ready);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pump();

      harness.repository.gate = null;
      await tapText(tester, 'Oturumu kapat');
      expect(find.byType(LoginPage), findsOneWidget);
      late.complete();
      await settle(tester);
      expect(find.byType(LoginPage), findsOneWidget);
      expect(find.byType(HomeEntryPage), findsNothing);
    });
  });

  group('password reset', () {
    // UI-AUTH-TC-013, TC-UI-FOUNDATION-003
    testWidgets('answers alike and never leaves the page', (tester) async {
      final semantics = tester.ensureSemantics();
      final harness = AppHarness();
      await harness.pump(tester);
      await tapText(tester, 'Şifremi unuttum');
      expect(find.byType(ForgotPasswordPage), findsOneWidget);
      expect(_svgAssets(tester), ['assets/brand/mark-small-light.svg']);
      expect(_fieldLabels(tester), ['E-posta']);

      await tapText(tester, 'Bağlantı gönder');
      expect(find.text('E-posta adresini gir.'), findsOneWidget);
      expect(harness.repository.calls, isEmpty);

      await _fill(tester, {'E-posta': sessionA.email});
      harness.repository.gate = Completer();
      await tester.tap(find.text('Bağlantı gönder'));
      await settle(tester);
      expect(_isEnabled(tester, 'Gönderiliyor…'), isFalse);
      harness.repository.gate!.complete();
      await settle(tester);
      expect(
        find.text(
          'Bu e-posta adresiyle bir hesap varsa şifre sıfırlama bağlantısı '
          'gönderilecektir.',
        ),
        findsOneWidget,
      );

      harness.repository.resetResult = failed(AppErrorCode.rateLimited);
      await tapText(tester, 'Bağlantı gönder');
      expect(
        find.text('Çok fazla deneme yapıldı. Bir süre sonra tekrar dene.'),
        findsOneWidget,
      );
      expect(_textIn(tester, 'E-posta'), sessionA.email);

      await tester.tap(find.bySemanticsLabel('Geri'));
      await settle(tester);
      expect(find.byType(LoginPage), findsOneWidget);
      await tapText(tester, 'Şifremi unuttum');
      expect(find.textContaining('Çok fazla deneme'), findsNothing);
      semantics.dispose();
    });
  });

  group('blocked states', () {
    // SEC-AUTH-TC-007/012
    testWidgets('explain the reason and allow retry and sign-out', (
      tester,
    ) async {
      final ready = accessOf(SessionState.ready);
      final cases = {
        'Hesabına erişim şu anda kısıtlandı.': (
          accessOf(SessionState.accountSuspended),
          configOf(),
        ),
        'Hesabının silinmesi sürüyor.': (
          accessOf(SessionState.accountDeleting),
          configOf(),
        ),
        'Bu içeriğe erişim iznin yok.': (
          accessOf(SessionState.roleNotAllowed),
          configOf(),
        ),
        'Uygulamayı güncellemen gerekiyor.': (
          ready,
          configOf(minimumBuild: 2, maintenance: true),
        ),
        'Bakım çalışması var.': (
          ready,
          configOf(maintenance: true, message: 'Saat 12.00’de açılıyoruz.'),
        ),
        'Uygulama ayarları kontrol edilemedi.': (
          ready,
          failed<Never>(AppErrorCode.invalidResponse),
        ),
        'İnternet bağlantısı yok.': (
          failed<Never>(AppErrorCode.networkUnavailable),
          configOf(),
        ),
        'Bir sorun oluştu. Tekrar dene.': (
          failed<Never>(AppErrorCode.internalError),
          configOf(),
        ),
      };
      for (final MapEntry(key: title, value: (access, config))
          in cases.entries) {
        final harness = AppHarness(signedIn: sessionA);
        harness.repository
          ..access = access
          ..config = config;
        await harness.pump(tester);
        expect(find.byType(AuthBlockedPage), findsOneWidget, reason: title);
        expect(find.text(title), findsOneWidget);
        expect(find.byType(FilledButton), findsOneWidget);
        expect(find.text('Oturumu kapat'), findsOneWidget);
        expect(find.textContaining(sessionA.email), findsNothing);
        if (title.startsWith('Bakım')) {
          expect(find.text('Saat 12.00’de açılıyoruz.'), findsOneWidget);
        }

        harness.repository
          ..access = ready
          ..config = configOf();
        await tester.tap(find.byType(FilledButton));
        await settle(tester);
        expect(find.byType(HomeEntryPage), findsOneWidget, reason: title);
      }
    });

    testWidgets('a broken auth stream can be started again', (tester) async {
      final harness = AppHarness();
      await harness.pump(tester);
      harness.repository.emit(failed(AppErrorCode.unexpected));
      await settle(tester);
      expect(find.byType(AuthBlockedPage), findsOneWidget);
      await tapText(tester, 'Tekrar dene');
      expect(find.byType(LoginPage), findsOneWidget);
    });

    testWidgets('another account replaces the shown one', (tester) async {
      final harness = AppHarness(signedIn: sessionA);
      harness.repository.access = accessOf(SessionState.ready);
      await harness.pump(tester);
      const other = AuthSession(
        uid: 'uid-b',
        email: 'karine_test_002@example.test',
        emailVerified: false,
      );
      harness.repository
        ..current = other
        ..access = accessOf(SessionState.emailVerificationRequired)
        ..emit(const Success(other));
      await settle(tester);
      expect(find.byType(VerifyEmailPage), findsOneWidget);
      expect(find.text(other.email), findsOneWidget);
    });
  });

  // TC-UI-FOUNDATION-004
  testWidgets('password visibility is independent', (tester) async {
    final semantics = tester.ensureSemantics();
    await AppHarness().pump(tester, size: const Size(390, 1400));
    await tapText(tester, 'Hesap oluştur');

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
    await settle(tester);
    expect(obscured(), [false, true]);
    await tester.tap(show);
    await settle(tester);
    expect(obscured(), [false, false]);
    await tester.tap(hide.first);
    await settle(tester);
    expect(obscured(), [true, false]);
    await tester.tap(hide);
    await settle(tester);
    expect(obscured(), [true, true]);
    semantics.dispose();
  });

  // UI-AUTH-TC-015, TC-UI-FOUNDATION-005
  testWidgets('every page fits a narrow large-text viewport', (tester) async {
    const viewport = Size(320, 568);
    final guest = AppHarness();
    AppHarness account(SessionState state) {
      final harness = AppHarness(signedIn: sessionA);
      harness.repository.access = accessOf(state);
      return harness;
    }

    final pages = [
      (guest, null, ['Giriş yap', 'Hesap oluştur']),
      (guest, 'Hesap oluştur', ['Kayıt ol', 'Giriş ekranına dön']),
      (guest, 'Şifremi unuttum', ['Bağlantı gönder', 'Giriş ekranına dön']),
      (
        account(SessionState.profileRequired),
        null,
        ['Profili tamamla', 'Oturumu kapat'],
      ),
      (
        account(SessionState.emailVerificationRequired),
        null,
        ['Doğruladım, kontrol et', 'Yeniden gönder', 'Oturumu kapat'],
      ),
      (
        account(SessionState.accountSuspended),
        null,
        ['Tekrar dene', 'Oturumu kapat'],
      ),
      (account(SessionState.ready), null, ['Oturumu kapat']),
    ];
    for (final (harness, link, actions) in pages) {
      await harness.pump(tester, size: viewport, textScale: 1.3);
      if (link != null) {
        await tapText(tester, link);
      }
      if (link == 'Hesap oluştur') {
        // The longest layout: every field shows its error.
        await tapText(tester, 'Kayıt ol');
      }
      for (final text in actions) {
        final finder = find.text(text);
        await tester.ensureVisible(finder);
        await settle(tester);
        expect(finder.hitTestable(), findsOneWidget, reason: text);
        final rect = tester.getRect(finder);
        expect(rect.left, greaterThanOrEqualTo(0), reason: text);
        expect(rect.right, lessThanOrEqualTo(viewport.width), reason: text);
      }
      expect(tester.takeException(), isNull, reason: actions.first);
    }
  });

  // TC-UI-FOUNDATION-006
  testWidgets('renders dark launch brand from local assets', (tester) async {
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(
      MaterialApp(theme: KarineTheme.light, home: const LaunchPage()),
    );
    await settle(tester);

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
    semantics.dispose();
  });
}
