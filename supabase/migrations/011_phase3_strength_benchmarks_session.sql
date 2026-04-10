-- Migration 011 - attribute strength_benchmark PRs back to the session that
-- produced them. Nullable FK keeps historical pre-Phase 3 rows valid.
-- ON DELETE SET NULL preserves benchmark history if a session is purged.

ALTER TABLE public.strength_benchmarks
    ADD COLUMN IF NOT EXISTS session_id UUID
    REFERENCES public.workout_sessions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_strength_benchmarks_session
    ON public.strength_benchmarks(session_id)
    WHERE session_id IS NOT NULL;
