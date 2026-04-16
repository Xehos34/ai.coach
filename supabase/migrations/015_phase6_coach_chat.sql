-- Phase 6: Add workout session and program FK columns to conversation_history
-- for in-session AI coach message persistence (COACH-04)

ALTER TABLE public.conversation_history
  ADD COLUMN IF NOT EXISTS workout_session_id UUID REFERENCES public.workout_sessions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS program_id UUID REFERENCES public.workout_programs(id) ON DELETE SET NULL;

-- Index for querying coach messages by workout session
CREATE INDEX IF NOT EXISTS idx_conversations_workout_session
  ON public.conversation_history (workout_session_id)
  WHERE workout_session_id IS NOT NULL;

-- Index for querying coach messages by program
CREATE INDEX IF NOT EXISTS idx_conversations_program
  ON public.conversation_history (program_id)
  WHERE program_id IS NOT NULL;
