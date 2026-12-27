import 'dart:io';

/// Exact import headers of the only Dart files allowed in the app.
/// The allowed graph is main -> app -> router and theme, router -> auth
/// pages, pages -> auth widgets and shared, widgets -> shared. Any other
/// edge, including a cycle, breaks a header comparison.
const Map<String, String> _allowedHeaders = {
  'lib/main.dart': '''
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/app.dart';

''',
  'lib/app/app.dart': '''
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/routing/app_router.dart';
import 'package:karine_app/shared/theme/karine_theme.dart';

''',
  'lib/app/routing/app_router.dart': '''
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/launch_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';

''',
  'lib/features/auth/presentation/pages/forgot_password_page.dart': '''
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

''',
  'lib/features/auth/presentation/pages/launch_page.dart': '''
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/karine_brand.dart';

''',
  'lib/features/auth/presentation/pages/login_page.dart': '''
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

''',
  'lib/features/auth/presentation/pages/register_page.dart': '''
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

''',
  'lib/features/auth/presentation/widgets/auth_field.dart': '''
import 'package:flutter/material.dart';

''',
  'lib/features/auth/presentation/widgets/auth_layout.dart': '''
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/karine_brand.dart';

''',
  'lib/shared/theme/karine_colors.dart': '''
import 'package:flutter/painting.dart';

''',
  'lib/shared/theme/karine_theme.dart': '''
import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

''',
  'lib/shared/widgets/karine_brand.dart': '''
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

''',
};

/// Matches a directive at the start of a line, optionally behind a block
/// comment, or directly after another statement on the same line.
final RegExp _directive = RegExp(
  r'(?:^|;|\*/)[ \t]*(?:import|export|part|library|augment)\b',
  multiLine: true,
);

void main(List<String> arguments) {
  final String root;
  switch (arguments) {
    case []:
      root = Directory.current.path;
    case ['--root', final path] when path.isNotEmpty:
      root = path;
    default:
      stderr.writeln('Usage: check_architecture.dart [--root <directory>]');
      exitCode = 2;
      return;
  }

  final violations = _check(Directory(root));
  if (violations.isEmpty) {
    stdout.writeln('ARCHITECTURE OK');
    return;
  }
  violations.forEach(stderr.writeln);
  exitCode = 1;
}

List<String> _check(Directory root) {
  final libPath = '${root.path}/lib';
  if (FileSystemEntity.typeSync(libPath, followLinks: false) !=
      FileSystemEntityType.directory) {
    return ['lib: missing-directory'];
  }

  final violations = <String>[];
  final found = <String>{};
  final entities = Directory(libPath)
      .listSync(recursive: true, followLinks: false);
  for (final entity in entities) {
    final path = entity.path
        .substring(root.path.length + 1)
        .replaceAll(r'\', '/');
    if (entity is Link) {
      violations.add('$path: symlink');
    } else if (entity is File && path.endsWith('.dart')) {
      found.add(path);
      if (!_allowedHeaders.containsKey(path)) {
        violations.add('$path: unexpected-file');
      }
    }
  }

  for (final MapEntry(key: path, value: header) in _allowedHeaders.entries) {
    if (!found.contains(path)) {
      violations.add('$path: missing-file');
      continue;
    }
    final source = File('${root.path}/$path').readAsStringSync();
    if (!source.startsWith(header)) {
      violations.add('$path: import-header');
    } else if (_directive.hasMatch(source.substring(header.length))) {
      violations.add('$path: extra-directive');
    }
  }
  return violations..sort();
}
