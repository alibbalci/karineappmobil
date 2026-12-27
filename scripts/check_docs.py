"""Checks a pull request diff and prints its scope (PDD-SETUP-001, 7.3).

stdout carries only `scope=docs` or `scope=flutter`; everything else goes to
stderr. Exit codes: 0 pass, 1 check failure, 2 invalid arguments.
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
FLUTTER_FILES = {
    ".metadata",
    ".gitignore",
    "pubspec.yaml",
    "pubspec.lock",
    "analysis_options.yaml",
    "toolchain.json",
    "lib/main.dart",
    "lib/app/app.dart",
    "lib/app/routing/app_router.dart",
    # Removed by PDD-UI-001; the deletion is part of its diff.
    "lib/app/foundation/foundation_status_page.dart",
    "lib/features/auth/presentation/pages/forgot_password_page.dart",
    "lib/features/auth/presentation/pages/launch_page.dart",
    "lib/features/auth/presentation/pages/login_page.dart",
    "lib/features/auth/presentation/pages/register_page.dart",
    "lib/features/auth/presentation/widgets/auth_field.dart",
    "lib/features/auth/presentation/widgets/auth_layout.dart",
    "lib/shared/theme/karine_colors.dart",
    "lib/shared/theme/karine_theme.dart",
    "lib/shared/widgets/karine_brand.dart",
    "assets/brand/mark-full-dark.svg",
    "assets/brand/mark-small-light.svg",
    "assets/brand/mark-small-dark.svg",
    "assets/fonts/Inter.ttf",
    "assets/fonts/Inter-OFL.txt",
    "assets/fonts/PlayfairDisplay.ttf",
    "assets/fonts/PlayfairDisplay-OFL.txt",
    "scripts/check_architecture.dart",
    "scripts/check_toolchain.dart",
    "scripts/check_docs.py",
    "scripts/test_check_docs.py",
    "scripts/check_flutter.sh",
    "test/app/foundation_status_test.dart",
    "test/app/app_router_test.dart",
    "test/architecture/check_architecture_test.dart",
    "test/features/auth/auth_preview_test.dart",
    ".github/workflows/ci.yml",
}
FLUTTER_PREFIXES = ("android/", "ios/")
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
    """Returns the scope, or fails when any path is outside this foundation."""
    if not paths:
        raise CheckError("no changed files")
    scope = "docs"
    unknown = []
    for path in paths:
        if path in DOCS_FILES or path.startswith(DOCS_PREFIXES):
            continue
        if path in FLUTTER_FILES or path.startswith(FLUTTER_PREFIXES):
            scope = "flutter"
        else:
            unknown.append(path)
    if unknown:
        raise CheckError("out of scope: " + ", ".join(sorted(unknown)))
    return scope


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
