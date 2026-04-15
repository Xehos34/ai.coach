#!/usr/bin/env bash
set -e

# test-phase3-full.sh - Phase 3 full test runner.
#
# Usage: bash scripts/test-phase3-full.sh
# Exit code: 0 = all available full-suite tests passed or pending feature scaffolds skipped.

echo "=== Phase 3 Full Tests ==="

bash scripts/test-phase3-quick.sh && echo "[PASS] Phase 3 quick suite" || {
  echo "[FAIL] Phase 3 quick suite"
  exit 1
}

run_bash_test() {
  local script="$1"
  local label="$2"

  if [ ! -f "$script" ]; then
    echo "SKIP: $script not found - later Task creates it"
    return 0
  fi

  bash "$script" && echo "[PASS] $label" || {
    echo "[FAIL] $label"
    exit 1
  }
}

run_bash_test scripts/test-phase3-rls.sh "Phase 3 RLS harness"
run_bash_test scripts/test-recommended-weight.sh "Recommended weight harness"
run_bash_test scripts/test-rest-timer.sh "Rest timer harness"
run_bash_test scripts/test-finalize-session.sh "Finalize session harness"
run_bash_test scripts/test-pr-detection.sh "PR detection harness"
run_bash_test scripts/test-phase3-nl-log-fallback.sh "NL log fallback harness"
run_bash_test scripts/test-phase3-nl-log-reply.sh "NL log reply harness"
run_bash_test scripts/test-phase3-coach-swap.sh "Coach swap harness"
run_bash_test scripts/test-phase3-e2e.sh "Playwright E2E"

echo "PHASE 3 FULL: all green"
