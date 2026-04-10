#!/usr/bin/env bash
set -e

# test-phase3-rls.sh - RLS harness for Phase 3 rest_timers.

if [ -z "$DATABASE_URL" ]; then
  echo "SKIP: DATABASE_URL not set"
  exit 0
fi

psql "$DATABASE_URL" -tAc "SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='rest_timers'" | grep -q 1 || {
  echo "FAIL: rest_timers table not found; apply migration 006 first"
  exit 1
}

RLS_ENABLED=$(psql "$DATABASE_URL" -tAc "SELECT c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname='public' AND c.relname='rest_timers'")
if [ "$RLS_ENABLED" != "t" ]; then
  echo "FAIL: rest_timers RLS is not enabled"
  exit 1
fi

POLICY_COUNT=$(psql "$DATABASE_URL" -tAc "SELECT COUNT(*) FROM pg_policies WHERE schemaname='public' AND tablename='rest_timers' AND policyname IN ('rest_timers_select_own','rest_timers_insert_own','rest_timers_update_own')")
if [ "$POLICY_COUNT" -ne 3 ]; then
  echo "FAIL: rest_timers expected 3 RLS policies, found $POLICY_COUNT"
  exit 1
fi

TMP_SQL=$(mktemp --suffix=.sql)
cat > "$TMP_SQL" <<'SQL'
BEGIN;

INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
VALUES
  ('00000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'phase3-rls-a@example.test', '', NOW(), NOW(), NOW(), '{}', '{}'),
  ('00000000-0000-0000-0000-000000000000', '11000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'phase3-rls-b@example.test', '', NOW(), NOW(), NOW(), '{}', '{}')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.users (id, telegram_id, first_name)
VALUES
  ('11000000-0000-0000-0000-000000000001', 930030001, 'RLS A'),
  ('11000000-0000-0000-0000-000000000002', 930030002, 'RLS B')
ON CONFLICT (id) DO UPDATE SET telegram_id = EXCLUDED.telegram_id;

INSERT INTO public.exercises (id, name, name_slug, category, muscle_group_primary, difficulty)
VALUES ('21000000-0000-0000-0000-000000000001', 'Phase 3 RLS Press', 'phase-3-rls-press', 'compound', 'chest', 'intermediate')
ON CONFLICT (name_slug) DO NOTHING;

INSERT INTO public.workout_programs (id, user_id, program_name, program_type, phase, start_date, weeks_duration, frequency, split_structure)
VALUES
  ('31000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'Phase 3 RLS A Program', 'strength', 'general', CURRENT_DATE, 4, 3, '{}'::jsonb),
  ('31000000-0000-0000-0000-000000000002', '11000000-0000-0000-0000-000000000002', 'Phase 3 RLS B Program', 'strength', 'general', CURRENT_DATE, 4, 3, '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workout_sessions (id, program_id, user_id, day_name, day_number, week_number, status, scheduled_date)
VALUES
  ('41000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'Day 1', 1, 1, 'in_progress', CURRENT_DATE),
  ('41000000-0000-0000-0000-000000000002', '31000000-0000-0000-0000-000000000002', '11000000-0000-0000-0000-000000000002', 'Day 1', 1, 1, 'in_progress', CURRENT_DATE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workout_exercises (id, session_id, exercise_id, order_in_session, target_sets, target_reps_min, target_reps_max, rest_seconds)
VALUES
  ('51000000-0000-0000-0000-000000000001', '41000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', 1, 3, 8, 10, 120),
  ('51000000-0000-0000-0000-000000000002', '41000000-0000-0000-0000-000000000002', '21000000-0000-0000-0000-000000000001', 1, 3, 8, 10, 120)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.rest_timers (id, user_id, session_id, workout_exercise_id, set_number, rest_seconds, expires_at)
VALUES
  ('61000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', '41000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000001', 1, 120, NOW() + INTERVAL '2 minutes'),
  ('61000000-0000-0000-0000-000000000002', '11000000-0000-0000-0000-000000000002', '41000000-0000-0000-0000-000000000002', '51000000-0000-0000-0000-000000000002', 1, 120, NOW() + INTERVAL '2 minutes')
ON CONFLICT (id) DO NOTHING;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '11000000-0000-0000-0000-000000000001', true);
DO $$
DECLARE
  own_count INTEGER;
  other_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO own_count FROM public.rest_timers WHERE id = '61000000-0000-0000-0000-000000000001';
  SELECT COUNT(*) INTO other_count FROM public.rest_timers WHERE id = '61000000-0000-0000-0000-000000000002';
  IF own_count <> 1 OR other_count <> 0 THEN
    RAISE EXCEPTION 'cross-user assertion failed for user A: own %, other %', own_count, other_count;
  END IF;
END $$;

ROLLBACK;
SQL

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$TMP_SQL"
rm "$TMP_SQL"

echo "PASS: rest_timers RLS cross-user assertion verified"
