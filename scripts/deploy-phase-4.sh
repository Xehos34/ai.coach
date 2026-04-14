#!/usr/bin/env bash
# Phase 4 production cutover: deploy generate-program Edge Function + swap
# n8n router to point at the new wrapper workflow + run smoke test.
#
# Idempotent. Safe to re-run — `supabase functions deploy` overwrites, and
# n8n imports are manual (print instructions) unless n8n-import.js is wired.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "=== FitCoach AI — Phase 4 Cutover Deploy ==="
echo ""

# ── 1. Check prerequisites ──────────────────────────────────────────────────
echo "[1/5] Checking prerequisites..."
if ! command -v supabase >/dev/null 2>&1; then
  echo "ERROR: supabase CLI not installed. Install from https://supabase.com/docs/guides/cli"
  exit 1
fi
[ -n "${SUPABASE_PROJECT_REF:-}" ] || { echo "ERROR: SUPABASE_PROJECT_REF not set"; exit 1; }
[ -n "${SUPABASE_URL:-}" ]         || { echo "ERROR: SUPABASE_URL not set"; exit 1; }
[ -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ] || { echo "ERROR: SUPABASE_SERVICE_ROLE_KEY not set"; exit 1; }
[ -n "${DATABASE_URL:-}" ]         || { echo "ERROR: DATABASE_URL not set"; exit 1; }
echo "  Prerequisites OK"
echo ""

# ── 2. Deploy Edge Function ─────────────────────────────────────────────────
echo "[2/5] Deploying generate-program Edge Function..."
# JWT verification stays ON — the wrapper calls with service_role Bearer.
supabase functions deploy generate-program --project-ref "$SUPABASE_PROJECT_REF"
echo "  Edge Function deployed"
echo ""

# ── 3. Backup n8n router (redundant with in-repo backup, but safe) ─────────
echo "[3/5] Ensuring router backup exists..."
if [ ! -f "n8n/workflows/phase2-message-router.json.backup" ]; then
  cp n8n/workflows/phase2-message-router.json n8n/workflows/phase2-message-router.json.backup
  echo "  Backup created at n8n/workflows/phase2-message-router.json.backup"
else
  echo "  Backup already present"
fi
echo ""

# ── 4. Import / update n8n workflows ────────────────────────────────────────
echo "[4/5] n8n workflow import..."
if [ -f "scripts/n8n-import.js" ] && command -v node >/dev/null 2>&1; then
  echo "  Importing phase4-program-generator-edgefn.json (activate)..."
  node scripts/n8n-import.js n8n/workflows/phase4-program-generator-edgefn.json --activate
  echo "  Updating phase2-message-router.json (update-only)..."
  node scripts/n8n-import.js n8n/workflows/phase2-message-router.json --update-only
  echo "  n8n imports complete"
else
  cat <<'EOF'
  SKIP: scripts/n8n-import.js not present — perform the n8n steps manually:

    1. Open https://n8n.erasmus.casa
    2. Workflows -> Import from File -> n8n/workflows/phase4-program-generator-edgefn.json
       - Save, then toggle Active ON
    3. Open the existing "[Phase2-1] Message Router" workflow
       - Find the "Execute Program Generator" node
       - Confirm its workflowId name resolves to "[Phase4] Program Generator (Edge Fn Wrapper)"
         (re-import n8n/workflows/phase2-message-router.json if needed)
       - Save
    4. Verify "[Phase2-3] Program Generator" (now archived) is set Inactive.
       The repo file has been renamed to _archived_phase2-program-generator.json.

  Alternatively, use n8n MCP tools (n8n_create_workflow / n8n_update_workflow / n8n_activate_workflow)
  against the instance at https://n8n.erasmus.casa.
EOF
fi
echo ""

# ── 5. Smoke test ───────────────────────────────────────────────────────────
echo "[5/5] Running smoke test (Pablo's profile)..."
if bash scripts/smoke-pablo-generate.sh; then
  echo ""
  echo "=== PHASE 4 CUTOVER COMPLETE ==="
  echo ""
  echo "Next steps:"
  echo "  1. Confirm in Telegram: send /generate to the bot as Pablo"
  echo "  2. Open the Mini App Dashboard — new program should appear"
  echo "  3. Watch supabase error_logs for the next 24h"
else
  echo ""
  echo "=== SMOKE TEST FAILED ==="
  echo ""
  echo "Rollback instructions:"
  echo "  1. In n8n, open [Phase2-1] Message Router, set Execute Program Generator"
  echo "     workflowId back to '[Phase2-3] Program Generator' (or re-import"
  echo "     n8n/workflows/phase2-message-router.json.backup)"
  echo "  2. Rename n8n/workflows/_archived_phase2-program-generator.json back to"
  echo "     phase2-program-generator.json and re-import / set Active"
  exit 1
fi
