"""Fixture tests for check_docs.py (TC-SETUP-009)."""

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "check_docs.py"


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
                "lib/features/duel/presentation/pages/duel_play_page.dart": "// x\n",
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
                "functions/src/features/auth/domain/profile-input.ts": "// x\n",
                "functions/src/features/duel/domain/duel-moves.ts": "// x\n",
                "functions/src/features/home/domain/course-progress.ts": "// x\n",
                "functions/src/features/practice/domain/practice-session.ts": "// x\n",
                "functions/scripts/duel_worker_local.ts": "// fixture\n",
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
            ("integration_test/practice_flow_test.dart",),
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
            "functions/lib/index.js",
            "functions/src/core/other/x.ts",
            "functions/src/features/league/domain/x.ts",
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


if __name__ == "__main__":
    unittest.main()
