#!/usr/bin/env bash
set -e

# test-phase3-quick.sh - Phase 3 fast test runner.
#
# Usage: bash scripts/test-phase3-quick.sh
# Exit code: 0 = all available quick tests passed or pending feature scaffolds skipped.

echo "=== Phase 3 Quick Tests ==="

run_npm() {
  if [ -x /mnt/c/Windows/System32/cmd.exe ] && pwd -P | grep -q '^/mnt/c/'; then
    /mnt/c/Windows/System32/cmd.exe /c npm.cmd "$@"
  else
    npm "$@"
  fi
}

bash scripts/test-phase3-pins.sh && echo "[PASS] Phase 3 version pins" || {
  echo "[FAIL] Phase 3 version pins"
  exit 1
}

if [ -f scripts/test-nl-set-parse.js ]; then
  node scripts/test-nl-set-parse.js && echo "[PASS] NL set parser regex tests" || {
    echo "[FAIL] NL set parser regex tests"
    exit 1
  }
else
  echo "SKIP: scripts/test-nl-set-parse.js not found - Task 2 creates it"
fi

if [ -d mini-app ]; then
  (
    cd mini-app
    run_npm run test -- --run
  ) && echo "[PASS] Mini App unit tests" || {
    echo "[FAIL] Mini App unit tests"
    exit 1
  }
else
  echo "SKIP: mini-app/ not found - Wave 1 creates it"
fi

echo "PHASE 3 QUICK: all green"
