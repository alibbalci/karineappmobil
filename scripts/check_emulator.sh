#!/usr/bin/env bash
# Rules and callable tests on the local Firebase emulators (PDD-AUTH-001).
# With a device ID it runs the app's four end-to-end suites on that device.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

readonly PROJECT='demo-karine-test'
readonly FIREBASE='./functions/node_modules/.bin/firebase'

fail() {
  echo "check_emulator: $1" >&2
  exit 1
}

(($# <= 1)) || fail 'usage: check_emulator.sh [device ID]'
readonly DEVICE="${1:-}"
[[ "$DEVICE" =~ ^[A-Za-z0-9._:-]*$ ]] || fail 'invalid device ID'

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

if [[ -z "$DEVICE" ]]; then
  with_emulators 'npm --prefix functions run test:rules && npm --prefix functions run test:integration'
else
  readonly DEFINES="--dart-define=APP_ENV=local --dart-define=FIREBASE_PROJECT_ID=$PROJECT"
  with_emulators "npm --prefix functions run seed:local && flutter test integration_test/auth_flow_test.dart -d $DEVICE $DEFINES"
  with_emulators "npm --prefix functions run seed:local && npm --prefix functions run seed:home:local && flutter test integration_test/home_overview_test.dart -d $DEVICE $DEFINES"
  with_emulators "npm --prefix functions run seed:local && npm --prefix functions run seed:home:local && flutter test integration_test/practice_flow_test.dart -d $DEVICE $DEFINES"
  with_emulators "npm --prefix functions run seed:local && npm --prefix functions run seed:home:local && flutter test integration_test/duel_flow_test.dart -d $DEVICE $DEFINES"
fi
echo 'EMULATOR CHECK OK'
