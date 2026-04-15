#!/usr/bin/env bash
set -e

# test-dashboard-rpcs.sh — Validates Phase 5 migration 013 RPCs.
#
# Covers:
#   1. get_dashboard_summary      — DASH-01/02/03
#   2. get_muscle_work_7d         — DASH-06
#   3. get_weekly_streak          — STREAK-01
#   4. reschedule_session         — CAL-03 (happy path)
#   5. reschedule_session         — CAL-03 (completed-session guard)
#   6. reschedule_session         — CAL-03 (idempotence: status preserved)
#
# Usage: DATABASE_URL="postgresql://..." bash scripts/test-dashboard-rpcs.sh
# Exit code: 0 = all checks passed, 1 = one or more checks failed.

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL environment variable is not set"
  exit 1
fi

PSQL() { psql "$DATABASE_URL" -t -A -c "$1"; }

FAIL=0
pass() { echo "PASS: $1"; }
fail() { echo "FAIL: $1"; FAIL=1; }

# ---------------------------------------------------------------------------
# Pick a user with completed sessions (prefers Pablo if present)
# ---------------------------------------------------------------------------
UID_=$(PSQL "
  SELECT user_id::TEXT
  FROM public.workout_sessions
  WHERE status = 'completed'
  GROUP BY user_id
  ORDER BY COUNT(*) DESC
  LIMIT 1
" | xargs)

if [ -z "$UID_" ]; then
  # Fallback: any user_profile
  UID_=$(PSQL "SELECT user_id::TEXT FROM public.user_profiles LIMIT 1" | xargs)
fi

if [ -z "$UID_" ]; then
  fail "no user found for smoke test"
  exit 1
fi

echo "Using user_id=$UID_"

WEEK_START=$(PSQL "SELECT date_trunc('week', CURRENT_DATE)::DATE::TEXT" | xargs)
echo "Using week_start=$WEEK_START"

# ---------------------------------------------------------------------------
# 1. get_dashboard_summary shape
# ---------------------------------------------------------------------------
SUMMARY_KEYS=$(PSQL "
  SELECT string_agg(k, ',' ORDER BY k)
  FROM jsonb_object_keys(
    public.get_dashboard_summary('$UID_'::UUID, '$WEEK_START'::DATE)
  ) AS k
" | xargs)
if [ "$SUMMARY_KEYS" = "heatmap,stat_tiles,volume_bars" ]; then
  pass "get_dashboard_summary returns {stat_tiles, volume_bars, heatmap}"
else
  fail "get_dashboard_summary wrong top-level keys: '$SUMMARY_KEYS'"
fi

BAR_LEN=$(PSQL "
  SELECT jsonb_array_length(
    (public.get_dashboard_summary('$UID_'::UUID, '$WEEK_START'::DATE))->'volume_bars'
  )
" | xargs)
if [ "$BAR_LEN" = "7" ]; then
  pass "volume_bars has length 7"
else
  fail "volume_bars length=$BAR_LEN (expected 7)"
fi

HEAT_LEN=$(PSQL "
  SELECT jsonb_array_length(
    (public.get_dashboard_summary('$UID_'::UUID, '$WEEK_START'::DATE))->'heatmap'
  )
" | xargs)
if [ "$HEAT_LEN" = "28" ]; then
  pass "heatmap has length 28"
else
  fail "heatmap length=$HEAT_LEN (expected 28)"
fi

# ---------------------------------------------------------------------------
# 2. get_muscle_work_7d: array, length <= 6
# ---------------------------------------------------------------------------
MW_LEN=$(PSQL "
  SELECT jsonb_array_length(public.get_muscle_work_7d('$UID_'::UUID))
" | xargs)
if [ -n "$MW_LEN" ] && [ "$MW_LEN" -ge 0 ] && [ "$MW_LEN" -le 6 ]; then
  pass "get_muscle_work_7d returned array length=$MW_LEN (<=6)"
else
  fail "get_muscle_work_7d length=$MW_LEN (expected 0..6)"
fi

# ---------------------------------------------------------------------------
# 3. get_weekly_streak: shape + types
# ---------------------------------------------------------------------------
STREAK_OK=$(PSQL "
  WITH s AS (SELECT public.get_weekly_streak('$UID_'::UUID) AS j)
  SELECT CASE
    WHEN (s.j ? 'weeks')
     AND (s.j ? 'current_week_progress')
     AND (s.j ? 'required')
     AND ((s.j->>'weeks')::INT >= 0)
     AND ((s.j->>'current_week_progress')::INT >= 0)
     AND ((s.j->>'required')::INT >= 1)
    THEN 'OK' ELSE 'BAD' END
  FROM s
" | xargs)
if [ "$STREAK_OK" = "OK" ]; then
  pass "get_weekly_streak returns { weeks, current_week_progress, required }"
else
  fail "get_weekly_streak shape/types invalid: $STREAK_OK"
fi

# ---------------------------------------------------------------------------
# 4. reschedule_session happy path
# ---------------------------------------------------------------------------
SESS_ID=$(PSQL "
  SELECT id::TEXT
  FROM public.workout_sessions
  WHERE user_id = '$UID_'::UUID
    AND status <> 'completed'
  ORDER BY scheduled_date NULLS LAST
  LIMIT 1
" | xargs)

if [ -n "$SESS_ID" ]; then
  ORIG_DATE=$(PSQL "SELECT COALESCE(scheduled_date::TEXT,'NULL') FROM public.workout_sessions WHERE id='$SESS_ID'::UUID" | xargs)
  ORIG_STATUS=$(PSQL "SELECT status FROM public.workout_sessions WHERE id='$SESS_ID'::UUID" | xargs)
  PSQL "SELECT public.reschedule_session('$SESS_ID'::UUID, (CURRENT_DATE + 1)::DATE)" > /dev/null
  NEW_DATE=$(PSQL "SELECT scheduled_date::TEXT FROM public.workout_sessions WHERE id='$SESS_ID'::UUID" | xargs)
  NEW_STATUS=$(PSQL "SELECT status FROM public.workout_sessions WHERE id='$SESS_ID'::UUID" | xargs)
  EXPECTED=$(PSQL "SELECT (CURRENT_DATE + 1)::TEXT" | xargs)
  if [ "$NEW_DATE" = "$EXPECTED" ] && [ "$NEW_STATUS" = "$ORIG_STATUS" ]; then
    pass "reschedule_session updated scheduled_date ($ORIG_DATE -> $NEW_DATE), preserved status=$NEW_STATUS"
  else
    fail "reschedule_session: date=$NEW_DATE (expected $EXPECTED), status=$NEW_STATUS (expected $ORIG_STATUS)"
  fi
else
  echo "SKIP: no non-completed session found for reschedule happy-path"
fi

# ---------------------------------------------------------------------------
# 5. reschedule_session rejects completed
# ---------------------------------------------------------------------------
COMP_ID=$(PSQL "
  SELECT id::TEXT
  FROM public.workout_sessions
  WHERE user_id = '$UID_'::UUID
    AND status = 'completed'
  LIMIT 1
" | xargs)

if [ -n "$COMP_ID" ]; then
  PRE_DATE=$(PSQL "SELECT scheduled_date::TEXT FROM public.workout_sessions WHERE id='$COMP_ID'::UUID" | xargs)
  # Swallow the raised exception; assert no change.
  psql "$DATABASE_URL" -v ON_ERROR_STOP=0 -c "
    DO \$\$
    BEGIN
      PERFORM public.reschedule_session('$COMP_ID'::UUID, (CURRENT_DATE + 30)::DATE);
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END\$\$;
  " > /dev/null 2>&1 || true
  POST_DATE=$(PSQL "SELECT scheduled_date::TEXT FROM public.workout_sessions WHERE id='$COMP_ID'::UUID" | xargs)
  POST_STATUS=$(PSQL "SELECT status FROM public.workout_sessions WHERE id='$COMP_ID'::UUID" | xargs)
  if [ "$PRE_DATE" = "$POST_DATE" ] && [ "$POST_STATUS" = "completed" ]; then
    pass "reschedule_session rejected completed session (date unchanged)"
  else
    fail "reschedule_session leaked through on completed: pre=$PRE_DATE post=$POST_DATE status=$POST_STATUS"
  fi
else
  echo "SKIP: no completed session found for reschedule-reject test"
fi

# ---------------------------------------------------------------------------
# 6. SECURITY DEFINER verification on all four functions
# ---------------------------------------------------------------------------
SECDEF_COUNT=$(PSQL "
  SELECT COUNT(*) FROM pg_proc
  WHERE proname IN ('get_dashboard_summary','get_muscle_work_7d','get_weekly_streak','reschedule_session')
    AND prosecdef = TRUE
" | xargs)
if [ "$SECDEF_COUNT" = "4" ]; then
  pass "all 4 functions are SECURITY DEFINER"
else
  fail "expected 4 SECURITY DEFINER funcs, found $SECDEF_COUNT"
fi

if [ "$FAIL" -ne 0 ]; then
  echo "RESULT: FAIL"
  exit 1
fi
echo "RESULT: PASS"
