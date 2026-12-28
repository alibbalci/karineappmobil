#!/usr/bin/env bash
# Rules and callable tests on the local Firebase emulators (PDD-AUTH-001).
# With a device ID it runs the app's seven end-to-end suites on that device, or
# only the one named by --suite (PDD-LEAGUE-001, 10).
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

readonly PROJECT='demo-karine-test'
readonly FIREBASE='./functions/node_modules/.bin/firebase'

fail() {
  echo "check_emulator: $1" >&2
  exit 1
}

readonly USAGE='usage: check_emulator.sh [DEVICE_ID [--suite auth|home|practice|duel|ranked|profile|notifications]]'
readonly DEVICE="${1:-}"
suites=(auth home practice duel ranked profile notifications)
if (($# > 0)); then
  [[ "$DEVICE" =~ ^[A-Za-z0-9._:][A-Za-z0-9._:-]*$ ]] || fail "$USAGE"
fi
if (($# > 1)); then
  [[ $# == 3 && "$2" == '--suite' && "$3" =~ ^(auth|home|practice|duel|ranked|profile|notifications)$ ]] ||
    fail "$USAGE"
  suites=("$3")
fi

# Fail closed: nothing here may ever reach a real project.
grep -q "\"default\": \"$PROJECT\"" .firebaserc || fail '.firebaserc changed'
[[ -z "${GOOGLE_APPLICATION_CREDENTIALS:-}" ]] || fail 'real credentials are set'
[[ -x "$FIREBASE" ]] || fail 'run npm --prefix functions ci first'
java_version="$(java -version 2>&1)"
echo "$java_version"
[[ "$java_version" == *'Temurin-25.0.5+8'* ]] ||
  fail 'Temurin 25.0.5+8 is required on PATH'

npm --prefix functions run build

# Each call starts empty emulators, so no suite sees the data of another one.
with_emulators() {
  "$FIREBASE" emulators:exec --project "$PROJECT" \
    --only auth,firestore,functions,storage "$1"
}

run_suite() {
  local file
  local seeds='npm --prefix functions run seed:local && npm --prefix functions run seed:home:local'
  case "$1" in
    # Accounts need no courses.
    auth) file=auth_flow_test.dart seeds='npm --prefix functions run seed:local' ;;
    home) file=home_overview_test.dart ;;
    practice) file=practice_flow_test.dart ;;
    duel) file=duel_flow_test.dart ;;
    ranked) file=ranked_flow_test.dart ;;
    profile) file=profile_flow_test.dart ;;
    notifications) file=notifications_flow_test.dart ;;
  esac
  echo "==> suite $1"
  with_emulators "$seeds && flutter test integration_test/$file -d $DEVICE --dart-define=APP_ENV=local --dart-define=FIREBASE_PROJECT_ID=$PROJECT"
}

if [[ -z "$DEVICE" ]]; then
  with_emulators 'npm --prefix functions run test:rules && npm --prefix functions run test:integration'
else
  for suite in "${suites[@]}"; do
    run_suite "$suite"
  done
fi
echo 'EMULATOR CHECK OK'
