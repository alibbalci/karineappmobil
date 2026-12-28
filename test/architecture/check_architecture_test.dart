import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

const _auth = 'lib/features/auth';
const _main = 'lib/main.dart';
const _router = 'lib/app/routing/app_router.dart';
const _providers = 'lib/app/di/auth_providers.dart';
const _result = 'lib/core/errors/result.dart';
const _brand = 'lib/shared/widgets/karine_brand.dart';
const _validation = '$_auth/domain/usecases/auth_validation.dart';
const _repository = '$_auth/data/repositories/auth_repository_impl.dart';
const _controller = '$_auth/presentation/controllers/auth_controller.dart';
const _loginPage = '$_auth/presentation/pages/login_page.dart';
const _practicePage =
    'lib/features/practice/presentation/pages/practice_setup_page.dart';
const _homePage = 'lib/features/home/presentation/pages/home_page.dart';

/// The real sources, so the accepted graph is the one that ships.
final Map<String, String> _sources = {
  for (final file in Directory('lib').listSync(recursive: true))
    if (file is File && file.path.endsWith('.dart'))
      file.path: file.readAsStringSync(),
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

Map<String, String> _prepend(String path, String directive) => {
  ..._sources,
  path: '$directive\n${_sources[path]!}',
};

void main() {
  // TC-UI-FOUNDATION-008
  test('accepts the shipped graph', () async {
    final result = await _check(_sources);

    expect(result.exitCode, 0, reason: '${result.stderr}');
    expect(result.stdout, contains('ARCHITECTURE OK'));
  });

  // TC-UI-FOUNDATION-008
  test('rejects forbidden imports, directives and files', () async {
    (Map<String, String>, String) refused(String path, String uri) =>
        (_prepend(path, "import '$uri';"), '$path: forbidden-import $uri');
    const app = 'package:karine_app';

    final mutations = <String, (Map<String, String>, String)>{
      'relative import': refused(_main, 'app/app.dart'),
      'firebase in a page': refused(
        _loginPage,
        'package:firebase_auth/firebase_auth.dart',
      ),
      'data in a page': refused(
        _loginPage,
        '$app/features/auth/data/repositories/auth_repository_impl.dart',
      ),
      'router in a page': refused(
        _loginPage,
        '$app/app/routing/app_router.dart',
      ),
      'another feature': refused(
        _homePage,
        '$app/features/auth/presentation/controllers/auth_controller.dart',
      ),
      'providers of another feature': refused(
        _homePage,
        '$app/app/di/auth_providers.dart',
      ),
      'flutter in domain': refused(
        _validation,
        'package:flutter/foundation.dart',
      ),
      'riverpod in domain': refused(
        _validation,
        'package:flutter_riverpod/flutter_riverpod.dart',
      ),
      'data in domain': refused(
        _validation,
        '$app/features/auth/data/models/auth_dto.dart',
      ),
      'presentation in data': refused(
        _repository,
        '$app/features/auth/presentation/widgets/auth_field.dart',
      ),
      'presentation in di': refused(
        _providers,
        '$app/features/auth/presentation/controllers/auth_controller.dart',
      ),
      'data in the router': refused(
        _router,
        '$app/features/auth/data/models/auth_dto.dart',
      ),
      'feature in core': refused(
        _result,
        '$app/features/auth/domain/entities/auth_session.dart',
      ),
      'firebase in pure core': refused(
        _result,
        'package:cloud_functions/cloud_functions.dart',
      ),
      'feature in core firebase': refused(
        'lib/core/firebase/callable_failure.dart',
        '$app/features/auth/domain/entities/auth_session.dart',
      ),
      'data in the shell': refused(
        'lib/app/routing/main_shell.dart',
        '$app/features/home/data/models/home_overview_dto.dart',
      ),
      'another feature in practice': refused(
        _practicePage,
        '$app/features/home/presentation/controllers/home_controller.dart',
      ),
      'feature in shared': refused(
        _brand,
        '$app/features/auth/presentation/widgets/auth_field.dart',
      ),
      'dart:io': refused(_controller, 'dart:io'),
      'export': (
        _prepend(_result, "export '$app/core/errors/app_failure.dart';"),
        '$_result: forbidden-directive export',
      ),
      'conditional import': (
        _prepend(_main, "import 'a.dart' if (dart.library.io) 'b.dart';"),
        '$_main: forbidden-directive import',
      ),
      'part': (
        {..._sources, _result: "${_sources[_result]}\npart 'x.g.dart';\n"},
        '$_result: forbidden-directive part',
      ),
      'cycle': (
        _prepend(
          'lib/core/errors/app_error_code.dart',
          "import '$app/core/errors/result.dart';",
        ),
        '$_result: import-cycle',
      ),
      'extra file': (
        {..._sources, 'lib/features/evil.dart': 'final class Evil {}\n'},
        'lib/features/evil.dart: unexpected-file',
      ),
      'missing file': (
        {..._sources}..remove(_homePage),
        '$_homePage: missing-file',
      ),
    };

    for (final MapEntry(key: name, value: (files, violation))
        in mutations.entries) {
      final result = await _check(files);
      expect(result.exitCode, 1, reason: name);
      expect(result.stderr, contains(violation), reason: name);
    }
  }, timeout: const Timeout(Duration(minutes: 2)));

  // TC-UI-FOUNDATION-008
  test('rejects a symlink inside lib', () async {
    final result = await _check(_sources, symlink: 'lib/app/linked.dart');

    expect(result.exitCode, 1);
    expect(result.stderr, contains('lib/app/linked.dart: symlink'));
  });
}
