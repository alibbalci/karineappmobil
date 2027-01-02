import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/app/bootstrap/firebase_bootstrap.dart';

void main() {
  test('only the local debug environment gets an emulator host', () {
    String hostFor({
      bool isDebug = true,
      String appEnv = 'local',
      String projectId = 'demo-karine-test',
      TargetPlatform platform = TargetPlatform.android,
    }) => requireLocalEnvironment(
      isDebug: isDebug,
      appEnv: appEnv,
      projectId: projectId,
      platform: platform,
    );

    expect(hostFor(), '10.0.2.2');
    expect(hostFor(platform: TargetPlatform.iOS), '127.0.0.1');
    for (final start in [
      () => hostFor(isDebug: false),
      () => hostFor(appEnv: ''),
      () => hostFor(appEnv: 'prod'),
      () => hostFor(projectId: ''),
      () => hostFor(projectId: 'karine-prod'),
      () => hostFor(platform: TargetPlatform.macOS),
    ]) {
      expect(start, throwsStateError);
    }
  });

  // CLOUD-TC-002
  group('dev environment', () {
    // Synthetic values; no real key belongs in a test.
    final config = {
      'FIREBASE_MESSAGING_SENDER_ID': '123456',
      'FIREBASE_ANDROID_APP_ID': '1:123456:android:0a1b2c',
      'FIREBASE_ANDROID_API_KEY': 'synthetic-android-key-'.padRight(39, 'x'),
      'FIREBASE_IOS_APP_ID': '1:123456:ios:0d1e2f',
      'FIREBASE_IOS_API_KEY': 'synthetic-ios-key-'.padRight(39, 'x'),
      'FIREBASE_IOS_BUNDLE_ID': 'tr.com.karineapp.mobile',
    };

    FirebaseOptions optionsFor({
      bool isRelease = false,
      String appEnv = 'dev',
      String projectId = 'karine-dev',
      TargetPlatform platform = TargetPlatform.android,
      Map<String, String> changes = const {},
    }) => requireDevelopmentEnvironment(
      isRelease: isRelease,
      appEnv: appEnv,
      projectId: projectId,
      platform: platform,
      config: {...config, ...changes},
    );

    test('each platform gets its own options of the dev project', () {
      final android = optionsFor();
      expect(android.projectId, 'karine-dev');
      expect(android.messagingSenderId, '123456');
      expect(android.appId, config['FIREBASE_ANDROID_APP_ID']);
      expect(android.apiKey, config['FIREBASE_ANDROID_API_KEY']);
      expect(android.iosBundleId, isNull);

      final ios = optionsFor(platform: TargetPlatform.iOS);
      expect(ios.projectId, 'karine-dev');
      expect(ios.messagingSenderId, '123456');
      expect(ios.appId, config['FIREBASE_IOS_APP_ID']);
      expect(ios.apiKey, config['FIREBASE_IOS_API_KEY']);
      expect(ios.iosBundleId, 'tr.com.karineapp.mobile');
    });

    test('another environment, project, build or platform is refused', () {
      for (final start in [
        () => optionsFor(isRelease: true),
        () => optionsFor(appEnv: ''),
        () => optionsFor(appEnv: 'local'),
        () => optionsFor(appEnv: 'prod'),
        () => optionsFor(projectId: ''),
        () => optionsFor(projectId: 'demo-karine-test'),
        () => optionsFor(projectId: 'karine-prod'),
        () => optionsFor(platform: TargetPlatform.macOS),
      ]) {
        expect(start, throwsStateError);
      }
    });

    test('an incomplete or foreign value is refused without showing it', () {
      const invalid = {
        'FIREBASE_MESSAGING_SENDER_ID': ['PENDING', '654321'],
        'FIREBASE_ANDROID_APP_ID': [
          'PENDING',
          '1:123456:ios:0d1e2f',
          '1:654321:android:0a1b2c',
          '1:123456:android:0a1b2c\n',
        ],
        'FIREBASE_ANDROID_API_KEY': [
          'PENDING',
          'a key with spaces in place of it',
        ],
        'FIREBASE_IOS_APP_ID': ['PENDING', '1:123456:android:0a1b2c'],
        'FIREBASE_IOS_API_KEY': ['PENDING'],
        'FIREBASE_IOS_BUNDLE_ID': ['PENDING', 'tr-com-karineapp-mobile'],
      };
      for (final platform in [TargetPlatform.android, TargetPlatform.iOS]) {
        for (final MapEntry(key: name, value: values) in invalid.entries) {
          for (final value in ['', ...values]) {
            expect(
              () => optionsFor(platform: platform, changes: {name: value}),
              throwsA(
                isStateError.having(
                  (error) => value.isEmpty || !error.message.contains(value),
                  'hides the value',
                  isTrue,
                ),
              ),
              reason: '$name "$value"',
            );
          }
        }
      }
    });

    test('a local start refuses dev values', () {
      requireNoDevelopmentConfig({for (final name in config.keys) name: ''});
      for (final MapEntry(:key, :value) in config.entries) {
        expect(
          () => requireNoDevelopmentConfig({key: value}),
          throwsStateError,
        );
      }
    });
  });

  // CLOUD2-TC-009
  group('dev App Check', () {
    const channel = BasicMessageChannel<Object?>(
      'dev.flutter.pigeon.firebase_app_check_platform_interface'
      '.FirebaseAppCheckHostApi.activate',
      StandardMessageCodec(),
    );
    final messenger =
        TestWidgetsFlutterBinding.ensureInitialized().defaultBinaryMessenger;
    late List<Object?> steps;

    setUp(() {
      steps = [];
      messenger.setMockDecodedMessageHandler<Object?>(channel, (message) async {
        steps.add(message);
        return [null];
      });
    });
    tearDown(
      () => messenger.setMockDecodedMessageHandler<Object?>(channel, null),
    );

    Future<FirebaseApp> start(String projectId) => startDevelopment(
      initialize: () async {
        steps.add('initialize');
        return _App(projectId);
      },
      configure: (_) async => steps.add('configure'),
    );

    test('the debug providers are active before the other SDKs', () async {
      await start('karine-dev');
      expect(steps, [
        'initialize',
        // App, Android and Apple provider; no token, site key or Windows.
        [defaultFirebaseAppName, 'debug', 'debug', null, null, null],
        'configure',
      ]);
    });

    test('another project stops before App Check', () async {
      await expectLater(start('demo-karine-test'), throwsStateError);
      expect(steps, ['initialize']);
    });
  });

  test('a start without the defines stops before Firebase', () async {
    await expectLater(bootstrapFirebase(), throwsStateError);
  });
}

class _App extends Fake implements FirebaseApp {
  _App(String projectId)
    : options = FirebaseOptions(
        apiKey: 'synthetic',
        appId: 'synthetic',
        messagingSenderId: 'synthetic',
        projectId: projectId,
      );

  @override
  final String name = defaultFirebaseAppName;
  @override
  final FirebaseOptions options;
  @override
  Object? noSuchMethod(Invocation invocation) =>
      invocation.memberName == #registerService
      ? null
      : super.noSuchMethod(invocation);
}
