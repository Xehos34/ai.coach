#!/usr/bin/env bash
set -e

# test-rest-timer.sh - SQL harness for Phase 3 rest_timers.

if [ -z "$DATABASE_URL" ]; then
  echo "SKIP: DATABASE_URL not set"
  exit 0
fi

psql "$DATABASE_URL" -tAc "SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='rest_timers'" | grep -q 1 || {
  echo "FAIL: rest_timers table not found; apply migration 006 first"
  exit 1
}

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "SELECT id, user_id, session_id, workout_exercise_id, set_number, rest_seconds, expires_at, notified_at, skipped_at FROM public.rest_timers LIMIT 0" >/dev/null

TMP_SQL=$(mktemp --suffix=.sql)
cat > "$TMP_SQL" <<'SQL'
BEGIN;

INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
VALUES
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'phase3-rt-a@example.test', '', NOW(), NOW(), NOW(), '{}', '{}'),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'phase3-rt-b@example.test', '', NOW(), NOW(), NOW(), '{}', '{}')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.users (id, telegram_id, first_name)
VALUES
  ('10000000-0000-0000-0000-000000000001', 930020001, 'Timer A'),
  ('10000000-0000-0000-0000-000000000002', 930020002, 'Timer B')
ON CONFLICT (id) DO UPDATE SET telegram_id = EXCLUDED.telegram_id;

INSERT INTO public.exercises (id, name, name_slug, category, muscle_group_primary, difficulty)
VALUES ('20000000-0000-0000-0000-000000000001', 'Phase 3 Timer Squat', 'phase-3-timer-squat', 'compound', 'legs', 'intermediate')
ON CONFLICT (name_slug) DO NOTHING;

INSERT INTO public.workout_programs (id, user_id, program_name, program_type, phase, start_date, weeks_duration, frequency, split_structure)
VALUES ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Phase 3 Timer Program', 'strength', 'general', CURRENT_DATE, 4, 3, '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workout_sessions (id, program_id, user_id, day_name, day_number, week_number, status, scheduled_date)
VALUES ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Day 1', 1, 1, 'in_progress', CURRENT_DATE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workout_exercises (id, session_id, exercise_id, order_in_session, target_sets, target_reps_min, target_reps_max, rest_seconds)
VALUES ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 1, 3, 8, 10, 120)
ON CONFLICT (id) DO NOTHING;

DELETE FROM public.rest_timers WHERE user_id = '10000000-0000-0000-0000-000000000001';

INSERT INTO public.rest_timers (user_id, session_id, workout_exercise_id, set_number, rest_seconds, expires_at)
VALUES ('10000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 1, 120, NOW() + INTERVAL '2 minutes');

DO $$
BEGIN
  BEGIN
    INSERT INTO public.rest_timers (user_id, session_id, workout_exercise_id, set_number, rest_seconds, expires_at)
    VALUES ('10000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 2, 120, NOW() + INTERVAL '2 minutes');
    RAISE EXCEPTION 'unique active timer index did not block second active timer';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'unique active timer index blocked duplicate';
  END;
END $$;

ROLLBACK;
SQL

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$TMP_SQL"
rm "$TMP_SQL"

psql "$DATABASE_URL" -tAc "SELECT 1 FROM pg_indexes WHERE indexname='idx_rest_timers_active_per_user'" | grep -q 1 || { echo "FAIL: idx_rest_timers_active_per_user missing"; exit 1; }
psql "$DATABASE_URL" -tAc "SELECT 1 FROM pg_indexes WHERE indexname='idx_rest_timers_due'" | grep -q 1 || { echo "FAIL: idx_rest_timers_due missing"; exit 1; }

if psql "$DATABASE_URL" -tAc "SELECT 1 FROM pg_extension WHERE extname='pg_cron'" | grep -q 1; then
  psql "$DATABASE_URL" -tAc "SELECT 1 FROM cron.job WHERE jobname='rest_timer_dispatcher'" | grep -q 1 || {
    echo "FAIL: rest_timer_dispatcher cron job not registered"
    exit 1
  }
  echo "PASS: cron.job rest_timer_dispatcher present"
fi

echo "PASS: rest_timers schema + indexes verified"
