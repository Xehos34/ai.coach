-- =============================================================================
-- Migration 002: Row Level Security Policies
-- FitCoach AI — RLS ENABLE + all CREATE POLICY statements for all 16 tables
-- =============================================================================
-- Prerequisites: 001_initial_schema.sql must be applied first.
-- Two-client pattern: service_role is NEVER referenced here.
--   - anon role: unauthenticated access (public read policies only)
--   - authenticated role: logged-in users (user-scoped policies)
-- The service_role key bypasses all RLS policies by design and is enforced
-- at the infrastructure level (never in VITE_ or NEXT_PUBLIC_ env vars).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. public.users
-- Users can only read, insert, and update their own row.
-- ---------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_select_own" ON public.users
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "users_update_own" ON public.users
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "users_insert_own" ON public.users
    FOR INSERT WITH CHECK (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- 2. public.user_profiles
-- Users can only access their own profile.
-- ---------------------------------------------------------------------------
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own" ON public.user_profiles
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "profiles_insert_own" ON public.user_profiles
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "profiles_update_own" ON public.user_profiles
    FOR UPDATE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 3. public.exercises
-- Public read for all authenticated users (is_active = TRUE filter).
-- No INSERT/UPDATE/DELETE for authenticated role — only service_role can modify.
-- ---------------------------------------------------------------------------
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;

CREATE POLICY "exercises_select_all" ON public.exercises
    FOR SELECT USING (is_active = TRUE);

-- ---------------------------------------------------------------------------
-- 4. public.knowledge_base
-- Public read for all authenticated users.
-- No user writes — only service_role can modify.
-- ---------------------------------------------------------------------------
ALTER TABLE public.knowledge_base ENABLE ROW LEVEL SECURITY;

CREATE POLICY "kb_select_all" ON public.knowledge_base
    FOR SELECT USING (TRUE);

-- ---------------------------------------------------------------------------
-- 5. public.workout_programs
-- Users can only access their own workout programs.
-- ---------------------------------------------------------------------------
ALTER TABLE public.workout_programs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "programs_select_own" ON public.workout_programs
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "programs_insert_own" ON public.workout_programs
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "programs_update_own" ON public.workout_programs
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "programs_delete_own" ON public.workout_programs
    FOR DELETE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 6. public.workout_sessions
-- Users can only access their own sessions.
-- ---------------------------------------------------------------------------
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sessions_select_own" ON public.workout_sessions
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "sessions_insert_own" ON public.workout_sessions
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "sessions_update_own" ON public.workout_sessions
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "sessions_delete_own" ON public.workout_sessions
    FOR DELETE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 7. public.workout_exercises
-- No direct user_id column — access controlled via EXISTS subquery joining
-- to workout_sessions where user_id = auth.uid().
-- CRITICAL: Uses idx_sessions_user_date index (created in 001) for performance.
-- See RESEARCH.md Pitfall 5.
-- ---------------------------------------------------------------------------
ALTER TABLE public.workout_exercises ENABLE ROW LEVEL SECURITY;

CREATE POLICY "workout_exercises_select_own" ON public.workout_exercises
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workout_sessions s
            WHERE s.id = session_id AND s.user_id = auth.uid()
        )
    );

CREATE POLICY "workout_exercises_insert_own" ON public.workout_exercises
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.workout_sessions s
            WHERE s.id = session_id AND s.user_id = auth.uid()
        )
    );

CREATE POLICY "workout_exercises_update_own" ON public.workout_exercises
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.workout_sessions s
            WHERE s.id = session_id AND s.user_id = auth.uid()
        )
    );

CREATE POLICY "workout_exercises_delete_own" ON public.workout_exercises
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.workout_sessions s
            WHERE s.id = session_id AND s.user_id = auth.uid()
        )
    );

-- ---------------------------------------------------------------------------
-- 8. public.workout_sets
-- user_id is denormalized on this table for RLS efficiency.
-- ---------------------------------------------------------------------------
ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sets_select_own" ON public.workout_sets
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "sets_insert_own" ON public.workout_sets
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "sets_update_own" ON public.workout_sets
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "sets_delete_own" ON public.workout_sets
    FOR DELETE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 9. public.nutrition_plans
-- Users can only access their own nutrition plans.
-- ---------------------------------------------------------------------------
ALTER TABLE public.nutrition_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "nutrition_plans_select_own" ON public.nutrition_plans
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "nutrition_plans_insert_own" ON public.nutrition_plans
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "nutrition_plans_update_own" ON public.nutrition_plans
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "nutrition_plans_delete_own" ON public.nutrition_plans
    FOR DELETE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 10. public.meals_log
-- Users can only access their own meal log entries.
-- ---------------------------------------------------------------------------
ALTER TABLE public.meals_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "meals_select_own" ON public.meals_log
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "meals_insert_own" ON public.meals_log
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "meals_update_own" ON public.meals_log
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "meals_delete_own" ON public.meals_log
    FOR DELETE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 11. public.food_items
-- Public read for all authenticated users (global USDA items have NULL user_id).
-- Users can also read their own custom items.
-- INSERT restricted to own items only (anon cannot add global food items).
-- ---------------------------------------------------------------------------
ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "food_items_select_all" ON public.food_items
    FOR SELECT USING (user_id IS NULL OR user_id = auth.uid());

CREATE POLICY "food_items_insert_own" ON public.food_items
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "food_items_update_own" ON public.food_items
    FOR UPDATE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 12. public.recipes
-- System recipes (user_id IS NULL with is_public = TRUE) are readable by all.
-- Users can read, insert, and update their own recipes.
-- ---------------------------------------------------------------------------
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "recipes_select_public" ON public.recipes
    FOR SELECT USING (is_public = TRUE OR user_id = auth.uid());

CREATE POLICY "recipes_insert_own" ON public.recipes
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "recipes_update_own" ON public.recipes
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "recipes_delete_own" ON public.recipes
    FOR DELETE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 13. public.body_measurements
-- Users can only access their own measurements.
-- ---------------------------------------------------------------------------
ALTER TABLE public.body_measurements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "measurements_select_own" ON public.body_measurements
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "measurements_insert_own" ON public.body_measurements
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "measurements_update_own" ON public.body_measurements
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "measurements_delete_own" ON public.body_measurements
    FOR DELETE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 14. public.progress_photos
-- Users can only access their own photos.
-- ---------------------------------------------------------------------------
ALTER TABLE public.progress_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "photos_select_own" ON public.progress_photos
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "photos_insert_own" ON public.progress_photos
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "photos_update_own" ON public.progress_photos
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "photos_delete_own" ON public.progress_photos
    FOR DELETE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 15. public.strength_benchmarks
-- Users can only access their own strength benchmarks.
-- ---------------------------------------------------------------------------
ALTER TABLE public.strength_benchmarks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "benchmarks_select_own" ON public.strength_benchmarks
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "benchmarks_insert_own" ON public.strength_benchmarks
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "benchmarks_update_own" ON public.strength_benchmarks
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "benchmarks_delete_own" ON public.strength_benchmarks
    FOR DELETE USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 16. public.conversation_history
-- Users can only access their own conversation history.
-- ---------------------------------------------------------------------------
ALTER TABLE public.conversation_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "conversations_select_own" ON public.conversation_history
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "conversations_insert_own" ON public.conversation_history
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "conversations_update_own" ON public.conversation_history
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "conversations_delete_own" ON public.conversation_history
    FOR DELETE USING (auth.uid() = user_id);
