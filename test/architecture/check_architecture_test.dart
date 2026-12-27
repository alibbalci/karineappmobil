import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

const _pages = 'lib/features/auth/presentation/pages';
const _widgets = 'lib/features/auth/presentation/widgets';
const _main = 'lib/main.dart';
const _app = 'lib/app/app.dart';
const _router = 'lib/app/routing/app_router.dart';
const _forgotPage = '$_pages/forgot_password_page.dart';
const _launchPage = '$_pages/launch_page.dart';
const _loginPage = '$_pages/login_page.dart';
const _registerPage = '$_pages/register_page.dart';
const _authField = '$_widgets/auth_field.dart';
const _authLayout = '$_widgets/auth_layout.dart';
const _colors = 'lib/shared/theme/karine_colors.dart';
const _theme = 'lib/shared/theme/karine_theme.dart';
const _brand = 'lib/shared/widgets/karine_brand.dart';

const _fixture = {
  _main: '''
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/app.dart';

void main() {}
''',
  _app: '''
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/routing/app_router.dart';
import 'package:karine_app/shared/theme/karine_theme.dart';

final class KarineApp {}
''',
  _router: '''
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/launch_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';

final Object? appRouterProvider = null;
''',
  _forgotPage: '''
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

final class ForgotPasswordPage {}
''',
  _launchPage: '''
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/karine_brand.dart';

final class LaunchPage {}
''',
  _loginPage: '''
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

final class LoginPage {}
''',
  _registerPage: '''
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

final class RegisterPage {}
''',
  _authField: '''
import 'package:flutter/material.dart';

final class AuthField {}
''',
  _authLayout: '''
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/karine_brand.dart';

final class AuthLayout {}
''',
  _colors: '''
import 'package:flutter/painting.dart';

abstract final class KarineColors {}
''',
  _theme: '''
import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

abstract final class KarineTheme {}
''',
  _brand: '''
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

final class KarineBrand {}
''',
};

Future<ProcessResult> _check(
  Map<String, String> files, {
  String? symlink,
}) async {
  final root = Directory.systemTemp.createTempSync('karine_architecture_');
  try {
    for (final MapEntry(key: path, value: source) in files.entries) {
      File('${root.path}/$path')
        ..createSync(recursive: true)
        ..writeAsStringSync(source);
    }
    if (symlink != null) {
      Link('${root.path}/$symlink').createSync('${root.path}/$_main');
    }
    return await Process.run('dart', [
      'run',
      'scripts/check_architecture.dart',
      '--root',
      root.path,
    ]);
  } finally {
    root.deleteSync(recursive: true);
  }
}

Map<String, String> _replace(String path, String from, String to) {
  final source = _fixture[path]!;
  expect(source, contains(from));
  return {..._fixture, path: source.replaceFirst(from, to)};
}

void main() {
  // TC-UI-FOUNDATION-008
  test('accepts the auth preview graph', () async {
    final result = await _check(_fixture);

    expect(result.exitCode, 0, reason: '${result.stderr}');
    expect(result.stdout, contains('ARCHITECTURE OK'));
  });

  // TC-UI-FOUNDATION-008
  test('rejects extra or forbidden directives and files', () async {
    Map<String, String> addImport(String path, String uri) => _replace(
      path,
      "import 'package:flutter/material.dart';\n",
      "import 'package:flutter/material.dart';\nimport '$uri';\n",
    );

    final mutations = <String, (Map<String, String>, String)>{
      'relative import': (
        _replace(_main, 'package:karine_app/app/app.dart', 'app/app.dart'),
        '$_main: import-header',
      ),
      'firebase import': (
        addImport(_loginPage, 'package:firebase_auth/firebase_auth.dart'),
        '$_loginPage: import-header',
      ),
      'data import': (
        addImport(
          _loginPage,
          'package:karine_app/features/auth/data/auth_repository_impl.dart',
        ),
        '$_loginPage: import-header',
      ),
      'shared to feature': (
        addImport(
          _brand,
          'package:karine_app/features/auth/presentation/widgets/auth_field.dart',
        ),
        '$_brand: import-header',
      ),
      'extra export': (
        _replace(
          _app,
          'final class',
          "export 'package:karine_app/main.dart';\n\nfinal class",
        ),
        '$_app: extra-directive',
      ),
      'part': (
        _replace(
          _authField,
          'final class',
          "part 'auth_field.g.dart';\n\nfinal class",
        ),
        '$_authField: extra-directive',
      ),
      'import order': (
        _replace(
          _router,
          "import 'package:flutter_riverpod/flutter_riverpod.dart';\n"
              "import 'package:go_router/go_router.dart';\n",
          "import 'package:go_router/go_router.dart';\n"
              "import 'package:flutter_riverpod/flutter_riverpod.dart';\n",
        ),
        '$_router: import-header',
      ),
      'extra feature file': (
        {..._fixture, 'lib/features/evil.dart': 'final class Evil {}\n'},
        'lib/features/evil.dart: unexpected-file',
      ),
      'missing file': (
        {..._fixture}..remove(_launchPage),
        '$_launchPage: missing-file',
      ),
      'cycle to router': (
        _replace(
          _launchPage,
          'final class',
          "import 'package:karine_app/app/routing/app_router.dart';\n\n"
              'final class',
        ),
        '$_launchPage: extra-directive',
      ),
    };

    await Future.wait([
      for (final MapEntry(key: name, value: (files, violation))
          in mutations.entries)
        _check(files).then((result) {
          expect(result.exitCode, 1, reason: name);
          expect(result.stderr, contains(violation), reason: name);
        }),
    ]);
  });

  // TC-UI-FOUNDATION-008
  test('rejects a symlink inside lib', () async {
    final result = await _check(_fixture, symlink: 'lib/app/linked.dart');

    expect(result.exitCode, 1);
    expect(result.stderr, contains('lib/app/linked.dart: symlink'));
  });
}
