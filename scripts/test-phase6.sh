#!/usr/bin/env bash
# Phase 6: In-Session AI Coach — Test Gate
# Exits 0 only if ALL checks pass. Prints a concise pass/fail matrix at the end.
set -euo pipefail

PASS=0
FAIL=0
declare -a RESULTS=()

run_check() {
  local name="$1"
  shift
  echo ""
  echo "=== $name ==="
  if "$@"; then
    RESULTS+=("  $name: PASS")
    ((PASS++))
  else
    RESULTS+=("  $name: FAIL")
    ((FAIL++))
  fi
}

echo "=== Phase 6: In-Session AI Coach Tests ==="
echo ""

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MINI_APP_DIR="$SCRIPT_DIR/../mini-app"
FUNCTIONS_DIR="$SCRIPT_DIR/../supabase/functions"

# ── 1. TypeScript compile ────────────────────────────────────────────────────
run_check "[tsc] TypeScript noEmit" \
  bash -c "cd '$MINI_APP_DIR' && npx tsc --noEmit"

# ── 2. Vitest unit tests ─────────────────────────────────────────────────────
run_check "[vitest] mini-app unit tests" \
  bash -c "cd '$MINI_APP_DIR' && npx vitest run --reporter=verbose"

# ── 3. Deno Edge Function check ──────────────────────────────────────────────
DENO_EXE="${DENO_INSTALL:-$HOME/.deno}/bin/deno"
if command -v deno &>/dev/null; then
  DENO_EXE="deno"
elif [ ! -f "$DENO_EXE" ] && [ -f "$HOME/.deno/bin/deno.exe" ]; then
  DENO_EXE="$HOME/.deno/bin/deno.exe"
fi

if command -v "$DENO_EXE" &>/dev/null 2>&1 || [ -f "$DENO_EXE" ]; then
  run_check "[deno] coach-chat edge function" \
    bash -c "cd '$FUNCTIONS_DIR/coach-chat' && '$DENO_EXE' check index.ts"
else
  RESULTS+=("  [deno] coach-chat edge function: SKIP (deno not found)")
  echo "WARN: Deno not found — skipping edge function check"
fi

# ── 4. Playwright E2E: phase6-probe ─────────────────────────────────────────
run_check "[pw] phase6-probe.spec.ts" \
  bash -c "cd '$MINI_APP_DIR' && npx playwright test e2e/phase6-probe.spec.ts --reporter=list 2>&1"

# ── 5. Playwright E2E: phase6-coach-probe (T11, T13, T14, T16, T17, T18, T19, T20) ─
run_check "[pw] T11 Coach tab + chips" \
  bash -c "cd '$MINI_APP_DIR' && npx playwright test e2e/phase6-coach-probe.spec.ts -g 'T11' 2>&1"

run_check "[pw] T13 chip → user message in body.messages" \
  bash -c "cd '$MINI_APP_DIR' && npx playwright test e2e/phase6-coach-probe.spec.ts -g 'T13' 2>&1"

run_check "[pw] T14 chat persists across tab switch" \
  bash -c "cd '$MINI_APP_DIR' && npx playwright test e2e/phase6-coach-probe.spec.ts -g 'T14' 2>&1"

run_check "[pw] T16 progress bar increments after check" \
  bash -c "cd '$MINI_APP_DIR' && npx playwright test e2e/phase6-coach-probe.spec.ts -g 'T16' 2>&1"

run_check "[pw] T17 Finish button flow → /history" \
  bash -c "cd '$MINI_APP_DIR' && npx playwright test e2e/phase6-coach-probe.spec.ts -g 'T17' 2>&1"

run_check "[pw] T18 uncheck set" \
  bash -c "cd '$MINI_APP_DIR' && npx playwright test e2e/phase6-coach-probe.spec.ts -g 'T18' 2>&1"

run_check "[pw] T19 RPE persists post-remount" \
  bash -c "cd '$MINI_APP_DIR' && npx playwright test e2e/phase6-coach-probe.spec.ts -g 'T19' 2>&1"

run_check "[pw] T20 inline rest countdown" \
  bash -c "cd '$MINI_APP_DIR' && npx playwright test e2e/phase6-coach-probe.spec.ts -g 'T20' 2>&1"

# ── Summary matrix ───────────────────────────────────────────────────────────
echo ""
echo "====================================="
echo "Phase 6 Test Results"
echo "====================================="
for r in "${RESULTS[@]}"; do
  echo "$r"
done
echo "-------------------------------------"
echo "  PASS: $PASS  FAIL: $FAIL"
echo "====================================="
echo ""

if [ "$FAIL" -gt 0 ]; then
  echo "FAIL: $FAIL check(s) failed — see output above"
  exit 1
fi

echo "ALL CHECKS PASSED"
exit 0
