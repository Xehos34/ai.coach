#!/usr/bin/env bash
set -e

# test-pr-detection.sh - SQL harness for Phase 3 PR detection.

if [ -z "$DATABASE_URL" ]; then
  echo "SKIP: DATABASE_URL not set"
  exit 0
fi

psql "$DATABASE_URL" -tAc "SELECT 1 FROM pg_proc WHERE proname='calculate_e1rm'" | grep -q 1 || {
  echo "FAIL: calculate_e1rm() not found"
  exit 1
}
psql "$DATABASE_URL" -tAc "SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='strength_benchmarks'" | grep -q 1 || {
  echo "FAIL: strength_benchmarks table not found"
  exit 1
}
psql "$DATABASE_URL" -tAc "SELECT 1 FROM pg_proc WHERE proname='finalize_workout_session'" | grep -q 1 || {
  echo "FAIL: finalize_workout_session() not deployed; apply migration 009 first"
  exit 1
}

TMP_SQL=$(mktemp --suffix=.sql)
cat > "$TMP_SQL" <<'SQL'
BEGIN;

DO $$
DECLARE
  u UUID := '14000000-0000-0000-0000-000000000001';
  e UUID := '24000000-0000-0000-0000-000000000001';
  p UUID := '34000000-0000-0000-0000-000000000001';
  s1 UUID := '44000000-0000-0000-0000-000000000001';
  s2 UUID := '44000000-0000-0000-0000-000000000002';
  s3 UUID := '44000000-0000-0000-0000-000000000003';
  we1 UUID := '54000000-0000-0000-0000-000000000001';
  we2 UUID := '54000000-0000-0000-0000-000000000002';
  we3 UUID := '54000000-0000-0000-0000-000000000003';
  is_pr BOOLEAN;
BEGIN
  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  VALUES ('00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', 'phase3-pr@example.test', '', NOW(), NOW(), NOW(), '{}', '{}')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.users (id, telegram_id, first_name) VALUES (u, 930060001, 'PR Test') ON CONFLICT (id) DO UPDATE SET telegram_id = EXCLUDED.telegram_id;
  INSERT INTO public.exercises (id, name, name_slug, category, muscle_group_primary, difficulty)
  VALUES (e, 'Phase 3 PR Squat', 'phase-3-pr-squat', 'compound', 'legs', 'intermediate') ON CONFLICT (name_slug) DO NOTHING;
  INSERT INTO public.workout_programs (id, user_id, program_name, program_type, phase, start_date, weeks_duration, frequency, split_structure)
  VALUES (p, u, 'Phase 3 PR Program', 'strength', 'general', CURRENT_DATE, 4, 3, '{}'::jsonb) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.workout_sessions (id, program_id, user_id, day_name, day_number, week_number, status, started_at)
  VALUES
    (s1, p, u, 'Day 1', 1, 1, 'in_progress', NOW() - INTERVAL '60 minutes'),
    (s2, p, u, 'Day 1', 1, 1, 'in_progress', NOW() - INTERVAL '50 minutes'),
    (s3, p, u, 'Day 1', 1, 1, 'in_progress', NOW() - INTERVAL '40 minutes')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.workout_exercises (id, session_id, exercise_id, order_in_session, target_sets, target_reps_min, target_reps_max)
  VALUES (we1, s1, e, 1, 3, 6, 8), (we2, s2, e, 1, 3, 6, 8), (we3, s3, e, 1, 3, 6, 8) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.workout_sets (workout_exercise_id, user_id, set_number, set_type, weight_kg, reps, completed, skipped)
  VALUES
    (we1, u, 1, 'working', 100, 6, TRUE, FALSE),
    (we2, u, 1, 'working', 105, 6, TRUE, FALSE),
    (we3, u, 1, 'working', 90, 6, TRUE, FALSE);

  SELECT r.is_new_pr INTO is_pr FROM public.finalize_workout_session(s1) r;
  IF is_pr IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'first session should be PR when no prior history exists';
  END IF;

  SELECT r.is_new_pr INTO is_pr FROM public.finalize_workout_session(s2) r;
  IF is_pr IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'second higher session should be PR';
  END IF;

  SELECT r.is_new_pr INTO is_pr FROM public.finalize_workout_session(s3) r;
  IF is_pr IS DISTINCT FROM FALSE THEN
    RAISE EXCEPTION 'third lower session should not be PR';
  END IF;

  RAISE NOTICE 'PR DETECTION ASSERTIONS PASS';
END $$;

ROLLBACK;
SQL

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$TMP_SQL"
rm "$TMP_SQL"
echo "PASS: PR detection verified across increasing and lower sessions"
