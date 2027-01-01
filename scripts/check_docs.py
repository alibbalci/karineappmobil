"""Checks a pull request diff and prints its scope (PDD-SETUP-001, 7.3).

stdout carries only `scope=` with docs, flutter, backend or full; everything
else goes to stderr. Exit codes: 0 pass, 1 check failure, 2 invalid arguments.
"""

import argparse
import posixpath
import re
import subprocess
import sys
from urllib.parse import unquote

DOCS_FILES = {
    "README.md",
    "AGENTS.md",
    "CLAUDE.md",
    ".github/pull_request_template.md",
}
DOCS_PREFIXES = ("docs/",)
AUTH = "lib/features/auth/"
DUEL = "lib/features/duel/"
HOME = "lib/features/home/"
LEAGUE = "lib/features/league/"
NOTIFICATIONS = "lib/features/notifications/"
PRACTICE = "lib/features/practice/"
PROFILE = "lib/features/profile/"
FLUTTER_FILES = {
    ".metadata",
    "pubspec.yaml",
    "pubspec.lock",
    "analysis_options.yaml",
    "lib/main.dart",
    "lib/app/app.dart",
    "lib/app/bootstrap/firebase_bootstrap.dart",
    "lib/app/di/auth_providers.dart",
    "lib/app/di/duel_providers.dart",
    "lib/app/di/home_providers.dart",
    "lib/app/di/league_providers.dart",
    "lib/app/di/notifications_providers.dart",
    "lib/app/di/practice_providers.dart",
    "lib/app/di/profile_providers.dart",
    "lib/app/routing/app_router.dart",
    # Every screen is real now; the deletion is part of its diff.
    "lib/app/routing/feature_preview_page.dart",
    "lib/app/routing/main_shell.dart",
    "lib/app/routing/running_work_panel.dart",
    "lib/core/config/client_build.dart",
    "lib/core/config/istanbul_time.dart",
    "lib/core/config/league.dart",
    "lib/core/config/person_name.dart",
    "lib/core/config/player_title.dart",
    "lib/core/errors/app_error_code.dart",
    "lib/core/errors/app_failure.dart",
    "lib/core/errors/pending_operation.dart",
    "lib/core/errors/result.dart",
    "lib/core/firebase/callable_envelope.dart",
    "lib/core/firebase/callable_failure.dart",
    "lib/core/firebase/firebase_environment.dart",
    AUTH + "data/datasources/auth_remote_data_source.dart",
    AUTH + "data/datasources/secure_verification_cooldown_store.dart",
    AUTH + "data/mappers/auth_failure_mapper.dart",
    AUTH + "data/mappers/auth_mapper.dart",
    AUTH + "data/models/auth_dto.dart",
    # Moved to lib/core/firebase/; the deletion is part of its diff.
    AUTH + "data/models/callable_envelope.dart",
    AUTH + "data/repositories/auth_repository_impl.dart",
    AUTH + "domain/entities/app_config.dart",
    AUTH + "domain/entities/auth_session.dart",
    AUTH + "domain/entities/registration_input.dart",
    AUTH + "domain/entities/session_access.dart",
    AUTH + "domain/repositories/auth_repository.dart",
    AUTH + "domain/usecases/auth_actions.dart",
    AUTH + "domain/usecases/auth_validation.dart",
    AUTH + "domain/usecases/resolve_access.dart",
    AUTH + "domain/usecases/verification_cooldown.dart",
    AUTH + "presentation/controllers/auth_controller.dart",
    AUTH + "presentation/pages/auth_blocked_page.dart",
    AUTH + "presentation/pages/forgot_password_page.dart",
    AUTH + "presentation/pages/launch_page.dart",
    AUTH + "presentation/pages/login_page.dart",
    AUTH + "presentation/pages/register_page.dart",
    AUTH + "presentation/pages/verify_email_page.dart",
    AUTH + "presentation/widgets/auth_field.dart",
    AUTH + "presentation/widgets/auth_layout.dart",
    DUEL + "data/datasources/duel_remote_data_source.dart",
    DUEL + "data/mappers/duel_mapper.dart",
    DUEL + "data/models/duel_wire.dart",
    DUEL + "data/repositories/duel_repository_impl.dart",
    DUEL + "domain/entities/duel.dart",
    DUEL + "domain/entities/duel_result.dart",
    DUEL + "domain/entities/duel_state.dart",
    DUEL + "domain/entities/ranked_queue.dart",
    DUEL + "domain/repositories/duel_repository.dart",
    DUEL + "domain/usecases/duel_actions.dart",
    DUEL + "presentation/controllers/duel_controller.dart",
    DUEL + "presentation/controllers/duel_invite_controller.dart",
    DUEL + "presentation/controllers/duel_lobby_controller.dart",
    DUEL + "presentation/controllers/duel_play_controller.dart",
    DUEL + "presentation/controllers/duel_result_controller.dart",
    DUEL + "presentation/controllers/ranked_queue_controller.dart",
    DUEL + "presentation/pages/duel_detail_page.dart",
    DUEL + "presentation/pages/duel_history_page.dart",
    DUEL + "presentation/pages/duel_lobby_page.dart",
    DUEL + "presentation/pages/duel_play_page.dart",
    DUEL + "presentation/pages/duel_result_page.dart",
    DUEL + "presentation/pages/duel_review_page.dart",
    DUEL + "presentation/pages/duel_wait_page.dart",
    DUEL + "presentation/pages/ranked_queue_page.dart",
    DUEL + "presentation/widgets/course_field.dart",
    DUEL + "presentation/widgets/duel_arena.dart",
    # Moved to lib/shared/widgets/; the deletion is part of its diff.
    DUEL + "presentation/widgets/duel_feedback.dart",
    DUEL + "presentation/widgets/duel_frame.dart",
    DUEL + "presentation/widgets/duel_modes.dart",
    DUEL + "presentation/widgets/duel_option_card.dart",
    DUEL + "presentation/widgets/duel_question_card.dart",
    DUEL + "presentation/widgets/duel_result_loader.dart",
    # Moved to lib/shared/widgets/; the deletion is part of its diff.
    DUEL + "presentation/widgets/duel_surfaces.dart",
    DUEL + "presentation/widgets/duel_texts.dart",
    DUEL + "presentation/widgets/duel_tiles.dart",
    DUEL + "presentation/widgets/duel_timer.dart",
    DUEL + "presentation/widgets/invite_form.dart",
    DUEL + "presentation/widgets/ranked_form.dart",
    DUEL + "presentation/widgets/verdict_card.dart",
    HOME + "data/datasources/home_remote_data_source.dart",
    # Moved to lib/core/; the deletion is part of its diff.
    HOME + "data/mappers/home_failure_mapper.dart",
    HOME + "data/mappers/home_mapper.dart",
    HOME + "data/models/home_overview_dto.dart",
    HOME + "data/repositories/home_repository_impl.dart",
    HOME + "domain/entities/home_overview.dart",
    HOME + "domain/repositories/home_repository.dart",
    HOME + "domain/usecases/get_home_overview.dart",
    HOME + "presentation/controllers/home_controller.dart",
    HOME + "presentation/pages/home_page.dart",
    HOME + "presentation/widgets/continue_card.dart",
    HOME + "presentation/widgets/course_row.dart",
    HOME + "presentation/widgets/duel_hero.dart",
    HOME + "presentation/widgets/home_skeleton.dart",
    HOME + "presentation/widgets/practice_card.dart",
    # Replaced by home_page.dart; the deletion is part of its diff.
    HOME + "presentation/pages/home_entry_page.dart",
    LEAGUE + "data/datasources/league_remote_data_source.dart",
    LEAGUE + "data/mappers/league_mapper.dart",
    LEAGUE + "data/repositories/league_repository_impl.dart",
    LEAGUE + "domain/entities/league.dart",
    LEAGUE + "domain/repositories/league_repository.dart",
    LEAGUE + "domain/usecases/league_actions.dart",
    LEAGUE + "presentation/controllers/league_controller.dart",
    LEAGUE + "presentation/controllers/league_history_controller.dart",
    LEAGUE + "presentation/pages/league_history_page.dart",
    LEAGUE + "presentation/pages/league_page.dart",
    LEAGUE + "presentation/widgets/league_hero.dart",
    LEAGUE + "presentation/widgets/league_ranking.dart",
    LEAGUE + "presentation/widgets/league_texts.dart",
    LEAGUE + "presentation/widgets/league_tiers.dart",
    NOTIFICATIONS + "data/datasources/notification_remote_data_source.dart",
    NOTIFICATIONS + "data/mappers/notification_mapper.dart",
    NOTIFICATIONS + "data/repositories/notification_repository_impl.dart",
    NOTIFICATIONS + "domain/entities/app_notification.dart",
    NOTIFICATIONS + "domain/repositories/notification_repository.dart",
    NOTIFICATIONS + "domain/usecases/notification_actions.dart",
    NOTIFICATIONS + "presentation/controllers/notification_controller.dart",
    NOTIFICATIONS + "presentation/pages/announcement_page.dart",
    NOTIFICATIONS + "presentation/pages/notifications_page.dart",
    NOTIFICATIONS + "presentation/widgets/notification_row.dart",
    PRACTICE + "data/datasources/practice_remote_data_source.dart",
    # Moved to lib/core/; the deletion is part of its diff.
    PRACTICE + "data/mappers/practice_failure_mapper.dart",
    PRACTICE + "data/mappers/practice_mapper.dart",
    PRACTICE + "data/models/practice_wire.dart",
    PRACTICE + "data/repositories/practice_repository_impl.dart",
    PRACTICE + "domain/entities/practice_catalog.dart",
    PRACTICE + "domain/entities/practice_review.dart",
    PRACTICE + "domain/entities/practice_session.dart",
    PRACTICE + "domain/repositories/practice_repository.dart",
    # Moved to lib/core/; the deletion is part of its diff.
    PRACTICE + "domain/usecases/pending_operation.dart",
    PRACTICE + "domain/usecases/practice_actions.dart",
    PRACTICE + "domain/usecases/practice_reads.dart",
    PRACTICE + "presentation/controllers/practice_history_controller.dart",
    PRACTICE + "presentation/controllers/practice_review_controller.dart",
    PRACTICE + "presentation/controllers/practice_session_controller.dart",
    PRACTICE + "presentation/controllers/practice_setup_controller.dart",
    PRACTICE + "presentation/pages/practice_history_page.dart",
    PRACTICE + "presentation/pages/practice_result_page.dart",
    PRACTICE + "presentation/pages/practice_review_page.dart",
    PRACTICE + "presentation/pages/practice_session_page.dart",
    PRACTICE + "presentation/pages/practice_setup_page.dart",
    PRACTICE + "presentation/widgets/option_card.dart",
    PRACTICE + "presentation/widgets/practice_feedback.dart",
    # Moved to lib/shared/widgets/; the deletion is part of its diff.
    PRACTICE + "presentation/widgets/practice_frame.dart",
    PRACTICE + "presentation/widgets/practice_hero.dart",
    PRACTICE + "presentation/widgets/question_view.dart",
    PRACTICE + "presentation/widgets/result_view.dart",
    PRACTICE + "presentation/widgets/review_loader.dart",
    PRACTICE + "presentation/widgets/setup_form.dart",
    PROFILE + "data/datasources/profile_remote_data_source.dart",
    PROFILE + "data/mappers/profile_mapper.dart",
    PROFILE + "data/repositories/profile_repository_impl.dart",
    PROFILE + "domain/entities/achievements.dart",
    PROFILE + "domain/entities/profile_overview.dart",
    PROFILE + "domain/repositories/profile_repository.dart",
    PROFILE + "domain/usecases/update_profile_name.dart",
    PROFILE + "presentation/controllers/profile_controller.dart",
    PROFILE + "presentation/pages/edit_profile_page.dart",
    PROFILE + "presentation/pages/profile_page.dart",
    PROFILE + "presentation/pages/settings_page.dart",
    PROFILE + "presentation/pages/statistics_page.dart",
    PROFILE + "presentation/widgets/badge_showcase.dart",
    PROFILE + "presentation/widgets/profile_frame.dart",
    PROFILE + "presentation/widgets/profile_parts.dart",
    PROFILE + "presentation/widgets/title_path.dart",
    "lib/shared/theme/karine_colors.dart",
    "lib/shared/theme/karine_theme.dart",
    "lib/shared/widgets/dark_feedback.dart",
    "lib/shared/widgets/dark_frame.dart",
    "lib/shared/widgets/dark_surfaces.dart",
    "lib/shared/widgets/karine_bottom_nav.dart",
    "lib/shared/widgets/karine_brand.dart",
    "lib/shared/widgets/light_feedback.dart",
    "lib/shared/widgets/light_frame.dart",
    "lib/shared/widgets/light_surfaces.dart",
    "lib/shared/widgets/scroll_into_view.dart",
    "assets/art/gavel.png",
    "assets/art/items-sprite.png",
    "assets/brand/mark-full-dark.svg",
    "assets/brand/mark-small-light.svg",
    "assets/brand/mark-small-dark.svg",
    "assets/fonts/Inter.ttf",
    "assets/fonts/Inter-OFL.txt",
    "assets/fonts/PlayfairDisplay.ttf",
    "assets/fonts/PlayfairDisplay-OFL.txt",
    "scripts/check_architecture.dart",
    "scripts/check_flutter.sh",
    "test/app/app_router_test.dart",
    "test/app/firebase_bootstrap_test.dart",
    "test/architecture/check_architecture_test.dart",
    "test/core/firebase/firebase_environment_test.dart",
    "test/features/auth/auth_fakes.dart",
    "test/features/auth/auth_flow_test.dart",
    # Replaced by auth_flow_test.dart; the deletion is part of its diff.
    "test/features/auth/auth_preview_test.dart",
    "test/features/auth/data/auth_data_test.dart",
    "test/features/auth/domain/auth_validation_test.dart",
    "test/features/auth/domain/resolve_access_test.dart",
    "test/features/auth/domain/verification_cooldown_test.dart",
    "test/features/duel/data/duel_dto_test.dart",
    "test/features/duel/duel_controllers_test.dart",
    "test/features/duel/duel_fakes.dart",
    "test/features/duel/duel_history_test.dart",
    "test/features/duel/duel_pages_test.dart",
    "test/features/home/data/home_dto_test.dart",
    "test/features/home/home_controller_test.dart",
    "test/features/home/home_fakes.dart",
    "test/features/home/home_page_test.dart",
    "test/features/league/data/league_dto_test.dart",
    "test/features/league/league_controllers_test.dart",
    "test/features/league/league_fakes.dart",
    "test/features/league/league_pages_test.dart",
    "test/features/notifications/data/notification_dto_test.dart",
    "test/features/notifications/notification_controller_test.dart",
    "test/features/notifications/notification_fakes.dart",
    "test/features/notifications/notification_pages_test.dart",
    "test/features/practice/data/practice_dto_test.dart",
    "test/features/practice/practice_controllers_test.dart",
    "test/features/practice/practice_fakes.dart",
    "test/features/practice/practice_history_test.dart",
    "test/features/practice/practice_pages_test.dart",
    "test/features/profile/data/profile_dto_test.dart",
    "test/features/profile/profile_controller_test.dart",
    "test/features/profile/profile_fakes.dart",
    "test/features/profile/profile_pages_test.dart",
}
FLUTTER_PREFIXES = ("android/", "ios/")
BACKEND_FILES = {
    ".firebaserc",
    ".nvmrc",
    "firebase.json",
    "firestore.indexes.json",
    "firestore.rules",
    "storage.rules",
    "functions/.prettierignore",
    "functions/.prettierrc.json",
    "functions/eslint.config.mjs",
    "functions/package-lock.json",
    "functions/package.json",
    "functions/scripts/backfill_achievements_local.ts",
    "functions/scripts/duel_worker_local.ts",
    "functions/scripts/hidden_input.ts",
    "functions/scripts/league_worker_local.ts",
    "functions/scripts/provision_dev_admin.ts",
    "functions/scripts/seed_dev.ts",
    "functions/scripts/seed_dev_plan.ts",
    "functions/scripts/seed_documents.ts",
    "functions/scripts/seed_home_local.ts",
    "functions/scripts/seed_local.ts",
    "functions/src/index.ts",
    "functions/tsconfig.json",
    "functions/tsconfig.test.json",
    "functions/vitest.config.ts",
    "scripts/check_backend.sh",
    "scripts/check_emulator.sh",
}
BACKEND_SOURCE = re.compile(
    r"functions/(?:src/core/(?:auth|contract|errors|keys)"
    r"|src/features/(?:achievements|auth|duel|home|league|notifications|practice|profile)/(?:application|data|domain|presentation)"
    r"|test/(?:fixtures|integration|rules|unit))/[a-z_.-]+\.ts"
)
# These change what both sides or the checks themselves accept.
FULL_FILES = {
    ".github/workflows/ci.yml",
    ".gitignore",
    "integration_test/auth_flow_test.dart",
    "integration_test/duel_flow_test.dart",
    "integration_test/home_overview_test.dart",
    "integration_test/local_key.dart",
    "integration_test/notifications_flow_test.dart",
    "integration_test/practice_flow_test.dart",
    "integration_test/profile_flow_test.dart",
    "integration_test/ranked_flow_test.dart",
    "scripts/check_docs.py",
    "scripts/check_toolchain.dart",
    "scripts/test_check_docs.py",
    "toolchain.json",
}
# Verbatim upstream licenses with trailing spaces; check_toolchain.dart pins
# their bytes, so only these two files skip the whitespace check.
VERBATIM_FILES = (
    "assets/fonts/Inter-OFL.txt",
    "assets/fonts/PlayfairDisplay-OFL.txt",
)

SECRET_PATTERNS = {
    "private-key": re.compile(r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY"),
    "github-token": re.compile(
        r"\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})"
    ),
    "google-api-key": re.compile(r"\bAIza[A-Za-z0-9_-]{35}"),
    "openai-key": re.compile(r"\bsk-[A-Za-z0-9_-]{32,}"),
    "aws-access-key": re.compile(r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"),
}

FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,})(.*)$")
INLINE_CODE = re.compile(r"(`+)(?!`).*?(?<!`)\1(?!`)")
INLINE_LINK = re.compile(r"\]\(\s*(?:<([^<>]*)>|([^\s()]*(?:\([^\s()]*\)[^\s()]*)*))")
REFERENCE_LINK = re.compile(r"^ {0,3}\[[^\]]+\]:\s*(?:<([^<>]*)>|(\S+))")
EXTERNAL = re.compile(r"^(?:[A-Za-z][A-Za-z0-9+.-]*:|//)")


class CheckError(Exception):
    """A failed check; the message never contains matched secret values."""


def full_sha(value):
    if not re.fullmatch(r"[0-9a-f]{40}", value):
        raise argparse.ArgumentTypeError("a full 40 character SHA is required")
    return value


def git(*arguments, cwd=None):
    return subprocess.run(
        ["git", *arguments], cwd=cwd, capture_output=True, check=False
    )


def git_output(*arguments, cwd=None):
    result = git(*arguments, cwd=cwd)
    if result.returncode != 0:
        raise CheckError(f"git {arguments[0]} failed")
    return result.stdout


def split_paths(output):
    return [path.decode("utf-8", "replace") for path in output.split(b"\0") if path]


def classify(paths):
    """Returns the scope, or fails when any path is outside the approved prompts."""
    if not paths:
        raise CheckError("no changed files")
    sides = set()
    unknown = []
    for path in paths:
        if path in DOCS_FILES or path.startswith(DOCS_PREFIXES):
            continue
        if path in FULL_FILES:
            sides |= {"flutter", "backend"}
        elif path in FLUTTER_FILES or path.startswith(FLUTTER_PREFIXES):
            sides.add("flutter")
        elif path in BACKEND_FILES or BACKEND_SOURCE.fullmatch(path):
            sides.add("backend")
        else:
            unknown.append(path)
    if unknown:
        raise CheckError("out of scope: " + ", ".join(sorted(unknown)))
    if len(sides) > 1:
        return "full"
    return sides.pop() if sides else "docs"


def markdown_links(text):
    """Yields link targets outside fenced and inline code."""
    fence = None
    for line in text.splitlines():
        match = FENCE.match(line)
        if fence:
            if match and match[1].startswith(fence) and not match[2].strip():
                fence = None
            continue
        if match and not (match[1][0] == "`" and "`" in match[2]):
            fence = match[1]
            continue
        line = INLINE_CODE.sub("", line)
        for link in INLINE_LINK.finditer(line):
            yield link[1] if link[1] is not None else link[2]
        reference = REFERENCE_LINK.match(line)
        if reference:
            yield reference[1] if reference[1] is not None else reference[2]


def broken_links(source, text, files):
    """Returns relative targets in `source` that do not exist in `files`."""
    directories = {""}
    for path in files:
        while path := posixpath.dirname(path):
            directories.add(path)
    broken = []
    for target in markdown_links(text):
        if EXTERNAL.match(target):
            continue
        relative = unquote(re.split(r"[?#]", target, maxsplit=1)[0])
        if not relative:
            continue
        path = posixpath.normpath(posixpath.join(posixpath.dirname(source), relative))
        path = "" if path == "." else path
        if relative.startswith("/") or path not in files | directories:
            broken.append(target)
    return broken


def secret_violations(lines):
    return sorted(
        {
            name
            for line in lines
            for name, pattern in SECRET_PATTERNS.items()
            if pattern.search(line)
        }
    )


def added_lines(base, head, path, cwd):
    diff = git_output(
        "diff", "--no-ext-diff", "--no-textconv", "--no-color", "--no-renames",
        "-U0", base, head, "--", f":(literal){path}", cwd=cwd,
    ).decode("utf-8", "replace")
    in_hunk = False
    for line in diff.split("\n"):
        if line.startswith("@@"):
            in_hunk = True
        elif in_hunk and line.startswith("+"):
            yield line[1:]


def check(base, head, cwd=None):
    for sha in (base, head):
        kind = git("cat-file", "-t", sha, cwd=cwd)
        if kind.returncode != 0 or kind.stdout.strip() != b"commit":
            raise CheckError(f"not an available commit: {sha}")

    changed = split_paths(
        git_output("diff", "--name-only", "--no-renames", "-z", base, head, cwd=cwd)
    )
    scope = classify(changed)

    whitespace = git(
        "diff", "--check", base, head, "--", ".",
        *(f":(exclude,literal){path}" for path in VERBATIM_FILES), cwd=cwd,
    )
    if whitespace.returncode != 0:
        # The report repeats file content, so only file and line are shown.
        places = re.findall(rb"^(.+:\d+): ", whitespace.stdout, re.MULTILINE)
        raise CheckError(
            "git diff --check failed: "
            + ", ".join(place.decode("utf-8", "replace") for place in places)
        )

    files = set(
        split_paths(git_output("ls-tree", "-r", "-z", "--name-only", head, cwd=cwd))
    )
    violations = []
    # A deleted file can break links in Markdown files that did not change.
    markdown = files if set(changed) - files else files & set(changed)
    for path in sorted(markdown):
        if path.lower().endswith(".md"):
            text = git_output("show", f"{head}:{path}", cwd=cwd).decode("utf-8")
            for target in broken_links(path, text, files):
                violations.append(f"{path}: missing link target {target}")
    for path in changed:
        for name in secret_violations(added_lines(base, head, path, cwd)):
            violations.append(f"{path}: possible secret ({name})")
    if violations:
        raise CheckError("\n".join(violations))
    return scope


def main(arguments=None):
    parser = argparse.ArgumentParser(description="Check a pull request diff.")
    parser.add_argument("--base", required=True, type=full_sha)
    parser.add_argument("--head", required=True, type=full_sha)
    options = parser.parse_args(arguments)
    print(f"python {sys.version.split()[0]}", file=sys.stderr)
    if sys.version_info < (3, 12):
        print("check_docs: Python 3.12 or newer is required", file=sys.stderr)
        return 1
    try:
        scope = check(options.base, options.head)
    except (CheckError, UnicodeDecodeError) as error:
        print(f"check_docs: {error}", file=sys.stderr)
        return 1
    print(f"scope={scope}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
