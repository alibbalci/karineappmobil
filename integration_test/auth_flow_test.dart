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
import 'package:karine_app/features/home/presentation/pages/home_page.dart';
import 'package:karine_app/main.dart' as app;
import 'package:karine_app/shared/widgets/karine_bottom_nav.dart';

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
final class LocalEmulator {
  final _client = HttpClient();

  Future<String> _send(
    Uri uri, {
    String method = 'GET',
    Map<String, Object?>? body,
  }) async {
    final request = await _client.openUrl(method, uri);
    // The local owner token of the Firestore emulator, not a credential.
    request.headers.set('Authorization', 'Bearer owner');
    if (body != null) {
      request.headers.contentType = ContentType.json;
      request.add(utf8.encode(jsonEncode(body)));
    }
    final response = await request.close();
    final answer = await response.transform(utf8.decoder).join();
    if (response.statusCode != HttpStatus.ok) {
      throw StateError('emulator answered ${response.statusCode}');
    }
    return answer;
  }

  /// Opens the newest link of [type], as the account owner would.
  Future<void> openLink(
    String email,
    String type, {
    Map<String, String> extra = const {},
  }) async {
    final body = await _send(
      Uri.http('$_host:9099', '/emulator/v1/projects/$localProjectId/oobCodes'),
    );
    final codes = (jsonDecode(body) as Map<String, Object?>)['oobCodes']!;
    final link =
        (codes as List<Object?>).cast<Map<String, Object?>>().lastWhere(
              (code) => code['email'] == email && code['requestType'] == type,
            )['oobLink']!
            as String;
    final uri = Uri.parse(link);
    await _send(
      uri.replace(
        host: _host,
        queryParameters: {...uri.queryParameters, ...extra},
      ),
    );
  }

  /// The raw Firestore fields of [path].
  Future<Map<String, Object?>> read(String path) async {
    final body = await _send(_document(path));
    return (jsonDecode(body) as Map<String, Object?>)['fields']!
        as Map<String, Object?>;
  }

  /// The raw documents of the top-level [collection], at most 100.
  Future<List<Map<String, Object?>>> list(String collection) async {
    final body = await _send(_document(collection, {'pageSize': '100'}));
    // An empty collection has no such field.
    final documents = (jsonDecode(body) as Map<String, Object?>)['documents'];
    return (documents as List<Object?>? ?? const []).cast();
  }

  /// Sets only [fields] of [path] and creates the document when needed.
  Future<void> write(String path, Map<String, Object?> fields) => _send(
    _document(path, {'updateMask.fieldPaths': fields.keys.toList()}),
    method: 'PATCH',
    body: {'fields': fields.map((name, value) => MapEntry(name, _raw(value)))},
  );

  static Uri _document(String path, [Map<String, Object?>? query]) => Uri.http(
    '$_host:8080',
    '/v1/projects/$localProjectId/databases/(default)/documents/$path',
    query,
  );

  static Map<String, Object?> _raw(Object? value) => switch (value) {
    null => {'nullValue': null},
    final bool value => {'booleanValue': value},
    final int value => {'integerValue': '$value'},
    final String value => {'stringValue': value},
    final DateTime value => {'timestampValue': value.toUtc().toIso8601String()},
    final List<Object?> values => {
      'arrayValue': {'values': values.map(_raw).toList()},
    },
    final Map<String, Object?> fields => {
      'mapValue': {
        'fields': fields.map((name, value) => MapEntry(name, _raw(value))),
      },
    },
    _ => throw ArgumentError('unsupported Firestore value'),
  };

  void close() => _client.close();
}

Finder _input(String label) => find.descendant(
  of: find.byWidgetPredicate(
    (widget) => widget is AuthField && widget.label == label,
  ),
  matching: find.byType(TextField),
);

Future<void> waitFor(WidgetTester tester, Finder finder) async {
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

Future<void> tapText(WidgetTester tester, String text) async {
  await waitFor(tester, find.text(text));
  FocusManager.instance.primaryFocus?.unfocus();
  await tester.pump(const Duration(milliseconds: 500));
  await tester.ensureVisible(find.text(text));
  await tester.pump(const Duration(milliseconds: 300));
  await tester.tap(find.text(text));
  await tester.pump();
}

Future<void> fillIn(WidgetTester tester, Map<String, String> values) async {
  for (final MapEntry(key: label, value: text) in values.entries) {
    await waitFor(tester, _input(label));
    await tester.ensureVisible(_input(label));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.enterText(_input(label), text);
    await tester.pump(const Duration(milliseconds: 100));
  }
}

Future<void> signIn(WidgetTester tester, String email, String password) async {
  await fillIn(tester, {'E-posta': email, 'Şifre': password});
  await tapText(tester, 'Giriş yap');
}

Future<void> register(
  WidgetTester tester, {
  required String username,
  required String email,
  String firstName = 'Ada',
}) async {
  await tapText(tester, 'Hesap oluştur');
  await waitFor(tester, find.byType(RegisterPage));
  await fillIn(tester, {
    'Ad': firstName,
    'Soyad': 'Test',
    'Kullanıcı adı': username,
    'E-posta': email,
    'Şifre': _password,
    'Şifre tekrarı': _password,
  });
  await tapText(tester, 'Kayıt ol');
}

/// Goes to [location] as a link would, without any button.
Future<void> openDirectly(
  WidgetTester tester, [
  String location = '/home',
]) async {
  final container = ProviderScope.containerOf(
    tester.element(find.byType(KarineApp)),
  );
  container.read(appRouterProvider).go(location);
  await tester.pump(const Duration(seconds: 1));
}

Future<void> selectTab(WidgetTester tester, String label) async {
  final tab = find.descendant(
    of: find.byType(KarineBottomNav),
    matching: find.text(label),
  );
  await waitFor(tester, tab);
  await tester.tap(tab);
  await tester.pump(const Duration(milliseconds: 500));
}

/// Signs out where a ready account does it: on the profile tab.
Future<void> signOutFromProfile(WidgetTester tester) async {
  await selectTab(tester, 'Profil');
  await tapText(tester, 'Oturumu kapat');
  await waitFor(tester, find.text('Oturumu kapatmak istiyor musun?'));
  await tester.tap(
    find.descendant(
      of: find.byType(AlertDialog),
      matching: find.text('Oturumu kapat'),
    ),
  );
  await waitFor(tester, find.byType(LoginPage));
}

/// Starts the real app and waits for its login page.
Future<void> startSignedOut(WidgetTester tester) async {
  await app.main();
  await waitFor(
    tester,
    find.byWidgetPredicate(
      (widget) =>
          widget is LoginPage ||
          widget is HomePage ||
          (widget is Text && widget.data == 'Oturumu kapat'),
    ),
  );
  // An earlier run may have left its session on this device.
  if (find.byType(HomePage).evaluate().isNotEmpty) {
    await signOutFromProfile(tester);
  } else if (find.byType(LoginPage).evaluate().isEmpty) {
    await tapText(tester, 'Oturumu kapat');
  }
  await waitFor(tester, find.byType(LoginPage));
}

/// Signs a new account up and verifies it with the real link.
Future<void> openHomeAsNewAccount(
  WidgetTester tester,
  LocalEmulator emulator, {
  required String username,
  required String email,
  required String firstName,
}) async {
  await register(
    tester,
    username: username,
    email: email,
    firstName: firstName,
  );
  await waitFor(tester, find.byType(VerifyEmailPage));
  await waitFor(tester, find.text('Doğrulama e-postası gönderildi.'));
  await emulator.openLink(email, 'VERIFY_EMAIL');
  await tapText(tester, 'Doğruladım, kontrol et');
  await waitFor(tester, find.byType(HomePage));
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  // E2E-TC-001, FR-AUTH-001-007/009
  testWidgets('account lifecycle on the local emulators', (tester) async {
    final emulator = LocalEmulator();
    addTearDown(emulator.close);
    // Unique names, so a run needs no reset of earlier emulator data.
    final run = DateTime.now().millisecondsSinceEpoch.toRadixString(36);
    final username = 'e2e_$run';
    final email = '$username@example.test';
    final otherEmail = '${username}_b@example.test';

    await startSignedOut(tester);

    // Sign-up creates the profile and opens only the verification page.
    await register(tester, username: username, email: email);
    await waitFor(tester, find.byType(VerifyEmailPage));
    await waitFor(tester, find.text('Doğrulama e-postası gönderildi.'));
    expect(find.text(email), findsOneWidget);
    await openDirectly(tester);
    expect(find.byType(HomePage), findsNothing);
    expect(find.byType(VerifyEmailPage), findsOneWidget);
    await tapText(tester, 'Doğruladım, kontrol et');
    await waitFor(tester, find.text('E-posta adresin henüz doğrulanmadı.'));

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
    await tapText(tester, 'Doğruladım, kontrol et');
    await waitFor(tester, find.byType(HomePage));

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
    await waitFor(tester, find.byType(HomePage));

    // Sign-out closes Home; only the right password opens it again.
    await signOutFromProfile(tester);
    await openDirectly(tester);
    expect(find.byType(LoginPage), findsOneWidget);
    await signIn(tester, email, 'Yanlis123');
    await waitFor(tester, find.text('E-posta veya şifre hatalı.'));
    await signIn(tester, email, _password);
    await waitFor(tester, find.byType(HomePage));
    await signOutFromProfile(tester);

    // The reset link replaces the password.
    await tapText(tester, 'Şifremi unuttum');
    await waitFor(tester, find.byType(ForgotPasswordPage));
    await fillIn(tester, {'E-posta': email});
    await tapText(tester, 'Bağlantı gönder');
    await waitFor(
      tester,
      find.textContaining('Bu e-posta adresiyle bir hesap varsa'),
    );
    await emulator.openLink(
      email,
      'PASSWORD_RESET',
      extra: {'newPassword': _newPassword},
    );
    await tapText(tester, 'Giriş ekranına dön');
    await waitFor(tester, find.byType(LoginPage));
    await signIn(tester, email, _password);
    await waitFor(tester, find.text('E-posta veya şifre hatalı.'));
    await signIn(tester, email, _newPassword);
    await waitFor(tester, find.byType(HomePage));
    await signOutFromProfile(tester);

    // Another account cannot take the name and keeps its own recovery.
    await register(tester, username: username, email: otherEmail);
    await waitFor(tester, find.text('Profilini tamamla'));
    await waitFor(
      tester,
      find.text('Bu kullanıcı adı kullanılıyor. Başka bir kullanıcı adı seç.'),
    );
    expect(await emulator.read('usernames/$username'), reservation);
    await fillIn(tester, {'Kullanıcı adı': '${username}_b'});
    await tapText(tester, 'Profili tamamla');
    await waitFor(tester, find.byType(VerifyEmailPage));
    final other = await emulator.read('usernames/${username}_b');
    expect(other['uid'], isNot(reservation['uid']));
    await tapText(tester, 'Oturumu kapat');
    await waitFor(tester, find.byType(LoginPage));
  }, timeout: const Timeout(Duration(minutes: 5)));
}
