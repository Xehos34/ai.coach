-- Migration 012 - Phase 5 generator hygiene (scheduled_date backfill + unique active + status CHECK)
--
-- Idempotent. Safe to re-run. Sections:
--   (1) Dedupe duplicate active workout_programs (keep most-recent by start_date, then created_at)
--   (2) Unique partial index: one active program per user
--   (3) DO-block backfill of workout_sessions.scheduled_date for any NULL rows
--   (4) Normalize out-of-set workout_programs.status literals + install CHECK constraint
--
-- Allowed status vocabulary (locked in 05-CONTEXT "Status enum CHECK constraint"):
--   'generating', 'ready', 'active', 'archived', 'paused', 'completed'

BEGIN;

-- ---------------------------------------------------------------------------
-- (1) Dedupe duplicate active programs per user.
--     For any user with >1 active program, keep the most recent by
--     (start_date DESC, created_at DESC); archive the rest.
-- ---------------------------------------------------------------------------
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY user_id
      ORDER BY start_date DESC NULLS LAST, created_at DESC NULLS LAST
    ) AS rn
  FROM public.workout_programs
  WHERE status = 'active'
)
UPDATE public.workout_programs wp
SET status = 'archived'
FROM ranked r
WHERE wp.id = r.id
  AND r.rn > 1;

-- ---------------------------------------------------------------------------
-- (2) Unique partial index: at most one active program per user.
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_program_per_user
  ON public.workout_programs(user_id)
  WHERE status = 'active';

-- ---------------------------------------------------------------------------
-- (3) Backfill workout_sessions.scheduled_date.
--     For every session with NULL scheduled_date:
--       - Look up user_profiles.available_days (TEXT[] of weekday names)
--       - Map to numeric DOW array (0=Sun..6=Sat); fallback to [1,2,4,5] when
--         null/empty/unmapped.
--       - Anchor to the first occurrence of the target weekday on/after the
--         program's start_date; add (week_number - 1) * 7 days.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  sess RECORD;
  day_names TEXT[];
  day_nums  INT[];
  name TEXT;
  n INT;
  target_dow INT;
  idx INT;
  start_dow INT;
  offset_days INT;
  anchor_date DATE;
BEGIN
  FOR sess IN
    SELECT
      ws.id            AS session_id,
      ws.user_id,
      ws.week_number,
      ws.day_number,
      wp.start_date    AS program_start
    FROM public.workout_sessions ws
    JOIN public.workout_programs wp ON wp.id = ws.program_id
    WHERE ws.scheduled_date IS NULL
  LOOP
    -- Resolve the user's weekday layout as integers.
    SELECT up.available_days INTO day_names
    FROM public.user_profiles up
    WHERE up.user_id = sess.user_id
    LIMIT 1;

    day_nums := ARRAY[]::INT[];
    IF day_names IS NOT NULL THEN
      FOREACH name IN ARRAY day_names LOOP
        n := CASE lower(trim(name))
          WHEN 'sunday'    THEN 0
          WHEN 'sun'       THEN 0
          WHEN 'monday'    THEN 1
          WHEN 'mon'       THEN 1
          WHEN 'tuesday'   THEN 2
          WHEN 'tue'       THEN 2
          WHEN 'tues'      THEN 2
          WHEN 'wednesday' THEN 3
          WHEN 'wed'       THEN 3
          WHEN 'thursday'  THEN 4
          WHEN 'thu'       THEN 4
          WHEN 'thur'      THEN 4
          WHEN 'thurs'     THEN 4
          WHEN 'friday'    THEN 5
          WHEN 'fri'       THEN 5
          WHEN 'saturday'  THEN 6
          WHEN 'sat'       THEN 6
          ELSE NULL
        END;
        IF n IS NOT NULL AND NOT (n = ANY(day_nums)) THEN
          day_nums := array_append(day_nums, n);
        END IF;
      END LOOP;
    END IF;

    IF array_length(day_nums, 1) IS NULL THEN
      -- Fallback: Mon/Tue/Thu/Fri (matches generator default for freq=4).
      day_nums := ARRAY[1, 2, 4, 5];
    END IF;

    -- Sort ascending so rotation matches TypeScript helper.
    SELECT ARRAY(SELECT unnest(day_nums) ORDER BY 1) INTO day_nums;

    -- day_number is 1-indexed; rotate through day_nums.
    idx := ((COALESCE(sess.day_number, 1) - 1) % array_length(day_nums, 1)) + 1;
    target_dow := day_nums[idx];

    start_dow := EXTRACT(DOW FROM sess.program_start)::INT;
    offset_days := ((target_dow - start_dow) % 7 + 7) % 7
                   + (COALESCE(sess.week_number, 1) - 1) * 7;
    anchor_date := sess.program_start + (offset_days || ' days')::INTERVAL;

    UPDATE public.workout_sessions
    SET scheduled_date = anchor_date
    WHERE id = sess.session_id;
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- (4) Normalize out-of-set status values, then install CHECK constraint.
--     Defensive: task 0 audit confirmed zero out-of-set writers, but this
--     UPDATE is belt-and-braces so re-runs on legacy/imported data stay safe.
-- ---------------------------------------------------------------------------
UPDATE public.workout_programs
SET status = 'archived'
WHERE status IS NULL
   OR status NOT IN ('generating', 'ready', 'active', 'archived', 'paused', 'completed');

ALTER TABLE public.workout_programs DROP CONSTRAINT IF EXISTS workout_programs_status_check;
ALTER TABLE public.workout_programs
  ADD CONSTRAINT workout_programs_status_check
  CHECK (status IN ('generating', 'ready', 'active', 'archived', 'paused', 'completed'));

COMMENT ON COLUMN public.workout_programs.status IS
  'Program lifecycle state. Allowed: generating, ready, active, archived, paused, completed (CHECK: workout_programs_status_check).';

COMMIT;
