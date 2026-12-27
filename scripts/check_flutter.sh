#!/usr/bin/env bash
# Shared local and CI quality gate for the Flutter foundation (PDD-SETUP-001).
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

readonly FLUTTER_VERSION='3.47.5'
readonly FLUTTER_REVISION='6a19cca56475dbfba1478ee68d7bd0c2ef891da1'
readonly DART_SOURCES=(
  lib
  test
  scripts/check_architecture.dart
  scripts/check_toolchain.dart
)

fail() {
  echo "check_flutter: $1" >&2
  exit 1
}

lock_hash() {
  if command -v shasum >/dev/null; then
    shasum -a 256 pubspec.lock | cut -d ' ' -f 1
  else
    sha256sum pubspec.lock | cut -d ' ' -f 1
  fi
}

assert_lock_unchanged() {
  [[ "$(lock_hash)" == "$initial_lock_hash" ]] || fail 'pubspec.lock changed'
  if git ls-files --error-unmatch pubspec.lock >/dev/null 2>&1; then
    git diff --exit-code -- pubspec.lock
  elif [[ "${CI:-}" == 'true' ]]; then
    fail 'pubspec.lock is not tracked'
  else
    echo 'check_flutter: pubspec.lock is not tracked yet, hash compared only' >&2
  fi
}

step() {
  echo "==> $*"
  "$@"
}

version_json="$(flutter --version --machine)"
echo "$version_json"
grep -q "\"frameworkVersion\": \"$FLUTTER_VERSION\"" <<<"$version_json" ||
  fail "Flutter $FLUTTER_VERSION is required"
grep -q "\"frameworkRevision\": \"$FLUTTER_REVISION\"" <<<"$version_json" ||
  fail "Flutter revision $FLUTTER_REVISION is required"

[[ -f pubspec.lock ]] || fail 'pubspec.lock is missing'
initial_lock_hash="$(lock_hash)"
echo "pubspec.lock sha256 $initial_lock_hash"

step flutter pub get --enforce-lockfile
step dart run scripts/check_toolchain.dart
assert_lock_unchanged
step dart format --output=none --set-exit-if-changed "${DART_SOURCES[@]}"
step flutter analyze --fatal-infos --fatal-warnings
step dart run scripts/check_architecture.dart
step flutter test --coverage
assert_lock_unchanged
echo 'FLUTTER CHECK OK'
