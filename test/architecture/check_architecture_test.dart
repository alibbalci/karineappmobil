import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

const _main = 'lib/main.dart';
const _app = 'lib/app/app.dart';
const _router = 'lib/app/routing/app_router.dart';
const _page = 'lib/app/foundation/foundation_status_page.dart';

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

final class KarineApp {}
''',
  _router: '''
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/app/foundation/foundation_status_page.dart';

final Object? appRouterProvider = null;
''',
  _page: '''
import 'package:flutter/material.dart';

final class FoundationStatusPage {}
''',
};

Future<ProcessResult> _check(Map<String, String> files) async {
  final root = Directory.systemTemp.createTempSync('karine_architecture_');
  try {
    for (final MapEntry(key: path, value: source) in files.entries) {
      File('${root.path}/$path')
        ..createSync(recursive: true)
        ..writeAsStringSync(source);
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
  // TC-SETUP-005
  test('accepts the four-file foundation graph', () async {
    final result = await _check(_fixture);

    expect(result.exitCode, 0, reason: '${result.stderr}');
    expect(result.stdout, contains('ARCHITECTURE OK'));
  });

  // TC-SETUP-006
  test('rejects extra or forbidden directives and files', () async {
    final mutations = <String, (Map<String, String>, String)>{
      'relative import': (
        _replace(_main, 'package:karine_app/app/app.dart', 'app/app.dart'),
        '$_main: import-header',
      ),
      'firebase import': (
        _replace(
          _app,
          "import 'package:flutter/material.dart';\n",
          "import 'package:firebase_core/firebase_core.dart';\n"
              "import 'package:flutter/material.dart';\n",
        ),
        '$_app: import-header',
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
        _replace(_page, 'final class', "part 'page.g.dart';\n\nfinal class"),
        '$_page: extra-directive',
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
      'cycle to main': (
        _replace(
          _page,
          'final class',
          "import 'package:karine_app/main.dart';\n\nfinal class",
        ),
        '$_page: extra-directive',
      ),
    };

    for (final MapEntry(key: name, value: (files, violation))
        in mutations.entries) {
      final result = await _check(files);
      expect(result.exitCode, 1, reason: name);
      expect(result.stderr, contains(violation), reason: name);
    }
  });
}
