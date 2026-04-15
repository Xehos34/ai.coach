#!/usr/bin/env bash
set -euo pipefail

echo "=== FitCoach AI Phase 3 Deploy ==="
echo ""

# ── 1. Check prerequisites ──────────────────────────────────────────────────
echo "[1/7] Checking prerequisites..."
which supabase >/dev/null 2>&1 || { echo "ERROR: supabase CLI not installed"; exit 1; }
which npx      >/dev/null 2>&1 || { echo "ERROR: npx not found (install Node.js)"; exit 1; }

[ -n "${DATABASE_URL:-}" ]            || { echo "ERROR: DATABASE_URL not set"; exit 1; }
[ -n "${SUPABASE_PROJECT_REF:-}" ]    || { echo "ERROR: SUPABASE_PROJECT_REF not set"; exit 1; }
[ -n "${TELEGRAM_BOT_TOKEN:-}" ]      || { echo "ERROR: TELEGRAM_BOT_TOKEN not set"; exit 1; }
[ -n "${TELEGRAM_USER_SECRET:-}" ]    || { echo "ERROR: TELEGRAM_USER_SECRET not set"; exit 1; }
[ -n "${VITE_SUPABASE_URL:-}" ]       || { echo "ERROR: VITE_SUPABASE_URL not set"; exit 1; }
[ -n "${VITE_SUPABASE_ANON_KEY:-}" ]  || { echo "ERROR: VITE_SUPABASE_ANON_KEY not set"; exit 1; }
[ -n "${VITE_VALIDATE_TELEGRAM_URL:-}" ] || { echo "ERROR: VITE_VALIDATE_TELEGRAM_URL not set"; exit 1; }
echo "  Prerequisites OK"

# ── 2. Apply Phase 3 migrations (006-011) ───────────────────────────────────
echo "[2/7] Applying Phase 3 migrations..."
for f in supabase/migrations/006_phase3_rest_timers.sql \
         supabase/migrations/007_phase3_current_exercise.sql \
         supabase/migrations/008_phase3_auto_progression_fn.sql \
         supabase/migrations/009_phase3_finalize_session_fn.sql \
         supabase/migrations/010_phase3_pg_cron_dispatcher.sql \
         supabase/migrations/011_phase3_strength_benchmarks_session.sql; do
  if [ -f "$f" ]; then
    echo "  Applying $f..."
    psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"
  else
    echo "  SKIP (not found): $f"
  fi
done
echo "  Migrations applied"

# ── 3. Deploy Edge Functions ────────────────────────────────────────────────
echo "[3/7] Deploying Edge Functions..."
supabase functions deploy validate-telegram --no-verify-jwt
if [ -d "supabase/functions/telegram-notify" ]; then
  supabase functions deploy telegram-notify --no-verify-jwt
fi
echo "  Edge Functions deployed"

# ── 4. Set DB-level config for telegram-notify ──────────────────────────────
echo "[4/7] Setting DB config for telegram-notify..."
psql "$DATABASE_URL" <<SQL
ALTER DATABASE postgres SET app.telegram_notify_url = '${VITE_SUPABASE_URL}/functions/v1/telegram-notify';
ALTER DATABASE postgres SET app.telegram_bot_token = '${TELEGRAM_BOT_TOKEN}';
SQL
echo "  DB config set"

# ── 5. Build Mini App ──────────────────────────────────────────────────────
echo "[5/7] Building Mini App..."
cd mini-app
npm ci --prefer-offline
npm run build

# ── 6. Security check: no service_role key in bundle ───────────────────────
echo "[6/7] Checking bundle for service_role leakage..."
if grep -r "service_role" dist/ 2>/dev/null; then
  echo "FATAL: service_role key found in build output! Aborting deploy."
  exit 1
fi
echo "  No service_role leakage detected"

# ── 7. Deploy to Cloudflare Pages ──────────────────────────────────────────
echo "[7/7] Deploying to Cloudflare Pages..."
if which wrangler >/dev/null 2>&1; then
  npx wrangler pages deploy dist --project-name fitcoach-miniapp --branch main
  echo "  Deployed to Cloudflare Pages"
else
  echo "  SKIP: wrangler not installed. Deploy manually:"
  echo "    cd mini-app && npx wrangler pages deploy dist --project-name fitcoach-miniapp --branch main"
fi
cd ..

echo ""
echo "=== PHASE 3 DEPLOY COMPLETE ==="
echo ""
echo "Manual steps remaining:"
echo "  1. Import n8n workflows (see .planning/phases/03-mini-app-workout-loop/03-07-DEPLOYMENT.md):"
echo "     - phase3-set-log-handler"
echo "     - phase3-coach-swap-handler"
echo "     - Update phase2-message-router sub-workflow IDs"
echo "     - Activate all workflows"
echo ""
echo "  2. Configure BotFather:"
echo "     - /mybots → FitCoach → Bot Settings → Menu Button → set URL to Cloudflare Pages URL"
echo "     - /newapp → attach Mini App short name"
echo ""
echo "  3. Run manual verification:"
echo "     Follow .planning/phases/03-mini-app-workout-loop/03-MANUAL-VERIFICATION.md"
