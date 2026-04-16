-- Fix: grant CRUD to authenticated role on user-data tables
-- The original schema only granted SELECT; INSERT/UPDATE/DELETE were missing,
-- causing "permission denied" errors from the Mini App.

BEGIN;

GRANT SELECT, INSERT, UPDATE, DELETE ON workout_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON workout_exercises TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON workout_sets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON workout_programs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON strength_benchmarks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON rest_timers TO authenticated;
GRANT SELECT, UPDATE ON user_profiles TO authenticated;
GRANT SELECT ON exercises TO authenticated;
GRANT SELECT ON knowledge_base TO authenticated;
GRANT SELECT ON conversation_history TO authenticated;
GRANT INSERT ON conversation_history TO authenticated;

COMMIT;
