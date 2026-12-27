#!/usr/bin/env bash
# Shared local and CI quality gate for Cloud Functions (PDD-AUTH-001).
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

fail() {
  echo "check_backend: $1" >&2
  exit 1
}

step() {
  echo "==> $*"
  "$@"
}

[[ "$(node --version)" == "v$(cat .nvmrc)" ]] ||
  fail "Node $(cat .nvmrc) is required, found $(node --version)"
[[ "$(npm --version)" == '10.9.9' ]] || fail 'npm 10.9.9 is required'

step npm --prefix functions ci --no-audit --no-fund
step npm --prefix functions run typecheck
step npm --prefix functions run lint
step npm --prefix functions run test:unit
step npm --prefix functions run build
git diff --exit-code -- functions/package-lock.json
echo 'BACKEND CHECK OK'
