-- Migration 006 - Phase 3 rest timer table
-- rest_seconds is copied from workout_exercises.rest_seconds at INSERT time so
-- the Mini App countdown can render without a second join.
-- skipped_at is the authoritative "was skipped" field; clients use
-- (skipped_at IS NULL AND notified_at IS NULL) to find the active timer.

CREATE TABLE IF NOT EXISTS public.rest_timers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
    workout_exercise_id UUID NOT NULL REFERENCES public.workout_exercises(id) ON DELETE CASCADE,
    set_number INTEGER NOT NULL,
    rest_seconds INTEGER NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    notified_at TIMESTAMPTZ,
    skipped_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_rest_timers_active_per_user
    ON public.rest_timers(user_id)
    WHERE skipped_at IS NULL AND notified_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_rest_timers_due
    ON public.rest_timers(expires_at)
    WHERE notified_at IS NULL AND skipped_at IS NULL;

ALTER TABLE public.rest_timers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rest_timers_select_own" ON public.rest_timers
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "rest_timers_insert_own" ON public.rest_timers
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "rest_timers_update_own" ON public.rest_timers
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE ON public.rest_timers TO authenticated;
