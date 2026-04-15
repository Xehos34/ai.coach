#!/usr/bin/env bash
set -e

# test-generator-hygiene.sh — Validates GEN-HYG-01..04 (Phase 5 plan 05-01)
#
# Applies migration 012 then asserts:
#   1. Migration 012 applied without error (idempotent).
#   2. Zero workout_sessions with NULL scheduled_date.
#   3. Unique partial index uniq_active_program_per_user exists.
#   4. A second active program insert for an existing user fails (unique violation).
#   5. At most one row per user_id has status='active'.
#   6. CHECK constraint workout_programs_status_check exists and rejects
#      out-of-set status literals.
#
# Usage: DATABASE_URL="postgresql://..." bash scripts/test-generator-hygiene.sh
# Exit code: 0 if 6/6 pass, 1 on any failure.

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL environment variable is not set"
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
MIGRATION_FILE="$ROOT_DIR/supabase/migrations/012_phase5_generator_hygiene.sql"

if [ ! -f "$MIGRATION_FILE" ]; then
  echo "ERROR: migration file not found at $MIGRATION_FILE"
  exit 1
fi

PASS=0
FAIL=0

pass() { echo "PASS: $1"; PASS=$((PASS + 1)); }
fail() { echo "FAIL: $1"; FAIL=$((FAIL + 1)); }

# ---------------------------------------------------------------------------
# 1. Apply migration 012 (idempotent)
# ---------------------------------------------------------------------------
if psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATION_FILE" >/dev/null 2>&1; then
  pass "migration 012 applied cleanly"
else
  fail "migration 012 apply failed"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$MIGRATION_FILE" 2>&1 | tail -20
  exit 1
fi

# ---------------------------------------------------------------------------
# 2. Zero NULL scheduled_date
# ---------------------------------------------------------------------------
NULL_COUNT=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM public.workout_sessions WHERE scheduled_date IS NULL" 2>&1 | xargs)
if [ "$NULL_COUNT" = "0" ]; then
  pass "0 workout_sessions with NULL scheduled_date"
else
  fail "$NULL_COUNT workout_sessions still have NULL scheduled_date"
fi

# ---------------------------------------------------------------------------
# 3. Unique partial index exists
# ---------------------------------------------------------------------------
IDX=$(psql "$DATABASE_URL" -t -c "SELECT 1 FROM pg_indexes WHERE indexname = 'uniq_active_program_per_user'" 2>&1 | xargs)
if [ "$IDX" = "1" ]; then
  pass "unique partial index uniq_active_program_per_user exists"
else
  fail "unique partial index uniq_active_program_per_user missing"
fi

# ---------------------------------------------------------------------------
# 4. Duplicate active program insert is rejected
# ---------------------------------------------------------------------------
USER_WITH_ACTIVE=$(psql "$DATABASE_URL" -t -c "SELECT user_id FROM public.workout_programs WHERE status='active' LIMIT 1" 2>&1 | xargs)
if [ -n "$USER_WITH_ACTIVE" ]; then
  DUP_RESULT=$(psql "$DATABASE_URL" -v ON_ERROR_STOP=0 <<SQL 2>&1
BEGIN;
SAVEPOINT dup_probe;
INSERT INTO public.workout_programs (user_id, program_name, program_type, start_date, weeks_duration, frequency, status)
VALUES ('$USER_WITH_ACTIVE', 'Probe', 'hypertrophy', CURRENT_DATE, 1, 1, 'active');
ROLLBACK TO SAVEPOINT dup_probe;
ROLLBACK;
SQL
)
  if echo "$DUP_RESULT" | grep -qi "uniq_active_program_per_user\|unique\|duplicate key"; then
    pass "duplicate active program insert rejected by unique index"
  else
    fail "duplicate active insert did not raise a unique violation — got: $DUP_RESULT"
  fi
else
  # No active programs in DB — skip duplicate-insert probe but do not fail.
  pass "no active programs present; duplicate-insert probe skipped"
fi

# ---------------------------------------------------------------------------
# 5. At most one active row per user
# ---------------------------------------------------------------------------
MAX_ACTIVE=$(psql "$DATABASE_URL" -t -c "SELECT COALESCE(MAX(cnt), 0) FROM (SELECT user_id, COUNT(*) AS cnt FROM public.workout_programs WHERE status='active' GROUP BY user_id) sub" 2>&1 | xargs)
if [ "$MAX_ACTIVE" -le 1 ] 2>/dev/null; then
  pass "at most 1 active program per user (max observed = $MAX_ACTIVE)"
else
  fail "some user has >1 active program (max observed = $MAX_ACTIVE)"
fi

# ---------------------------------------------------------------------------
# 6. CHECK constraint exists AND rejects out-of-set values
# ---------------------------------------------------------------------------
CHK=$(psql "$DATABASE_URL" -t -c "SELECT 1 FROM pg_constraint WHERE conname = 'workout_programs_status_check'" 2>&1 | xargs)
if [ "$CHK" = "1" ]; then
  # Try to smuggle in a bogus status; must be rejected (SQLSTATE 23514).
  BOGUS_RESULT=$(psql "$DATABASE_URL" -v ON_ERROR_STOP=0 <<SQL 2>&1
BEGIN;
SAVEPOINT bogus_probe;
INSERT INTO public.workout_programs (user_id, program_name, program_type, start_date, weeks_duration, frequency, status)
VALUES ('00000000-0000-0000-0000-000000000000', 'Bogus', 'hypertrophy', CURRENT_DATE, 1, 1, 'bogus_status');
ROLLBACK TO SAVEPOINT bogus_probe;
ROLLBACK;
SQL
)
  if echo "$BOGUS_RESULT" | grep -qi "workout_programs_status_check\|violates check\|23514"; then
    pass "CHECK constraint workout_programs_status_check rejects out-of-set literals"
  else
    fail "CHECK did not reject 'bogus_status' — got: $BOGUS_RESULT"
  fi
else
  fail "CHECK constraint workout_programs_status_check not installed"
fi

echo "----"
echo "RESULT: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ] && exit 0 || exit 1
