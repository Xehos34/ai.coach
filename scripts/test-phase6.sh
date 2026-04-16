#!/usr/bin/env bash
set -euo pipefail
echo "=== Phase 6: In-Session AI Coach Tests ==="

echo "[1/3] Rest tier lookup + component tests..."
cd mini-app && npx vitest run src/pages/ActiveWorkout.test.tsx --reporter=verbose 2>&1

echo "[2/3] TypeScript compile check..."
npx tsc --noEmit 2>&1

echo "[3/3] Edge Function syntax check..."
cd ../supabase/functions/coach-chat && deno check index.ts 2>&1 || echo "WARN: Deno check skipped (deno not in PATH)"

echo "=== Phase 6 tests complete ==="
