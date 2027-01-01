import 'dart:io';

const _package = 'package:karine_app/';
const _auth = 'lib/features/auth';
const _duel = 'lib/features/duel';
const _home = 'lib/features/home';
const _league = 'lib/features/league';
const _notifications = 'lib/features/notifications';
const _practice = 'lib/features/practice';
const _profile = 'lib/features/profile';

/// Every Dart file of the approved prompts; anything else is refused.
const Set<String> _allowedFiles = {
  'lib/main.dart',
  'lib/app/app.dart',
  'lib/app/bootstrap/firebase_bootstrap.dart',
  'lib/app/di/auth_providers.dart',
  'lib/app/di/duel_providers.dart',
  'lib/app/di/home_providers.dart',
  'lib/app/di/league_providers.dart',
  'lib/app/di/notifications_providers.dart',
  'lib/app/di/practice_providers.dart',
  'lib/app/di/profile_providers.dart',
  'lib/app/routing/app_router.dart',
  'lib/app/routing/main_shell.dart',
  'lib/app/routing/running_work_panel.dart',
  'lib/core/config/client_build.dart',
  'lib/core/config/istanbul_time.dart',
  'lib/core/config/league.dart',
  'lib/core/config/person_name.dart',
  'lib/core/config/player_title.dart',
  'lib/core/errors/app_error_code.dart',
  'lib/core/errors/app_failure.dart',
  'lib/core/errors/pending_operation.dart',
  'lib/core/errors/result.dart',
  'lib/core/firebase/callable_envelope.dart',
  'lib/core/firebase/callable_failure.dart',
  'lib/core/firebase/firebase_environment.dart',
  '$_auth/data/datasources/auth_remote_data_source.dart',
  '$_auth/data/datasources/secure_verification_cooldown_store.dart',
  '$_auth/data/mappers/auth_failure_mapper.dart',
  '$_auth/data/mappers/auth_mapper.dart',
  '$_auth/data/models/auth_dto.dart',
  '$_auth/data/repositories/auth_repository_impl.dart',
  '$_auth/domain/entities/app_config.dart',
  '$_auth/domain/entities/auth_session.dart',
  '$_auth/domain/entities/registration_input.dart',
  '$_auth/domain/entities/session_access.dart',
  '$_auth/domain/repositories/auth_repository.dart',
  '$_auth/domain/usecases/auth_actions.dart',
  '$_auth/domain/usecases/auth_validation.dart',
  '$_auth/domain/usecases/resolve_access.dart',
  '$_auth/domain/usecases/verification_cooldown.dart',
  '$_auth/presentation/controllers/auth_controller.dart',
  '$_auth/presentation/pages/auth_blocked_page.dart',
  '$_auth/presentation/pages/forgot_password_page.dart',
  '$_auth/presentation/pages/launch_page.dart',
  '$_auth/presentation/pages/login_page.dart',
  '$_auth/presentation/pages/register_page.dart',
  '$_auth/presentation/pages/verify_email_page.dart',
  '$_auth/presentation/widgets/auth_field.dart',
  '$_auth/presentation/widgets/auth_layout.dart',
  '$_duel/data/datasources/duel_remote_data_source.dart',
  '$_duel/data/mappers/duel_mapper.dart',
  '$_duel/data/models/duel_wire.dart',
  '$_duel/data/repositories/duel_repository_impl.dart',
  '$_duel/domain/entities/duel.dart',
  '$_duel/domain/entities/duel_result.dart',
  '$_duel/domain/entities/duel_state.dart',
  '$_duel/domain/entities/ranked_queue.dart',
  '$_duel/domain/repositories/duel_repository.dart',
  '$_duel/domain/usecases/duel_actions.dart',
  '$_duel/presentation/controllers/duel_controller.dart',
  '$_duel/presentation/controllers/duel_invite_controller.dart',
  '$_duel/presentation/controllers/duel_lobby_controller.dart',
  '$_duel/presentation/controllers/duel_play_controller.dart',
  '$_duel/presentation/controllers/duel_result_controller.dart',
  '$_duel/presentation/controllers/ranked_queue_controller.dart',
  '$_duel/presentation/pages/duel_detail_page.dart',
  '$_duel/presentation/pages/duel_history_page.dart',
  '$_duel/presentation/pages/duel_lobby_page.dart',
  '$_duel/presentation/pages/duel_play_page.dart',
  '$_duel/presentation/pages/duel_result_page.dart',
  '$_duel/presentation/pages/duel_review_page.dart',
  '$_duel/presentation/pages/duel_wait_page.dart',
  '$_duel/presentation/pages/ranked_queue_page.dart',
  '$_duel/presentation/widgets/course_field.dart',
  '$_duel/presentation/widgets/duel_arena.dart',
  '$_duel/presentation/widgets/duel_modes.dart',
  '$_duel/presentation/widgets/duel_option_card.dart',
  '$_duel/presentation/widgets/duel_question_card.dart',
  '$_duel/presentation/widgets/duel_result_loader.dart',
  '$_duel/presentation/widgets/duel_texts.dart',
  '$_duel/presentation/widgets/duel_tiles.dart',
  '$_duel/presentation/widgets/duel_timer.dart',
  '$_duel/presentation/widgets/invite_form.dart',
  '$_duel/presentation/widgets/ranked_form.dart',
  '$_duel/presentation/widgets/verdict_card.dart',
  '$_home/data/datasources/home_remote_data_source.dart',
  '$_home/data/mappers/home_mapper.dart',
  '$_home/data/models/home_overview_dto.dart',
  '$_home/data/repositories/home_repository_impl.dart',
  '$_home/domain/entities/home_overview.dart',
  '$_home/domain/repositories/home_repository.dart',
  '$_home/domain/usecases/get_home_overview.dart',
  '$_home/presentation/controllers/home_controller.dart',
  '$_home/presentation/pages/home_page.dart',
  '$_home/presentation/widgets/continue_card.dart',
  '$_home/presentation/widgets/course_row.dart',
  '$_home/presentation/widgets/duel_hero.dart',
  '$_home/presentation/widgets/home_skeleton.dart',
  '$_home/presentation/widgets/practice_card.dart',
  '$_league/data/datasources/league_remote_data_source.dart',
  '$_league/data/mappers/league_mapper.dart',
  '$_league/data/repositories/league_repository_impl.dart',
  '$_league/domain/entities/league.dart',
  '$_league/domain/repositories/league_repository.dart',
  '$_league/domain/usecases/league_actions.dart',
  '$_league/presentation/controllers/league_controller.dart',
  '$_league/presentation/controllers/league_history_controller.dart',
  '$_league/presentation/pages/league_history_page.dart',
  '$_league/presentation/pages/league_page.dart',
  '$_league/presentation/widgets/league_hero.dart',
  '$_league/presentation/widgets/league_ranking.dart',
  '$_league/presentation/widgets/league_texts.dart',
  '$_league/presentation/widgets/league_tiers.dart',
  '$_notifications/data/datasources/notification_remote_data_source.dart',
  '$_notifications/data/mappers/notification_mapper.dart',
  '$_notifications/data/repositories/notification_repository_impl.dart',
  '$_notifications/domain/entities/app_notification.dart',
  '$_notifications/domain/repositories/notification_repository.dart',
  '$_notifications/domain/usecases/notification_actions.dart',
  '$_notifications/presentation/controllers/notification_controller.dart',
  '$_notifications/presentation/pages/announcement_page.dart',
  '$_notifications/presentation/pages/notifications_page.dart',
  '$_notifications/presentation/widgets/notification_row.dart',
  '$_practice/data/datasources/practice_remote_data_source.dart',
  '$_practice/data/mappers/practice_mapper.dart',
  '$_practice/data/models/practice_wire.dart',
  '$_practice/data/repositories/practice_repository_impl.dart',
  '$_practice/domain/entities/practice_catalog.dart',
  '$_practice/domain/entities/practice_review.dart',
  '$_practice/domain/entities/practice_session.dart',
  '$_practice/domain/repositories/practice_repository.dart',
  '$_practice/domain/usecases/practice_actions.dart',
  '$_practice/domain/usecases/practice_reads.dart',
  '$_practice/presentation/controllers/practice_history_controller.dart',
  '$_practice/presentation/controllers/practice_review_controller.dart',
  '$_practice/presentation/controllers/practice_session_controller.dart',
  '$_practice/presentation/controllers/practice_setup_controller.dart',
  '$_practice/presentation/pages/practice_history_page.dart',
  '$_practice/presentation/pages/practice_result_page.dart',
  '$_practice/presentation/pages/practice_review_page.dart',
  '$_practice/presentation/pages/practice_session_page.dart',
  '$_practice/presentation/pages/practice_setup_page.dart',
  '$_practice/presentation/widgets/option_card.dart',
  '$_practice/presentation/widgets/practice_feedback.dart',
  '$_practice/presentation/widgets/practice_hero.dart',
  '$_practice/presentation/widgets/question_view.dart',
  '$_practice/presentation/widgets/result_view.dart',
  '$_practice/presentation/widgets/review_loader.dart',
  '$_practice/presentation/widgets/setup_form.dart',
  '$_profile/data/datasources/profile_remote_data_source.dart',
  '$_profile/data/mappers/profile_mapper.dart',
  '$_profile/data/repositories/profile_repository_impl.dart',
  '$_profile/domain/entities/achievements.dart',
  '$_profile/domain/entities/profile_overview.dart',
  '$_profile/domain/repositories/profile_repository.dart',
  '$_profile/domain/usecases/update_profile_name.dart',
  '$_profile/presentation/controllers/profile_controller.dart',
  '$_profile/presentation/pages/edit_profile_page.dart',
  '$_profile/presentation/pages/profile_page.dart',
  '$_profile/presentation/pages/settings_page.dart',
  '$_profile/presentation/pages/statistics_page.dart',
  '$_profile/presentation/widgets/badge_showcase.dart',
  '$_profile/presentation/widgets/profile_frame.dart',
  '$_profile/presentation/widgets/profile_parts.dart',
  '$_profile/presentation/widgets/title_path.dart',
  'lib/shared/theme/karine_colors.dart',
  'lib/shared/theme/karine_theme.dart',
  'lib/shared/widgets/dark_feedback.dart',
  'lib/shared/widgets/dark_frame.dart',
  'lib/shared/widgets/dark_surfaces.dart',
  'lib/shared/widgets/karine_bottom_nav.dart',
  'lib/shared/widgets/karine_brand.dart',
  'lib/shared/widgets/light_feedback.dart',
  'lib/shared/widgets/light_frame.dart',
  'lib/shared/widgets/light_surfaces.dart',
  'lib/shared/widgets/scroll_into_view.dart',
};

/// What one layer may import (PDD-10 2.2). `<feature>` stands for the
/// importing file's own feature, so no feature reaches into another one.
typedef _Layer = ({RegExp files, List<String> internal, List<String> external});

final List<_Layer> _layers = [
  (
    files: RegExp(r'^lib/main\.dart$'),
    internal: ['app/app.dart', 'app/bootstrap/', 'app/di/'],
    external: ['package:flutter/', 'package:flutter_riverpod/'],
  ),
  (
    files: RegExp(r'^lib/app/bootstrap/'),
    internal: ['core/'],
    external: [
      'package:flutter/foundation.dart',
      'package:firebase_app_check/',
      ..._firebase,
    ],
  ),
  (
    files: RegExp(r'^lib/app/di/'),
    internal: [
      'app/di/',
      'core/',
      'features/<any>/domain/',
      'features/<any>/data/',
    ],
    external: [
      'package:flutter/foundation.dart',
      'package:flutter_riverpod/',
      'package:firebase_core/',
      'package:flutter_secure_storage/',
      'package:uuid/',
    ],
  ),
  (
    files: RegExp(r'^lib/app/(app\.dart$|routing/)'),
    internal: [
      'app/routing/',
      'features/<any>/domain/',
      'features/<any>/presentation/',
      'shared/',
    ],
    external: [
      'package:flutter/',
      'package:flutter_riverpod/',
      'package:go_router/',
    ],
  ),
  (
    files: RegExp(r'^lib/core/firebase/'),
    internal: ['core/'],
    external: ['package:cloud_functions/'],
  ),
  (
    files: RegExp(r'^lib/core/(?!firebase/)'),
    internal: ['core/config/', 'core/errors/'],
    external: [],
  ),
  (
    files: RegExp(r'^lib/shared/'),
    internal: ['shared/'],
    external: ['package:flutter/', 'package:flutter_svg/'],
  ),
  (
    files: RegExp(r'^lib/features/[a-z_]+/domain/'),
    internal: ['core/', 'features/<feature>/domain/'],
    external: [],
  ),
  (
    files: RegExp(r'^lib/features/[a-z_]+/data/'),
    internal: [
      'core/',
      'features/<feature>/domain/',
      'features/<feature>/data/',
    ],
    external: [
      'package:flutter/services.dart',
      'package:flutter_secure_storage/',
      ..._firebase,
    ],
  ),
  (
    files: RegExp(r'^lib/features/[a-z_]+/presentation/'),
    internal: [
      'app/di/<feature>_providers.dart',
      'core/',
      'features/<feature>/domain/',
      'features/<feature>/presentation/',
      'shared/',
    ],
    external: [
      'package:flutter/',
      'package:flutter_riverpod/',
      'package:flutter_svg/',
      'package:go_router/',
    ],
  ),
];

const _firebase = [
  'package:cloud_firestore/',
  'package:cloud_functions/',
  'package:firebase_auth/',
  'package:firebase_core/',
];

/// The pure libraries every layer may use; `dart:io` is not one of them.
const _dartLibraries = {'dart:async', 'dart:math'};

/// Matches a directive at the start of a line, optionally behind a block
/// comment, or directly after another statement on the same line.
final RegExp _directive = RegExp(
  r'(?:^|;|\*/)[ \t]*(import|export|part|library|augment)\b([^;]*)',
  multiLine: true,
);

/// One plain URI with an optional prefix; no conditional import.
final RegExp _importUri = RegExp(r"^\s*'([^'$\\]+)'(?:\s+as\s+\w+)?\s*$");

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
  final graph = <String, List<String>>{};
  final entities = Directory(libPath)
      .listSync(recursive: true, followLinks: false);
  for (final entity in entities) {
    final path = entity.path
        .substring(root.path.length + 1)
        .replaceAll(r'\', '/');
    if (entity is Link) {
      violations.add('$path: symlink');
    } else if (entity is File && path.endsWith('.dart')) {
      if (_allowedFiles.contains(path)) {
        graph[path] = _checkImports(path, entity, violations);
      } else {
        violations.add('$path: unexpected-file');
      }
    }
  }
  for (final path in _allowedFiles.difference(graph.keys.toSet())) {
    violations.add('$path: missing-file');
  }
  for (final path in graph.keys) {
    if (_reaches(graph, path, path)) {
      violations.add('$path: import-cycle');
    }
  }
  return violations..sort();
}

/// Reports forbidden directives and returns the imported app files.
List<String> _checkImports(String path, File file, List<String> violations) {
  final layer = _layers.singleWhere((layer) => layer.files.hasMatch(path));
  final feature = RegExp('^lib/features/([a-z_]+)/').firstMatch(path)?.group(1);
  final imports = <String>[];
  for (final match in _directive.allMatches(file.readAsStringSync())) {
    final uri = _importUri.firstMatch(match.group(2)!)?.group(1);
    if (match.group(1) != 'import' || uri == null) {
      violations.add('$path: forbidden-directive ${match.group(1)}');
    } else if (uri.startsWith(_package)) {
      final target = uri.substring(_package.length);
      if (layer.internal.any((rule) => _allows(rule, target, feature))) {
        imports.add('lib/$target');
      } else {
        violations.add('$path: forbidden-import $uri');
      }
    } else if (!_dartLibraries.contains(uri) &&
        !layer.external.any(uri.startsWith)) {
      violations.add('$path: forbidden-import $uri');
    }
  }
  return imports;
}

bool _allows(String rule, String target, String? feature) {
  final pattern = RegExp.escape(rule)
      .replaceAll('<feature>', feature ?? '<none>')
      .replaceAll('<any>', '[a-z_]+');
  return RegExp('^$pattern').hasMatch(target);
}

bool _reaches(Map<String, List<String>> graph, String from, String target) {
  final seen = <String>{};
  final open = [...?graph[from]];
  while (open.isNotEmpty) {
    final path = open.removeLast();
    if (path == target) {
      return true;
    }
    if (seen.add(path)) {
      open.addAll(graph[path] ?? const []);
    }
  }
  return false;
}
