#!/usr/bin/env bash
set -e

# test-finalize-session.sh - SQL harness for finalize_workout_session().

if [ -z "$DATABASE_URL" ]; then
  echo "SKIP: DATABASE_URL not set"
  exit 0
fi

psql "$DATABASE_URL" -tAc "SELECT 1 FROM pg_proc WHERE proname='finalize_workout_session'" | grep -q 1 || {
  echo "FAIL: finalize_workout_session() not deployed; apply migration 009 first"
  exit 1
}

TMP_SQL=$(mktemp --suffix=.sql)
cat > "$TMP_SQL" <<'SQL'
BEGIN;

DO $$
DECLARE
  u UUID := '13000000-0000-0000-0000-000000000001';
  e1 UUID := '23000000-0000-0000-0000-000000000001';
  e2 UUID := '23000000-0000-0000-0000-000000000002';
  p UUID := '33000000-0000-0000-0000-000000000001';
  s UUID := '43000000-0000-0000-0000-000000000001';
  we1 UUID := '53000000-0000-0000-0000-000000000001';
  we2 UUID := '53000000-0000-0000-0000-000000000002';
  result_count INTEGER;
  completed_status TEXT;
  benchmark_count INTEGER;
BEGIN
  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  VALUES ('00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', 'phase3-finalize@example.test', '', NOW(), NOW(), NOW(), '{}', '{}')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.users (id, telegram_id, first_name) VALUES (u, 930050001, 'Finalize Test') ON CONFLICT (id) DO UPDATE SET telegram_id = EXCLUDED.telegram_id;
  INSERT INTO public.exercises (id, name, name_slug, category, muscle_group_primary, difficulty)
  VALUES
    (e1, 'Phase 3 Finalize Bench', 'phase-3-finalize-bench', 'compound', 'chest', 'intermediate'),
    (e2, 'Phase 3 Finalize Deadlift', 'phase-3-finalize-deadlift', 'compound', 'back', 'intermediate')
  ON CONFLICT (name_slug) DO NOTHING;
  INSERT INTO public.workout_programs (id, user_id, program_name, program_type, phase, start_date, weeks_duration, frequency, split_structure)
  VALUES (p, u, 'Phase 3 Finalize Program', 'strength', 'general', CURRENT_DATE, 4, 3, '{}'::jsonb) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.workout_sessions (id, program_id, user_id, day_name, day_number, week_number, status, started_at)
  VALUES (s, p, u, 'Day 1', 1, 1, 'in_progress', NOW() - INTERVAL '45 minutes') ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.workout_exercises (id, session_id, exercise_id, order_in_session, target_sets, target_reps_min, target_reps_max)
  VALUES (we1, s, e1, 1, 3, 6, 8), (we2, s, e2, 2, 3, 6, 8) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.workout_sets (workout_exercise_id, user_id, set_number, set_type, weight_kg, reps, completed, skipped)
  VALUES
    (we1, u, 1, 'working', 100, 6, TRUE, FALSE),
    (we1, u, 2, 'warmup', 60, 10, TRUE, FALSE),
    (we2, u, 1, 'working', 140, 5, TRUE, FALSE),
    (we2, u, 2, 'working', 130, 8, TRUE, TRUE);

  CREATE TEMP TABLE finalize_result AS SELECT * FROM public.finalize_workout_session(s);
  SELECT COUNT(*) INTO result_count FROM finalize_result;
  IF result_count <> 2 THEN
    RAISE EXCEPTION 'expected 2 finalize rows, got %', result_count;
  END IF;

  SELECT status INTO completed_status FROM public.workout_sessions WHERE id = s;
  IF completed_status <> 'completed' THEN
    RAISE EXCEPTION 'expected completed session status, got %', completed_status;
  END IF;

  SELECT COUNT(*) INTO benchmark_count FROM public.strength_benchmarks WHERE session_id = s;
  IF benchmark_count <> 2 THEN
    RAISE EXCEPTION 'expected 2 strength_benchmarks rows, got %', benchmark_count;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM finalize_result WHERE exercise_id = e1 AND max_e1rm_kg = 120.00 AND is_new_pr = TRUE) THEN
    RAISE EXCEPTION 'bench press e1rm assertion failed';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM finalize_result WHERE exercise_id = e2 AND max_e1rm_kg = 163.33 AND is_new_pr = TRUE) THEN
    RAISE EXCEPTION 'deadlift e1rm assertion failed';
  END IF;

  RAISE NOTICE 'FINALIZE SESSION ASSERTIONS PASS';
END $$;

ROLLBACK;
SQL

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$TMP_SQL"
rm "$TMP_SQL"
echo "PASS: finalize_workout_session writes benchmarks and completes session"
