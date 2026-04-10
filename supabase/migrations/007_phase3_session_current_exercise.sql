-- Migration 007 - track which exercise the Mini App and NL logger should attach to.

ALTER TABLE public.workout_sessions
    ADD COLUMN IF NOT EXISTS current_exercise_id UUID
    REFERENCES public.workout_exercises(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_sessions_current_exercise
    ON public.workout_sessions(current_exercise_id)
    WHERE current_exercise_id IS NOT NULL;
