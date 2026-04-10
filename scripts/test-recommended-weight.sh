#!/usr/bin/env bash
set -e

# test-recommended-weight.sh - SQL harness for get_recommended_weight().

if [ -z "$DATABASE_URL" ]; then
  echo "SKIP: DATABASE_URL not set"
  exit 0
fi

psql "$DATABASE_URL" -tAc "SELECT 1 FROM pg_proc WHERE proname='get_recommended_weight'" | grep -q 1 || {
  echo "FAIL: get_recommended_weight() not deployed; apply migration 008 first"
  exit 1
}

TMP_SQL=$(mktemp --suffix=.sql)
cat > "$TMP_SQL" <<'SQL'
BEGIN;

DO $$
DECLARE
  u UUID := '12000000-0000-0000-0000-000000000001';
  e UUID := '22000000-0000-0000-0000-000000000001';
  p UUID := '32000000-0000-0000-0000-000000000001';
  s1 UUID := '42000000-0000-0000-0000-000000000001';
  s2 UUID := '42000000-0000-0000-0000-000000000002';
  s3 UUID := '42000000-0000-0000-0000-000000000003';
  we1 UUID := '52000000-0000-0000-0000-000000000001';
  we2 UUID := '52000000-0000-0000-0000-000000000002';
  we3 UUID := '52000000-0000-0000-0000-000000000003';
  rec RECORD;
BEGIN
  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  VALUES ('00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', 'phase3-weight@example.test', '', NOW(), NOW(), NOW(), '{}', '{}')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.users (id, telegram_id, first_name)
  VALUES (u, 930040001, 'Weight Test')
  ON CONFLICT (id) DO UPDATE SET telegram_id = EXCLUDED.telegram_id;

  INSERT INTO public.exercises (id, name, name_slug, category, muscle_group_primary, difficulty)
  VALUES (e, 'Phase 3 Weight Row', 'phase-3-weight-row', 'compound', 'back', 'intermediate')
  ON CONFLICT (name_slug) DO NOTHING;

  INSERT INTO public.workout_programs (id, user_id, program_name, program_type, phase, start_date, weeks_duration, frequency, split_structure)
  VALUES (p, u, 'Phase 3 Weight Program', 'strength', 'general', CURRENT_DATE, 4, 3, '{}'::jsonb)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.workout_sessions (id, program_id, user_id, day_name, day_number, week_number, status, completed_at)
  VALUES
    (s1, p, u, 'Day 1', 1, 1, 'completed', NOW() - INTERVAL '3 days'),
    (s2, p, u, 'Day 1', 1, 1, 'completed', NOW() - INTERVAL '2 days'),
    (s3, p, u, 'Day 1', 1, 1, 'completed', NOW() - INTERVAL '1 day')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.workout_exercises (id, session_id, exercise_id, order_in_session, target_sets, target_reps_min, target_reps_max)
  VALUES
    (we1, s1, e, 1, 3, 8, 8),
    (we2, s2, e, 1, 3, 8, 8),
    (we3, s3, e, 1, 3, 8, 8)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.workout_sets (workout_exercise_id, user_id, set_number, set_type, weight_kg, reps, rpe, completed, skipped)
  VALUES
    (we1, u, 1, 'working', 80, 8, 6, TRUE, FALSE),
    (we2, u, 1, 'working', 80, 8, 6, TRUE, FALSE),
    (we3, u, 1, 'working', 80, 8, 6, TRUE, FALSE);

  SELECT * INTO rec FROM public.get_recommended_weight(u, e, 70);
  IF rec.recommended_kg <> 82.5 OR rec.rule_applied <> 'avg_rpe_le_7_plus_2_5' THEN
    RAISE EXCEPTION 'Rule A failed: got recommended_kg=%, rule=%', rec.recommended_kg, rec.rule_applied;
  END IF;

  UPDATE public.workout_sets SET rpe = 9 WHERE workout_exercise_id IN (we1, we2, we3);
  SELECT * INTO rec FROM public.get_recommended_weight(u, e, 70);
  IF rec.recommended_kg <> 77.5 OR rec.rule_applied <> 'avg_rpe_gt_8_5_minus_2_5' THEN
    RAISE EXCEPTION 'Rule B failed: got recommended_kg=%, rule=%', rec.recommended_kg, rec.rule_applied;
  END IF;

  UPDATE public.workout_sets SET rpe = 8 WHERE workout_exercise_id IN (we1, we2, we3);
  SELECT * INTO rec FROM public.get_recommended_weight(u, e, 70);
  IF rec.recommended_kg <> 80 OR rec.rule_applied <> 'avg_rpe_in_band_hold' THEN
    RAISE EXCEPTION 'Rule C failed: got recommended_kg=%, rule=%', rec.recommended_kg, rec.rule_applied;
  END IF;

  DELETE FROM public.workout_sessions WHERE id = s3;
  SELECT * INTO rec FROM public.get_recommended_weight(u, e, 70);
  IF rec.recommended_kg <> 70 OR rec.source <> 'prescribed' OR rec.rule_applied <> 'insufficient_history' THEN
    RAISE EXCEPTION 'Rule D failed: got recommended_kg=%, source=%, rule=%', rec.recommended_kg, rec.source, rec.rule_applied;
  END IF;

  RAISE NOTICE 'ALL 4 RULE BRANCHES PASS';
END $$;

ROLLBACK;
SQL

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$TMP_SQL"
rm "$TMP_SQL"
echo "PASS: get_recommended_weight 4 rule branches verified"
