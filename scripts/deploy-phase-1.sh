#!/usr/bin/env bash
set -e

echo "=== FitCoach AI Phase 1 Deployment ==="
echo ""

# 1. Check prerequisites
echo "[1/6] Checking prerequisites..."
which supabase || { echo "ERROR: supabase CLI not installed. Run: npm install -g supabase"; exit 1; }
[ -n "$SUPABASE_PROJECT_REF" ] || { echo "ERROR: SUPABASE_PROJECT_REF not set"; exit 1; }
[ -n "$DATABASE_URL" ] || { echo "ERROR: DATABASE_URL not set"; exit 1; }
[ -n "$TELEGRAM_BOT_TOKEN" ] || { echo "ERROR: TELEGRAM_BOT_TOKEN not set"; exit 1; }
[ -n "$TELEGRAM_USER_SECRET" ] || { echo "ERROR: TELEGRAM_USER_SECRET not set (used by validate-telegram for deterministic password)"; exit 1; }
[ -n "$OPENROUTER_API_KEY" ] || { echo "ERROR: OPENROUTER_API_KEY not set"; exit 1; }
echo "  Prerequisites OK"

# 2. Generate seed SQL from JSON (if not already generated)
echo "[2/6] Generating seed SQL from JSON files..."
node scripts/generate-seed-sql.js
node scripts/generate-kb-sql.js
echo "  Seed SQL generated"

# 3. Link Supabase project
echo "[3/6] Linking Supabase project..."
supabase link --project-ref "$SUPABASE_PROJECT_REF"
echo "  Supabase project linked"

# 4. Apply migrations
echo "[4/6] Applying migrations (001-005)..."
supabase db push
echo "  Migrations applied"

# 5. Set Edge Function secrets and deploy
echo "[5/6] Deploying Edge Functions..."
supabase secrets set TELEGRAM_BOT_TOKEN="$TELEGRAM_BOT_TOKEN" TELEGRAM_USER_SECRET="$TELEGRAM_USER_SECRET" OPENROUTER_API_KEY="$OPENROUTER_API_KEY"
supabase functions deploy validate-telegram --no-verify-jwt
echo "  Edge Functions deployed"

# 6. Run pre-embedding verification (schema + RLS only, skip embedding-dependent tests)
echo "[6/6] Running schema verification (pre-embedding)..."
bash scripts/test-rls.sh
echo "  Schema and RLS verified"
echo ""
echo "=== DEPLOYMENT COMPLETE (schema + Edge Functions) ==="
echo ""
echo "Next steps (manual):"
echo "  1. Import n8n/workflows/batch-embeddings.json to https://n8n.erasmus.casa"
echo "     - Workflows > Import from file"
echo "     - Add 'Supabase Account' credential (project URL + service_role key)"
echo "     - Add 'OpenRouter API Key' credential (Header Auth: Authorization = Bearer <key>)"
echo "  2. Trigger the workflow manually"
echo "     - Runtime: ~5-10 minutes for ~2,500 exercises + 53 KB articles"
echo "     - Estimated cost: ~\$0.05 total"
echo "  3. After workflow completes, run FULL verification:"
echo "     bash scripts/verify-phase-1.sh"
echo "     Expected: === ALL CHECKS PASSED ==="
echo ""
echo "  4. Test validate-telegram Edge Function:"
echo "     curl -X POST https://\${SUPABASE_PROJECT_REF}.supabase.co/functions/v1/validate-telegram \\"
echo "       -H 'Content-Type: application/json' \\"
echo "       -d '{\"initDataRaw\":\"hash=FAKEHASH&auth_date=123&user={\\\"id\\\":1}\"}'"
echo "     Expected: HTTP 401, body: {\"error\": \"Invalid initData\"}"
