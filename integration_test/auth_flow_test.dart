import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:karine_app/app/app.dart';
import 'package:karine_app/app/bootstrap/firebase_bootstrap.dart';
import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/app/routing/app_router.dart';
import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';
import 'package:karine_app/features/auth/presentation/pages/verify_email_page.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/home/presentation/pages/home_entry_page.dart';
import 'package:karine_app/main.dart' as app;

const _password = 'Test1234';
const _newPassword = 'Yeni5678';

/// The emulators as this device reaches them; other targets are refused.
final _host = requireLocalEnvironment(
  isDebug: kDebugMode,
  appEnv: const String.fromEnvironment('APP_ENV'),
  projectId: const String.fromEnvironment('FIREBASE_PROJECT_ID'),
  platform: defaultTargetPlatform,
);

/// Requests to the emulators' own test APIs, outside the app.
final class _Emulator {
  final _client = HttpClient();

  Future<String> _get(Uri uri) async {
    final request = await _client.getUrl(uri);
    // The local owner token of the Firestore emulator, not a credential.
    request.headers.set('Authorization', 'Bearer owner');
    final response = await request.close();
    final body = await response.transform(utf8.decoder).join();
    if (response.statusCode != HttpStatus.ok) {
      throw StateError('emulator answered ${response.statusCode}');
    }
    return body;
  }

  /// Opens the newest link of [type], as the account owner would.
  Future<void> openLink(
    String email,
    String type, {
    Map<String, String> extra = const {},
  }) async {
    final body = await _get(
      Uri.http('$_host:9099', '/emulator/v1/projects/$localProjectId/oobCodes'),
    );
    final codes = (jsonDecode(body) as Map<String, Object?>)['oobCodes']!;
    final link =
        (codes as List<Object?>).cast<Map<String, Object?>>().lastWhere(
              (code) => code['email'] == email && code['requestType'] == type,
            )['oobLink']!
            as String;
    final uri = Uri.parse(link);
    await _get(
      uri.replace(
        host: _host,
        queryParameters: {...uri.queryParameters, ...extra},
      ),
    );
  }

  /// The raw Firestore fields of [path].
  Future<Map<String, Object?>> read(String path) async {
    final body = await _get(
      Uri.http(
        '$_host:8080',
        '/v1/projects/$localProjectId/databases/(default)/documents/$path',
      ),
    );
    return (jsonDecode(body) as Map<String, Object?>)['fields']!
        as Map<String, Object?>;
  }

  void close() => _client.close();
}

Finder _input(String label) => find.descendant(
  of: find.byWidgetPredicate(
    (widget) => widget is AuthField && widget.label == label,
  ),
  matching: find.byType(TextField),
);

Future<void> _waitFor(WidgetTester tester, Finder finder) async {
  final watch = Stopwatch()..start();
  while (finder.evaluate().isEmpty) {
    if (watch.elapsed > const Duration(seconds: 30)) {
      final texts = tester.widgetList<Text>(find.byType(Text));
      fail('$finder not found; shown: ${[for (final t in texts) t.data]}');
    }
    await tester.pump(const Duration(milliseconds: 100));
  }
  // Lets a page transition finish before the next touch.
  await tester.pump(const Duration(milliseconds: 500));
}

Future<void> _tap(WidgetTester tester, String text) async {
  await _waitFor(tester, find.text(text));
  FocusManager.instance.primaryFocus?.unfocus();
  await tester.pump(const Duration(milliseconds: 500));
  await tester.ensureVisible(find.text(text));
  await tester.pump(const Duration(milliseconds: 300));
  await tester.tap(find.text(text));
  await tester.pump();
}

Future<void> _fill(WidgetTester tester, Map<String, String> values) async {
  for (final MapEntry(key: label, value: text) in values.entries) {
    await _waitFor(tester, _input(label));
    await tester.ensureVisible(_input(label));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.enterText(_input(label), text);
    await tester.pump(const Duration(milliseconds: 100));
  }
}

Future<void> _signIn(WidgetTester tester, String email, String password) async {
  await _fill(tester, {'E-posta': email, 'Şifre': password});
  await _tap(tester, 'Giriş yap');
}

Future<void> _register(
  WidgetTester tester, {
  required String username,
  required String email,
}) async {
  await _tap(tester, 'Hesap oluştur');
  await _waitFor(tester, find.byType(RegisterPage));
  await _fill(tester, {
    'Ad': 'Ada',
    'Soyad': 'Test',
    'Kullanıcı adı': username,
    'E-posta': email,
    'Şifre': _password,
    'Şifre tekrarı': _password,
  });
  await _tap(tester, 'Kayıt ol');
}

Future<void> _openHomeDirectly(WidgetTester tester) async {
  final container = ProviderScope.containerOf(
    tester.element(find.byType(KarineApp)),
  );
  container.read(appRouterProvider).go('/home');
  await tester.pump(const Duration(seconds: 1));
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  // E2E-TC-001, FR-AUTH-001-007/009
  testWidgets('account lifecycle on the local emulators', (tester) async {
    final emulator = _Emulator();
    addTearDown(emulator.close);
    // Unique names, so a run needs no reset of earlier emulator data.
    final run = DateTime.now().millisecondsSinceEpoch.toRadixString(36);
    final username = 'e2e_$run';
    final email = '$username@example.test';
    final otherEmail = '${username}_b@example.test';

    await app.main();
    final entry = find.byType(LoginPage);
    await _waitFor(
      tester,
      find.byWidgetPredicate(
        (widget) =>
            widget is LoginPage ||
            (widget is Text && widget.data == 'Oturumu kapat'),
      ),
    );
    if (entry.evaluate().isEmpty) {
      // An earlier run may have left its session on this device.
      await _tap(tester, 'Oturumu kapat');
    }
    await _waitFor(tester, entry);

    // Sign-up creates the profile and opens only the verification page.
    await _register(tester, username: username, email: email);
    await _waitFor(tester, find.byType(VerifyEmailPage));
    await _waitFor(tester, find.text('Doğrulama e-postası gönderildi.'));
    expect(find.text(email), findsOneWidget);
    await _openHomeDirectly(tester);
    expect(find.byType(HomeEntryPage), findsNothing);
    expect(find.byType(VerifyEmailPage), findsOneWidget);
    await _tap(tester, 'Doğruladım, kontrol et');
    await _waitFor(tester, find.text('E-posta adresin henüz doğrulanmadı.'));

    // The stored documents agree and hold no address or password.
    final reservation = await emulator.read('usernames/$username');
    final uid =
        (reservation['uid']! as Map<String, Object?>)['stringValue']! as String;
    final user = await emulator.read('users/$uid');
    final publicProfile = await emulator.read('public_profiles/$uid');
    final statistics = await emulator.read('user_statistics/$uid');
    expect(user['username'], {'stringValue': username});
    expect(user['role'], {'stringValue': 'USER'});
    expect(user['status'], {'stringValue': 'ACTIVE'});
    expect(publicProfile['username'], {'stringValue': username});
    expect(statistics['distinctCorrectCount'], {'integerValue': '0'});
    expect(statistics['currentStreak'], {'integerValue': '0'});
    for (final fields in [reservation, user, publicProfile, statistics]) {
      expect(jsonEncode(fields), isNot(contains('@example.test')));
      expect(jsonEncode(fields), isNot(contains(_password)));
    }

    // The real link and a refreshed token open Home.
    await emulator.openLink(email, 'VERIFY_EMAIL');
    await _tap(tester, 'Doğruladım, kontrol et');
    await _waitFor(tester, find.byType(HomeEntryPage));

    // A rebuilt app keeps the SDK session. This is not a process restart.
    final container = ProviderScope.containerOf(
      tester.element(find.byType(KarineApp)),
    );
    final firebaseApp = container.read(firebaseAppProvider);
    await tester.pumpWidget(
      ProviderScope(
        key: UniqueKey(),
        overrides: [firebaseAppProvider.overrideWithValue(firebaseApp)],
        child: const KarineApp(),
      ),
    );
    await _waitFor(tester, find.byType(HomeEntryPage));

    // Sign-out closes Home; only the right password opens it again.
    await _tap(tester, 'Oturumu kapat');
    await _waitFor(tester, find.byType(LoginPage));
    await _openHomeDirectly(tester);
    expect(find.byType(LoginPage), findsOneWidget);
    await _signIn(tester, email, 'Yanlis123');
    await _waitFor(tester, find.text('E-posta veya şifre hatalı.'));
    await _signIn(tester, email, _password);
    await _waitFor(tester, find.byType(HomeEntryPage));
    await _tap(tester, 'Oturumu kapat');
    await _waitFor(tester, find.byType(LoginPage));

    // The reset link replaces the password.
    await _tap(tester, 'Şifremi unuttum');
    await _waitFor(tester, find.byType(ForgotPasswordPage));
    await _fill(tester, {'E-posta': email});
    await _tap(tester, 'Bağlantı gönder');
    await _waitFor(
      tester,
      find.textContaining('Bu e-posta adresiyle bir hesap varsa'),
    );
    await emulator.openLink(
      email,
      'PASSWORD_RESET',
      extra: {'newPassword': _newPassword},
    );
    await _tap(tester, 'Giriş ekranına dön');
    await _waitFor(tester, find.byType(LoginPage));
    await _signIn(tester, email, _password);
    await _waitFor(tester, find.text('E-posta veya şifre hatalı.'));
    await _signIn(tester, email, _newPassword);
    await _waitFor(tester, find.byType(HomeEntryPage));
    await _tap(tester, 'Oturumu kapat');
    await _waitFor(tester, find.byType(LoginPage));

    // Another account cannot take the name and keeps its own recovery.
    await _register(tester, username: username, email: otherEmail);
    await _waitFor(tester, find.text('Profilini tamamla'));
    await _waitFor(
      tester,
      find.text('Bu kullanıcı adı kullanılıyor. Başka bir kullanıcı adı seç.'),
    );
    expect(await emulator.read('usernames/$username'), reservation);
    await _fill(tester, {'Kullanıcı adı': '${username}_b'});
    await _tap(tester, 'Profili tamamla');
    await _waitFor(tester, find.byType(VerifyEmailPage));
    final other = await emulator.read('usernames/${username}_b');
    expect(other['uid'], isNot(reservation['uid']));
    await _tap(tester, 'Oturumu kapat');
    await _waitFor(tester, find.byType(LoginPage));
  }, timeout: const Timeout(Duration(minutes: 5)));
}
