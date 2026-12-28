#!/usr/bin/env bash
# Rules and callable tests on the local Firebase emulators (PDD-AUTH-001).
# With a device ID it also runs the app's end-to-end flow on that device.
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

if [[ -z "$DEVICE" ]]; then
  suite='npm --prefix functions run test:rules && npm --prefix functions run test:integration'
else
  suite="npm --prefix functions run seed:local && flutter test integration_test/auth_flow_test.dart -d $DEVICE --dart-define=APP_ENV=local --dart-define=FIREBASE_PROJECT_ID=$PROJECT"
fi
"$FIREBASE" emulators:exec --project "$PROJECT" \
  --only auth,firestore,functions,storage "$suite"
echo 'EMULATOR CHECK OK'
