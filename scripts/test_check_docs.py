"""Fixture tests for check_docs.py (TC-SETUP-009) and for the arguments of
check_emulator.sh (PDD-LEAGUE-001, 10)."""

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "check_docs.py"
EMULATOR_SCRIPT = SCRIPT.with_name("check_emulator.sh")
SUITES = {
    "auth": "auth_flow_test.dart",
    "home": "home_overview_test.dart",
    "practice": "practice_flow_test.dart",
    "duel": "duel_flow_test.dart",
    "ranked": "ranked_flow_test.dart",
    "profile": "profile_flow_test.dart",
    "notifications": "notifications_flow_test.dart",
}


class CheckDocsTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.git("init", "--quiet")
        self.base = self.commit(
            {"README.md": "# Fixture\n", "docs/guide.md": "# Guide\n"}
        )

    def git(self, *arguments):
        environment = {
            key: value
            for key, value in os.environ.items()
            if not key.startswith("GIT_")
        }
        environment |= {
            "GIT_CONFIG_GLOBAL": os.devnull,
            "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_AUTHOR_NAME": "fixture",
            "GIT_AUTHOR_EMAIL": "fixture@example.invalid",
            "GIT_COMMITTER_NAME": "fixture",
            "GIT_COMMITTER_EMAIL": "fixture@example.invalid",
        }
        return subprocess.run(
            ["git", *arguments],
            cwd=self.root,
            env=environment,
            capture_output=True,
            check=True,
            text=True,
        ).stdout.strip()

    def commit(self, files, delete=()):
        for path, content in files.items():
            target = self.root / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding="utf-8")
        for path in delete:
            (self.root / path).unlink()
        self.git("add", "--all")
        self.git("commit", "--quiet", "--message", "fixture")
        return self.git("rev-parse", "HEAD")

    def run_check(self, head, base=None):
        return subprocess.run(
            [sys.executable, SCRIPT, "--base", base or self.base, "--head", head],
            cwd=self.root,
            capture_output=True,
            check=False,
            text=True,
        )

    def assert_scope(self, result, scope):
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout, f"scope={scope}\n")

    def assert_failure(self, result, message):
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertEqual(result.stdout, "")
        self.assertIn(message, result.stderr)

    def test_docs_scope(self):
        head = self.commit(
            {
                "docs/guide.md": "[Home](../README.md#fixture) [Docs](.)\n"
                "[Site](https://example.invalid/x) [Here](#guide)\n"
                "`[code](missing.md)`\n\n```md\n[fenced](missing.md)\n```\n"
            }
        )
        self.assert_scope(self.run_check(head), "docs")

    def test_flutter_scope(self):
        head = self.commit(
            {
                "docs/guide.md": "# Guide\n\nUpdated.\n",
                "lib/main.dart": "void main() {}\n",
                "lib/features/home/presentation/pages/home_page.dart": "// x\n",
                "lib/app/di/practice_providers.dart": "// x\n",
                "lib/core/firebase/firebase_environment.dart": "// x\n",
                "test/core/firebase/firebase_environment_test.dart": "// x\n",
                "lib/features/duel/presentation/pages/duel_play_page.dart": "// x\n",
                "lib/features/league/domain/entities/league.dart": "// x\n",
                "lib/features/notifications/presentation/pages/notifications_page.dart": "// x\n",
                "lib/features/profile/presentation/pages/profile_page.dart": "// x\n",
                "android/settings.gradle.kts": "// fixture\n",
            }
        )
        self.assert_scope(self.run_check(head), "flutter")

    def test_backend_scope(self):
        head = self.commit(
            {
                "docs/guide.md": "# Guide\n\nUpdated.\n",
                "firestore.rules": "// fixture\n",
                "functions/src/index.ts": "// fixture\n",
                "functions/src/core/auth/runtime-environment.ts": "// x\n",
                "functions/src/core/contract/callable-options.ts": "// x\n",
                "functions/test/unit/callable_options.test.ts": "// x\n",
                "functions/test/unit/runtime_environment.test.ts": "// x\n",
                "functions/src/features/auth/domain/profile-input.ts": "// x\n",
                "functions/src/features/duel/domain/duel-moves.ts": "// x\n",
                "functions/src/features/home/domain/course-progress.ts": "// x\n",
                "functions/src/features/league/domain/league-closing.ts": "// x\n",
                "functions/src/features/notifications/domain/bulk-read.ts": "// x\n",
                "functions/src/features/practice/domain/practice-session.ts": "// x\n",
                "functions/src/features/profile/domain/answer-totals.ts": "// x\n",
                "functions/src/features/achievements/domain/badge-catalog.ts": "// x\n",
                "functions/scripts/backfill_achievements_local.ts": "// x\n",
                "functions/scripts/duel_worker_local.ts": "// fixture\n",
                "functions/scripts/hidden_input.ts": "// fixture\n",
                "functions/scripts/league_worker_local.ts": "// fixture\n",
                "functions/scripts/provision_dev_admin.ts": "// fixture\n",
                "functions/scripts/seed_dev.ts": "// fixture\n",
                "functions/scripts/seed_dev_plan.ts": "// fixture\n",
                "functions/scripts/seed_documents.ts": "// fixture\n",
                "functions/scripts/seed_home_local.ts": "// fixture\n",
                "functions/test/integration/auth.test.ts": "// fixture\n",
            }
        )
        self.assert_scope(self.run_check(head), "backend")

    def test_full_scope(self):
        for files in (
            ("lib/main.dart", "functions/src/index.ts"),
            (".github/workflows/ci.yml",),
            ("integration_test/auth_flow_test.dart",),
            ("integration_test/duel_flow_test.dart",),
            ("integration_test/home_overview_test.dart",),
            ("integration_test/notifications_flow_test.dart",),
            ("integration_test/practice_flow_test.dart",),
            ("integration_test/profile_flow_test.dart",),
            ("integration_test/ranked_flow_test.dart",),
            ("scripts/check_docs.py", "docs/guide.md"),
        ):
            with self.subTest(files=files):
                base = self.git("rev-parse", "HEAD")
                head = self.commit({path: f"{files}\n" for path in files})
                self.assert_scope(self.run_check(head, base), "full")

    def test_approved_assets_pass(self):
        head = self.commit(
            {
                "assets/brand/mark-full-dark.svg": "<svg/>\n",
                "assets/art/gavel.png": "fixture\n",
                "assets/fonts/Inter.ttf": "fixture\n",
                # The upstream license text contains trailing spaces.
                "assets/fonts/Inter-OFL.txt": "License \n",
            }
        )
        self.assert_scope(self.run_check(head), "flutter")

    def test_trailing_whitespace_fails(self):
        for path in ("docs/guide.md", "assets/brand/mark-full-dark.svg"):
            with self.subTest(path=path):
                base = self.git("rev-parse", "HEAD")
                head = self.commit({path: "fixture \n"})
                self.assert_failure(
                    self.run_check(head, base),
                    f"git diff --check failed: {path}:1",
                )

    def test_unknown_path_fails(self):
        for path in (
            "functions/.env.local",
            "functions/.env.karine-dev",
            "config/karine-dev.local.json",
            "functions/lib/index.js",
            "functions/src/core/other/x.ts",
            "functions/src/features/other/domain/x.ts",
            "lib/features/league/league_page.dart",
            "lib/features/duel/duel_page.dart",
            "functions/src/features/auth/domain/x.js",
            "functions/service.json",
            "database.rules.json",
            "integration_test/app_test.dart",
            "assets/art/other.png",
            "assets/logo.svg",
            "assets/brand/app-icon-dark.svg",
            "assets/fonts/Other.ttf",
            "lib/features/evil.dart",
            "lib/features/home/data/home_repository_impl.dart",
            "lib/features/practice/practice_page.dart",
            "lib/features/auth/data/auth_repository_impl.dart",
            "lib/firebase_options.dart",
            "google-services.json",
        ):
            with self.subTest(path=path):
                base = self.git("rev-parse", "HEAD")
                head = self.commit({path: "fixture\n"})
                self.assert_failure(
                    self.run_check(head, base), f"out of scope: {path}"
                )

    def test_missing_link_fails(self):
        head = self.commit({"docs/guide.md": "[Gone](gone.md)\n"})
        self.assert_failure(
            self.run_check(head), "docs/guide.md: missing link target gone.md"
        )

        head = self.commit({"docs/guide.md": "[Out](../../outside.md)\n"})
        self.assert_failure(self.run_check(head), "../../outside.md")

        base = self.commit({"docs/guide.md": "[Home](../README.md)\n"})
        head = self.commit({}, delete=["README.md"])
        self.assert_failure(
            self.run_check(head, base),
            "docs/guide.md: missing link target ../README.md",
        )

    def test_secret_pattern_fails(self):
        # Synthetic values, joined here so no credential literal is stored.
        secrets = {
            "private-key": "-----BEGIN " + "RSA PRIVATE " + "KEY-----",
            "github-token": "ghp" + "_" + "a1" * 18,
            "google-api-key": "AI" + "za" + "b2" * 17 + "c",
            "openai-key": "sk" + "-" + "d3" * 20,
            "aws-access-key": "AK" + "IA" + "E4" * 8,
        }
        for name, value in secrets.items():
            with self.subTest(name=name):
                head = self.commit({"docs/guide.md": f"value: {value}\n"})
                result = self.run_check(head)
                self.assert_failure(
                    result, f"docs/guide.md: possible secret ({name})"
                )
                self.assertNotIn(value, result.stderr)

    def test_invalid_sha_fails(self):
        self.assert_failure(self.run_check("0" * 40), "not an available commit")
        for value in ("HEAD", self.base[:12], "--help"):
            with self.subTest(value=value):
                result = self.run_check(value)
                self.assertEqual(result.returncode, 2)
                self.assertEqual(result.stdout, "")


class CheckEmulatorTest(unittest.TestCase):
    """Runs the real script on mock programs; no emulator starts."""

    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.log = self.root / "commands.log"
        self.script = self.write("scripts/check_emulator.sh", EMULATOR_SCRIPT.read_text())
        self.write(".firebaserc", '{"projects": {"default": "demo-karine-test"}}\n')
        self.write(
            "functions/node_modules/.bin/firebase",
            f'#!/bin/sh\nprintf "%s\\n" "$*" >> "{self.log}"\n',
        )
        self.write("bin/java", "#!/bin/sh\necho 'Temurin-25.0.5+8' >&2\n")
        self.write("bin/npm", "#!/bin/sh\n")

    def write(self, path, content):
        target = self.root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
        target.chmod(0o755)
        return target

    def run_script(self, *arguments):
        """Returns the result and the commands given to the emulators."""
        self.log.write_text("", encoding="utf-8")
        environment = {
            key: value
            for key, value in os.environ.items()
            if key != "GOOGLE_APPLICATION_CREDENTIALS"
        }
        environment["PATH"] = f"{self.root / 'bin'}{os.pathsep}{environment['PATH']}"
        result = subprocess.run(
            ["bash", self.script, *arguments],
            env=environment,
            capture_output=True,
            check=False,
            text=True,
        )
        return result, self.log.read_text(encoding="utf-8").splitlines()

    def test_without_device_runs_rules_and_integration(self):
        result, commands = self.run_script()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(len(commands), 1)
        self.assertIn("test:rules", commands[0])
        self.assertIn("test:integration", commands[0])
        self.assertNotIn("flutter", commands[0])

    def test_device_runs_every_suite_on_its_own_emulators(self):
        result, commands = self.run_script("emulator-5554")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(len(commands), len(SUITES))
        for command, file in zip(commands, SUITES.values()):
            self.assertIn(f"integration_test/{file} -d emulator-5554 ", command)
            self.assertIn("--project demo-karine-test", command)
            self.assertIn("run seed:local", command)

    def test_suite_runs_alone(self):
        for suite, file in SUITES.items():
            with self.subTest(suite=suite):
                result, commands = self.run_script("DEVICE", "--suite", suite)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(len(commands), 1)
                self.assertIn(f"integration_test/{file} -d DEVICE ", commands[0])
                self.assertEqual("seed:home:local" in commands[0], suite != "auth")

    def test_wrong_arguments_run_nothing(self):
        for arguments in (
            ("",),
            ("DEVICE", "--suite"),
            ("DEVICE", "--suite", ""),
            ("DEVICE", "--suite", "league"),
            ("DEVICE", "--suite", "ranked", "duel"),
            ("DEVICE", "ranked"),
            ("DEVICE", "--only", "ranked"),
            ("--suite", "ranked"),
            ("--suite", "ranked", "DEVICE"),
            ("--suite",),
            ("DEVICE; echo x",),
        ):
            with self.subTest(arguments=arguments):
                result, commands = self.run_script(*arguments)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("check_emulator:", result.stderr)
                self.assertEqual(commands, [])


if __name__ == "__main__":
    unittest.main()
