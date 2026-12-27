import 'dart:convert';
import 'dart:io';

const _flutterVersion = '3.47.5';
const _flutterRevision = '6a19cca56475dbfba1478ee68d7bd0c2ef891da1';
const _dartVersion = '3.13.4';
const _appId = 'tr.com.karineapp.mobile';
const _distributionSha256 =
    '69da9326e9172e435e986b750a438985ebd0b5ba2b908150f4e04b3be18f15d1';

const Map<String, Map<String, Object>> _toolchain = {
  'flutter': {
    'version': _flutterVersion,
    'revision': _flutterRevision,
    'dart': _dartVersion,
  },
  'android': {
    'applicationId': _appId,
    'minSdk': 29,
    'compileSdk': 36,
    'targetSdk': 36,
    'ndk': '28.2.13676358',
    'gradle': '9.9.4',
    'agp': '9.1.0',
    'kotlin': '2.4.0',
    'jvmTarget': 17,
  },
  'ios': {'bundleId': _appId, 'deploymentTarget': '15.0'},
};

const _pubspec = '''
name: karine_app
description: Karine Mobile HMGS hazırlık uygulaması.
publish_to: 'none'
version: 0.1.0+1
environment:
  sdk: '>=3.13.4 <3.13.5'
  flutter: '>=3.47.5 <3.47.6'
dependencies:
  flutter:
    sdk: flutter
  flutter_riverpod: 3.5.0
  go_router: 18.2.1
  flutter_svg: 2.6.0
dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: 6.0.0
flutter:
  uses-material-design: true
  assets:
    - assets/brand/mark-full-dark.svg
    - assets/brand/mark-small-light.svg
    - assets/brand/mark-small-dark.svg
    - assets/fonts/Inter-OFL.txt
    - assets/fonts/PlayfairDisplay-OFL.txt
  fonts:
    - family: Inter
      fonts:
        - asset: assets/fonts/Inter.ttf
    - family: PlayfairDisplay
      fonts:
        - asset: assets/fonts/PlayfairDisplay.ttf
''';

const Map<String, (String, String)> _lockedDirectPackages = {
  'flutter_riverpod': ('direct main', '3.5.0'),
  'go_router': ('direct main', '18.2.1'),
  'flutter_svg': ('direct main', '2.6.0'),
  'flutter_lints': ('direct dev', '6.0.0'),
};

/// Binary and verbatim files whose bytes are pinned by the approved prompts.
const Map<String, String> _pinnedHashes = {
  'android/gradle/wrapper/gradle-wrapper.jar':
      '621008afc4f5d59357fcf06ffa644dd5aade5e091bdc363742710445f73cdaf8',
  'assets/brand/mark-full-dark.svg':
      'ba103fe22225230d4c99fc34cc2506fbd95b074899e3bd227cae453f9335f1b7',
  'assets/brand/mark-small-light.svg':
      'c8ff7312f3f9305f8435ec3431b29a273c2c25c57bdfa16b8912ff41d397f08f',
  'assets/brand/mark-small-dark.svg':
      '9334eb8926236e0af555d650d5add8a54c9f5dd84751e630e80d0dc94ed89615',
  'assets/fonts/Inter.ttf':
      '29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031',
  'assets/fonts/Inter-OFL.txt':
      '5b9321a4298cfeb6b34354164a1c3afc3db114569984c502b9b35d988fd58c57',
  'assets/fonts/PlayfairDisplay.ttf':
      'c40f2293766a503bc70cce9e512ef844a4ccb7cbcde792fe2ea31d191917d8d6',
  'assets/fonts/PlayfairDisplay-OFL.txt':
      '566be814f8e96e93dfa16101331557eb6b5467e9e03f627c0910fe93ca12300e',
};
const _requiredFiles = [
  '.metadata',
  'android/build.gradle.kts',
  'android/gradle.properties',
  'android/gradlew',
  'android/gradlew.bat',
  'android/app/src/profile/AndroidManifest.xml',
  'ios/Flutter/AppFrameworkInfo.plist',
  'ios/Flutter/Debug.xcconfig',
  'ios/Flutter/Release.xcconfig',
  'ios/Runner/AppDelegate.swift',
  'ios/Runner/SceneDelegate.swift',
  'ios/Runner/Base.lproj/LaunchScreen.storyboard',
  'ios/Runner/Base.lproj/Main.storyboard',
  'ios/Runner.xcworkspace/contents.xcworkspacedata',
];

/// Service configuration, credentials and signing material that must not
/// exist anywhere in the foundation, even as ignored files.
final RegExp _forbiddenFile = RegExp(
  r'(^|/)(google-services\.json|GoogleService-Info\.plist|'
  r'firebase_options\.dart|firebase\.json|\.firebaserc|key\.properties|'
  r'serviceAccountKey\.json|\.env(\.(?!example$)[^/]*)?)$|'
  r'\.(jks|keystore|p12|pem|key|mobileprovision|entitlements)$|'
  r'-service-account\.json$',
);
const _skippedDirectories = {
  '.git',
  '.dart_tool',
  '.gradle',
  'build',
  'coverage',
  'ephemeral',
  'node_modules',
};

final List<String> _errors = [];

Future<void> main(List<String> arguments) async {
  if (arguments.isNotEmpty) {
    stderr.writeln('Usage: check_toolchain.dart');
    exitCode = 2;
    return;
  }

  _checkToolchainJson();
  _checkPubspec();
  _checkAndroid();
  _checkIos();
  _requiredFiles.forEach(_read);
  _checkForbiddenFiles(Directory('.'));
  await _checkSdk();
  for (final MapEntry(key: path, value: hash) in _pinnedHashes.entries) {
    await _checkHash(path, hash);
  }

  if (_errors.isEmpty) {
    stdout.writeln('TOOLCHAIN OK');
    return;
  }
  _errors.forEach(stderr.writeln);
  exitCode = 1;
}

void _expect(String subject, Object? expected, Object? actual) {
  if (expected != actual) {
    _errors.add('$subject: expected $expected, found $actual');
  }
}

/// Reads a text file; a missing file is reported and returned as empty.
String _read(String path) {
  final file = File(path);
  if (!file.existsSync()) {
    _errors.add('$path: missing-file');
    return '';
  }
  return file.readAsStringSync();
}

/// Requires that [pattern] captures exactly the [expected] values, in order.
void _expectCaptures(
  String path,
  String source,
  String label,
  String pattern,
  List<String> expected,
) {
  final actual = [
    for (final match in RegExp(pattern, multiLine: true).allMatches(source))
      match.group(1)!,
  ];
  _expect('$path $label', expected.join(', '), actual.join(', '));
}

void _expectAbsent(String path, String source, String text) {
  if (source.contains(text)) {
    _errors.add('$path: forbidden $text');
  }
}

void _checkToolchainJson() {
  const path = 'toolchain.json';
  final Object? decoded;
  try {
    decoded = jsonDecode(_read(path));
  } on FormatException {
    _errors.add('$path: invalid-json');
    return;
  }
  if (decoded is! Map<String, Object?>) {
    _errors.add('$path: invalid-shape');
    return;
  }
  _expect('$path keys', _toolchain.keys.join(', '), decoded.keys.join(', '));
  for (final MapEntry(key: name, value: expected) in _toolchain.entries) {
    final actual = decoded[name];
    if (actual is! Map<String, Object?>) {
      _errors.add('$path $name: invalid-shape');
      continue;
    }
    _expect(
      '$path $name keys',
      expected.keys.join(', '),
      actual.keys.join(', '),
    );
    for (final MapEntry(:key, :value) in expected.entries) {
      _expect('$path $name.$key', value, actual[key]);
    }
  }
}

void _checkPubspec() {
  if (_read('pubspec.yaml') != _pubspec) {
    _errors.add('pubspec.yaml: differs from the approved manifest');
  }
  const path = 'pubspec.lock';
  final lock = _read(path);
  for (final MapEntry(key: name, value: (kind, version))
      in _lockedDirectPackages.entries) {
    final entry = RegExp(
      '^  ${RegExp.escape(name)}:\\n((?:    .*\\n)+)',
      multiLine: true,
    ).firstMatch(lock)?.group(1);
    _expectCaptures(
      path,
      entry ?? '',
      '$name dependency',
      r'^    dependency: "?([^"\n]+)"?$',
      [kind],
    );
    _expectCaptures(
      path,
      entry ?? '',
      '$name version',
      r'^    version: "([^"]+)"$',
      [version],
    );
  }
  _expectCaptures(path, lock, 'dart constraint', r'^  dart: "([^"]+)"$', [
    '>=3.13.4 <3.13.5',
  ]);
  _expectCaptures(path, lock, 'flutter constraint', r'^  flutter: "([^"]+)"$', [
    '>=3.47.5 <3.47.6',
  ]);
}

void _checkAndroid() {
  const gradle = 'android/app/build.gradle.kts';
  final app = _read(gradle);
  const settings = {
    'namespace': ('"([^"]+)"', _appId),
    'applicationId': ('"([^"]+)"', _appId),
    'compileSdk': (r'(\S+)', '36'),
    'minSdk': (r'(\S+)', '29'),
    'targetSdk': (r'(\S+)', '36'),
    'ndkVersion': ('"([^"]+)"', '28.2.13676358'),
    'sourceCompatibility': (r'(\S+)', 'JavaVersion.VERSION_17'),
    'targetCompatibility': (r'(\S+)', 'JavaVersion.VERSION_17'),
    'jvmTarget': (r'(\S+)', 'org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17'),
  };
  for (final MapEntry(key: name, value: (pattern, expected))
      in settings.entries) {
    _expectCaptures(gradle, app, name, '^\\s*$name = $pattern\$', [expected]);
  }
  _expectAbsent(gradle, app, 'signingConfig');

  const settingsPath = 'android/settings.gradle.kts';
  final plugins = _read(settingsPath);
  const pluginVersions = {
    'com.android.application': '9.1.0',
    'org.jetbrains.kotlin.android': '2.4.0',
  };
  for (final MapEntry(key: id, value: version) in pluginVersions.entries) {
    _expectCaptures(
      settingsPath,
      plugins,
      id,
      '^\\s*id\\("${RegExp.escape(id)}"\\) version "([^"]+)" apply false\$',
      [version],
    );
  }

  const activity =
      'android/app/src/main/kotlin/tr/com/karineapp/mobile/MainActivity.kt';
  final kotlin = _read(activity);
  _expectCaptures(activity, kotlin, 'package', r'^package (\S+)$', [_appId]);
  _expectCaptures(activity, kotlin, 'class', r'^class (.+)$', [
    'MainActivity : FlutterActivity()',
  ]);

  const manifest = 'android/app/src/main/AndroidManifest.xml';
  final main = _read(manifest);
  _expectCaptures(manifest, main, 'label', 'android:label="([^"]*)"', [
    'Karine',
  ]);
  _expectAbsent(manifest, main, '<uses-permission');
  const internetOnly = ['android.permission.INTERNET'];
  for (final variant in ['debug', 'profile']) {
    final path = 'android/app/src/$variant/AndroidManifest.xml';
    _expectCaptures(
      path,
      _read(path),
      'permissions',
      r'<uses-permission[^>]*android:name="([^"]*)"',
      internetOnly,
    );
  }

  const wrapper = 'android/gradle/wrapper/gradle-wrapper.properties';
  final properties = _read(wrapper);
  _expectCaptures(
    wrapper,
    properties,
    'distributionUrl',
    r'^distributionUrl=(.*)$',
    [r'https\://services.gradle.org/distributions/gradle-9.9.4-all.zip'],
  );
  _expectCaptures(
    wrapper,
    properties,
    'distributionSha256Sum',
    r'^distributionSha256Sum=(.*)$',
    [_distributionSha256],
  );

  if (File('android/gradlew').existsSync()) {
    final executable = File('android/gradlew').statSync().mode & 0x49;
    _expect('android/gradlew executable', true, executable == 0x49);
  }
}

void _checkIos() {
  const project = 'ios/Runner.xcodeproj/project.pbxproj';
  final source = _read(project);
  _expectCaptures(
    project,
    source,
    'bundle identifiers',
    r'^\s*PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);$',
    [_appId, for (var i = 0; i < 3; i++) '$_appId.RunnerTests', _appId, _appId],
  );
  _expectCaptures(
    project,
    source,
    'deployment targets',
    r'^\s*IPHONEOS_DEPLOYMENT_TARGET = ([^;]+);$',
    ['15.0', '15.0', '15.0'],
  );
  _expectAbsent(project, source, 'DEVELOPMENT_TEAM');
  _expectAbsent(project, source, 'CODE_SIGN_ENTITLEMENTS');

  const plist = 'ios/Runner/Info.plist';
  final info = _read(plist);
  const names = {
    'CFBundleDisplayName': 'Karine',
    'CFBundleName': 'Karine',
    'CFBundleIdentifier': r'$(PRODUCT_BUNDLE_IDENTIFIER)',
  };
  for (final MapEntry(:key, :value) in names.entries) {
    _expectCaptures(
      plist,
      info,
      key,
      '<key>$key</key>\\s*<string>([^<]*)</string>',
      [value],
    );
  }
  _expectAbsent(plist, info, 'UsageDescription');
}

void _checkForbiddenFiles(Directory directory) {
  for (final entity in directory.listSync(followLinks: false)) {
    final path = entity.path.replaceAll(r'\', '/');
    if (entity is Directory) {
      if (!_skippedDirectories.contains(path.split('/').last)) {
        _checkForbiddenFiles(entity);
      }
    } else if (_forbiddenFile.hasMatch(path)) {
      _errors.add('${path.substring(2)}: forbidden-file');
    }
  }
}

Future<String> _run(String executable, List<String> arguments) async {
  try {
    final result = await Process.run(executable, arguments);
    if (result.exitCode == 0) {
      return '${result.stdout}';
    }
    _errors.add('$executable: exit code ${result.exitCode}');
  } on ProcessException {
    _errors.add('$executable: not runnable');
  }
  return '';
}

Future<void> _checkSdk() async {
  final output = await _run('flutter', ['--version', '--machine']);
  Object? version;
  try {
    // The tool may print first-run notices before the JSON document.
    final start = output.indexOf('{');
    version = jsonDecode(start < 0 ? '' : output.substring(start));
  } on FormatException {
    version = null;
  }
  if (version is Map<String, Object?>) {
    _expect('flutter version', _flutterVersion, version['frameworkVersion']);
    _expect('flutter revision', _flutterRevision, version['frameworkRevision']);
    _expect('flutter dart', _dartVersion, version['dartSdkVersion']);
    _expect('flutter channel', 'stable', version['channel']);
  } else {
    _errors.add('flutter --version --machine: invalid-json');
  }

  final dart = await _run('dart', ['--version']);
  _expect(
    'dart version',
    _dartVersion,
    RegExp(r'^Dart SDK version: (\S+) \(stable\)').firstMatch(dart)?.group(1),
  );
}

Future<void> _checkHash(String path, String expected) async {
  if (!File(path).existsSync()) {
    _errors.add('$path: missing-file');
    return;
  }
  String output;
  try {
    final result = await Process.run('shasum', ['-a', '256', path]);
    output = result.exitCode == 0 ? '${result.stdout}' : '';
  } on ProcessException {
    output = await _run('sha256sum', [path]);
  }
  _expect('$path sha256', expected, output.trim().split(RegExp(r'\s+')).first);
}
