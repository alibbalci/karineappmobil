#!/usr/bin/env bash
# Shared local and CI quality gate for the Flutter app (PDD-SETUP-001).
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

readonly FLUTTER_VERSION='3.47.5'
readonly FLUTTER_REVISION='6a19cca56475dbfba1478ee68d7bd0c2ef891da1'
readonly DART_SOURCES=(
  lib
  test
  integration_test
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

# PDD-08 4: at least 80% of the hand-written lines in domain and core.
assert_domain_coverage() {
  awk -F '[:,]' '
    /^SF:/ { counted = $2 ~ /^lib\/(core|features\/[a-z_]+\/domain)\// }
    /^DA:/ && counted { total++; if ($3 > 0) hit++ }
    END {
      if (total == 0) { print "domain coverage: no lines"; exit 1 }
      printf "domain coverage: %d/%d lines, %.1f%%\n", hit, total, 100 * hit / total
      exit hit * 100 < total * 80
    }
  ' coverage/lcov.info || fail 'domain coverage is below 80%'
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
# npm packages under functions/ carry Dart templates that are not ours.
step flutter analyze --fatal-infos --fatal-warnings "${DART_SOURCES[@]}"
step dart run scripts/check_architecture.dart
step flutter test --coverage
assert_domain_coverage
assert_lock_unchanged
echo 'FLUTTER CHECK OK'
