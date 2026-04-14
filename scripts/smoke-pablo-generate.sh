#!/usr/bin/env bash
# End-to-end smoke test for the Phase 4 generate-program Edge Function.
#
# Flow:
#   1. Look up Pablo's profile_id via $DATABASE_URL.
#   2. Soft-delete any currently active program (ended_at = now()).
#   3. POST to $SUPABASE_URL/functions/v1/generate-program.
#   4. Assert status=="ship" and report.block_violations length 0.
#   5. SELECT programs / workout_sessions / workout_exercises and assert
#      row counts match the generated program.
#   6. Print cost + latency.
#
# Exits non-zero on any failure.
#
# Required env: DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
# and one of PABLO_PROFILE_ID or PABLO_TELEGRAM_ID.
set -euo pipefail

die() { echo "SMOKE FAIL: $*" >&2; exit 1; }

command -v psql >/dev/null 2>&1 || die "psql not installed"
command -v curl >/dev/null 2>&1 || die "curl not installed"
command -v jq   >/dev/null 2>&1 || die "jq not installed"

[ -n "${DATABASE_URL:-}" ]               || die "DATABASE_URL not set"
[ -n "${SUPABASE_URL:-}" ]               || die "SUPABASE_URL not set"
[ -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ]  || die "SUPABASE_SERVICE_ROLE_KEY not set"

echo "=== Phase 4 smoke test — Pablo's profile ==="

# ── 1. Resolve Pablo's profile + user id ────────────────────────────────────
if [ -n "${PABLO_PROFILE_ID:-}" ]; then
  PROFILE_ID="$PABLO_PROFILE_ID"
  USER_ID=$(psql "$DATABASE_URL" -At -c "SELECT user_id FROM user_profiles WHERE id = '$PROFILE_ID';")
elif [ -n "${PABLO_TELEGRAM_ID:-}" ]; then
  USER_ID=$(psql "$DATABASE_URL" -At -c "SELECT id FROM users WHERE telegram_id = $PABLO_TELEGRAM_ID;")
  [ -n "$USER_ID" ] || die "No users row for telegram_id=$PABLO_TELEGRAM_ID"
  PROFILE_ID=$(psql "$DATABASE_URL" -At -c "SELECT id FROM user_profiles WHERE user_id = '$USER_ID' ORDER BY created_at DESC LIMIT 1;")
else
  die "Set PABLO_PROFILE_ID or PABLO_TELEGRAM_ID"
fi

[ -n "$PROFILE_ID" ] || die "Could not resolve PROFILE_ID"
[ -n "$USER_ID" ]    || die "Could not resolve USER_ID"
echo "  profile_id = $PROFILE_ID"
echo "  user_id    = $USER_ID"

# ── 2. Soft-delete any active program so generation has a clean target ──────
DEACT_COUNT=$(psql "$DATABASE_URL" -At -c "UPDATE workout_programs SET ended_at = now() WHERE user_id = '$USER_ID' AND ended_at IS NULL RETURNING 1;" | wc -l | tr -d ' ')
echo "  soft-deleted $DEACT_COUNT active program(s)"

# ── 3. Call the Edge Function ───────────────────────────────────────────────
echo "  calling POST $SUPABASE_URL/functions/v1/generate-program ..."
START_MS=$(date +%s%3N 2>/dev/null || python -c "import time; print(int(time.time()*1000))")
RESP_FILE=$(mktemp)
HTTP_CODE=$(curl -sS -o "$RESP_FILE" -w "%{http_code}" \
  -X POST "$SUPABASE_URL/functions/v1/generate-program" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  --max-time 60 \
  -d "{\"profile_id\":\"$PROFILE_ID\"}")
END_MS=$(date +%s%3N 2>/dev/null || python -c "import time; print(int(time.time()*1000))")
LATENCY=$((END_MS - START_MS))

if [ "$HTTP_CODE" != "200" ]; then
  echo "  HTTP $HTTP_CODE — body:"
  cat "$RESP_FILE" | sed 's/^/    /'
  die "Edge Function returned non-200"
fi

SHIP=$(jq -r '.ship // .status // ""' "$RESP_FILE")
PROG_ID=$(jq -r '.program_id // ""' "$RESP_FILE")
VIOL_COUNT=$(jq -r '(.report.block_violations // []) | length' "$RESP_FILE")
COST=$(jq -r '.report.total_cost_usd // .report.cost_usd // "n/a"' "$RESP_FILE")

echo "  ship=$SHIP program_id=$PROG_ID block_violations=$VIOL_COUNT latency_ms=$LATENCY cost_usd=$COST"

# ── 4. Assertions on response ───────────────────────────────────────────────
[ "$SHIP" = "ship" ] || { cat "$RESP_FILE" | jq '.' | sed 's/^/    /'; die "expected ship=='ship' got '$SHIP'"; }
[ "$VIOL_COUNT" = "0" ] || { jq '.report.block_violations' "$RESP_FILE" | sed 's/^/    /'; die "expected 0 block_violations got $VIOL_COUNT"; }
[ -n "$PROG_ID" ] || die "expected program_id in response"

# ── 5. DB assertions ────────────────────────────────────────────────────────
PROG_ROW=$(psql "$DATABASE_URL" -At -F '|' -c "SELECT id, user_id, weeks_duration, frequency, ended_at FROM workout_programs WHERE id = '$PROG_ID';")
[ -n "$PROG_ROW" ] || die "No workout_programs row for id=$PROG_ID"

PROG_USER=$(echo "$PROG_ROW" | cut -d'|' -f2)
WEEKS=$(echo "$PROG_ROW"     | cut -d'|' -f3)
FREQ=$(echo "$PROG_ROW"      | cut -d'|' -f4)
ENDED=$(echo "$PROG_ROW"     | cut -d'|' -f5)

[ "$PROG_USER" = "$USER_ID" ] || die "program.user_id mismatch ($PROG_USER vs $USER_ID)"
[ -z "$ENDED" ] || die "fresh program already has ended_at set"
echo "  programs row: weeks=$WEEKS frequency=$FREQ"

EXPECTED_SESSIONS=$((WEEKS * FREQ))
SESSION_COUNT=$(psql "$DATABASE_URL" -At -c "SELECT count(*) FROM workout_sessions WHERE program_id = '$PROG_ID';")
[ "$SESSION_COUNT" = "$EXPECTED_SESSIONS" ] || die "workout_sessions count $SESSION_COUNT != expected $EXPECTED_SESSIONS (weeks*freq)"
echo "  workout_sessions: $SESSION_COUNT"

EX_COUNT=$(psql "$DATABASE_URL" -At -c "SELECT count(*) FROM workout_exercises we JOIN workout_sessions ws ON ws.id = we.session_id WHERE ws.program_id = '$PROG_ID';")
[ "$EX_COUNT" -gt 0 ] || die "workout_exercises count is 0 — persistence broken"
echo "  workout_exercises: $EX_COUNT"

echo ""
echo "=== SMOKE PASSED ==="
echo "  program_id    = $PROG_ID"
echo "  sessions      = $SESSION_COUNT"
echo "  exercises     = $EX_COUNT"
echo "  latency_ms    = $LATENCY"
echo "  cost_usd      = $COST"
echo "  violations    = 0"

rm -f "$RESP_FILE"
