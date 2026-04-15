-- =============================================================================
-- Migration 013: Phase 5 Dashboard RPCs
-- FitCoach AI — get_dashboard_summary, get_muscle_work_7d,
--               get_weekly_streak, reschedule_session
-- =============================================================================
-- Purpose
--   Centralize dashboard aggregations in Postgres so the Mini App renders the
--   v2 dashboard in few round-trips, enforces the "cannot reschedule completed"
--   invariant at the data layer, and replaces the day-consecutive streak with
--   the weekly-completion streak locked in Phase 5 CONTEXT "Streak model".
--
-- Locked invariants (see .planning/phases/05-.../05-CONTEXT.md)
--   * Volume attribution for muscle work: primary=1.0, secondary=0.5.
--     Inline CONSTANT — NOT a tunable. No RPE / PB-ratio weighting here.
--   * Streak: consecutive ISO weeks (Mon–Sun) where completed-session count
--     meets user_profiles.training_frequency. Current partial week never
--     breaks the streak.
--   * reschedule_session preserves status='scheduled' (does NOT set
--     'rescheduled') so weekly-streak accounting is unaffected — CAL-03.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. get_dashboard_summary(p_user_id, p_week_start) RETURNS JSONB
--    Single-round-trip payload for the dashboard hero area.
--    Output shape:
--      {
--        "stat_tiles":  { workouts_count, total_volume_kg, new_prs_count },
--        "volume_bars": [{ day, volume_kg } x 7, starting p_week_start],
--        "heatmap":     [{ day, has_session } x 28, ending p_week_start+6]
--      }
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_dashboard_summary(
    p_user_id UUID,
    p_week_start DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_week_end DATE := p_week_start + 7;           -- exclusive upper bound
    v_heatmap_start DATE := p_week_start - 21;     -- 4 weeks total, oldest day
BEGIN
    -- Cross-user guard (auth.uid() is NULL under service_role / psql)
    IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
        RAISE EXCEPTION 'permission denied';
    END IF;

    RETURN jsonb_build_object(
        'stat_tiles', (
            SELECT jsonb_build_object(
                'workouts_count', (
                    SELECT COUNT(*)
                    FROM public.workout_sessions s
                    WHERE s.user_id = p_user_id
                      AND s.status = 'completed'
                      AND s.scheduled_date >= p_week_start
                      AND s.scheduled_date < v_week_end
                ),
                'total_volume_kg', (
                    SELECT COALESCE(SUM(ws.weight_kg * ws.reps), 0)
                    FROM public.workout_sessions s
                    JOIN public.workout_exercises we ON we.session_id = s.id
                    JOIN public.workout_sets ws ON ws.workout_exercise_id = we.id
                    WHERE s.user_id = p_user_id
                      AND s.scheduled_date >= p_week_start
                      AND s.scheduled_date < v_week_end
                      AND s.status = 'completed'
                      AND ws.completed = TRUE
                      AND ws.skipped = FALSE
                      AND ws.weight_kg IS NOT NULL
                      AND ws.reps IS NOT NULL
                ),
                'new_prs_count', (
                    SELECT COUNT(*)
                    FROM public.strength_benchmarks sb
                    WHERE sb.user_id = p_user_id
                      AND sb.benchmark_date >= p_week_start
                      AND sb.benchmark_date < v_week_end
                )
            )
        ),
        'volume_bars', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object('day', d::DATE, 'volume_kg', COALESCE(sub.v, 0))
                ORDER BY d
            )
            FROM generate_series(p_week_start, v_week_end - 1, '1 day'::INTERVAL) d
            LEFT JOIN LATERAL (
                SELECT SUM(ws.weight_kg * ws.reps) AS v
                FROM public.workout_sessions s
                JOIN public.workout_exercises we ON we.session_id = s.id
                JOIN public.workout_sets ws ON ws.workout_exercise_id = we.id
                WHERE s.user_id = p_user_id
                  AND s.scheduled_date = d::DATE
                  AND s.status = 'completed'
                  AND ws.completed = TRUE
                  AND ws.skipped = FALSE
                  AND ws.weight_kg IS NOT NULL
                  AND ws.reps IS NOT NULL
            ) sub ON TRUE
        ), '[]'::jsonb),
        'heatmap', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object('day', d::DATE, 'has_session', sub.has_completed)
                ORDER BY d
            )
            FROM generate_series(v_heatmap_start, v_week_end - 1, '1 day'::INTERVAL) d
            LEFT JOIN LATERAL (
                SELECT EXISTS(
                    SELECT 1
                    FROM public.workout_sessions s
                    WHERE s.user_id = p_user_id
                      AND s.scheduled_date = d::DATE
                      AND s.status = 'completed'
                ) AS has_completed
            ) sub ON TRUE
        ), '[]'::jsonb)
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_dashboard_summary(UUID, DATE) TO authenticated;

COMMENT ON FUNCTION public.get_dashboard_summary(UUID, DATE) IS
'Phase 5 DASH-01/02/03: single-round-trip dashboard payload (stat_tiles, volume_bars[7], heatmap[28]) for the week starting p_week_start (Mon).';


-- ---------------------------------------------------------------------------
-- 2. get_muscle_work_7d(p_user_id) RETURNS JSONB
--    Ranked 7-day per-muscle volume list with 1.0 / 0.5 attribution.
--    Output: [{ muscle, volume_kg, sessions, rank } x up to 6] or '[]'.
--    See CONTEXT "Muscle work distribution (DASH-06)" + "Volume attribution".
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_muscle_work_7d(
    p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    -- LOCKED per CONTEXT "Volume attribution": primary=1.0, secondary=0.5.
    -- Inline CONSTANT — NOT a tunable parameter.
    SECONDARY_WEIGHT CONSTANT NUMERIC := 0.5;
    v_result JSONB;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
        RAISE EXCEPTION 'permission denied';
    END IF;

    WITH sets_7d AS (
        SELECT ws.id         AS set_id,
               ws.workout_exercise_id,
               ws.weight_kg,
               ws.reps,
               s.id           AS session_id
        FROM public.workout_sets ws
        JOIN public.workout_exercises we ON we.id = ws.workout_exercise_id
        JOIN public.workout_sessions s   ON s.id = we.session_id
        WHERE s.user_id = p_user_id
          AND ws.completed = TRUE
          AND ws.skipped = FALSE
          AND ws.weight_kg IS NOT NULL
          AND ws.reps IS NOT NULL
          AND COALESCE(ws.logged_at, s.completed_at) >= NOW() - INTERVAL '7 days'
    ),
    primary_contrib AS (
        SELECT e.muscle_group_primary::TEXT AS muscle,
               (s7.weight_kg * s7.reps * 1.0)::NUMERIC AS contribution,
               s7.session_id
        FROM sets_7d s7
        JOIN public.workout_exercises we ON we.id = s7.workout_exercise_id
        JOIN public.exercises e          ON e.id = we.exercise_id
        WHERE e.muscle_group_primary IS NOT NULL
    ),
    secondary_contrib AS (
        SELECT sec_muscle::TEXT AS muscle,
               (s7.weight_kg * s7.reps * SECONDARY_WEIGHT)::NUMERIC AS contribution,
               s7.session_id
        FROM sets_7d s7
        JOIN public.workout_exercises we ON we.id = s7.workout_exercise_id
        JOIN public.exercises e          ON e.id = we.exercise_id
        CROSS JOIN LATERAL UNNEST(COALESCE(e.muscle_groups_secondary, ARRAY[]::TEXT[])) AS sec_muscle
        WHERE sec_muscle IS NOT NULL AND sec_muscle <> ''
    ),
    all_contrib AS (
        SELECT muscle, contribution, session_id FROM primary_contrib
        UNION ALL
        SELECT muscle, contribution, session_id FROM secondary_contrib
    ),
    aggregated AS (
        SELECT muscle,
               SUM(contribution)              AS volume_kg,
               COUNT(DISTINCT session_id)     AS sessions
        FROM all_contrib
        GROUP BY muscle
    ),
    ranked AS (
        SELECT muscle, volume_kg, sessions,
               ROW_NUMBER() OVER (ORDER BY volume_kg DESC, muscle ASC) AS rnk
        FROM aggregated
    )
    SELECT jsonb_agg(
        jsonb_build_object(
            'muscle',    muscle,
            'volume_kg', ROUND(volume_kg::NUMERIC, 1),
            'sessions',  sessions,
            'rank',      rnk
        )
        ORDER BY rnk
    )
    INTO v_result
    FROM ranked
    WHERE rnk <= 6;

    RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_muscle_work_7d(UUID) TO authenticated;

COMMENT ON FUNCTION public.get_muscle_work_7d(UUID) IS
'Phase 5 DASH-06: top-6 muscles by 7-day volume with locked 1.0/0.5 primary/secondary attribution. NOT tunable per CONTEXT "Volume attribution".';


-- ---------------------------------------------------------------------------
-- 3. get_weekly_streak(p_user_id) RETURNS JSONB
--    Weekly-completion streak per CONTEXT "Streak model".
--    Output: { weeks, current_week_progress, required }.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_weekly_streak(
    p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_required              INT;
    v_current_week_start    DATE;
    v_current_week_progress INT := 0;
    v_weeks                 INT := 0;
    v_week                  DATE;
    v_count                 INT;
    v_iter                  INT := 0;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
        RAISE EXCEPTION 'permission denied';
    END IF;

    SELECT training_frequency INTO v_required
    FROM public.user_profiles
    WHERE user_id = p_user_id;

    IF v_required IS NULL OR v_required < 1 THEN
        v_required := 4;
    END IF;

    -- ISO week start (Mon) for today
    v_current_week_start := date_trunc('week', CURRENT_DATE)::DATE;

    -- Current (partial) week progress — does NOT break the streak.
    SELECT COUNT(*) INTO v_current_week_progress
    FROM public.workout_sessions
    WHERE user_id = p_user_id
      AND status = 'completed'
      AND date_trunc('week', completed_at AT TIME ZONE 'UTC')::DATE = v_current_week_start;

    -- Walk backwards from the most recently COMPLETED week (i.e. last week).
    v_week := v_current_week_start - INTERVAL '7 days';
    LOOP
        v_iter := v_iter + 1;
        EXIT WHEN v_iter > 52;  -- safety cap

        SELECT COUNT(*) INTO v_count
        FROM public.workout_sessions
        WHERE user_id = p_user_id
          AND status = 'completed'
          AND date_trunc('week', completed_at AT TIME ZONE 'UTC')::DATE = v_week;

        IF v_count >= v_required THEN
            v_weeks := v_weeks + 1;
            v_week  := v_week - INTERVAL '7 days';
        ELSE
            EXIT;
        END IF;
    END LOOP;

    -- If current week already meets threshold, it counts too.
    IF v_current_week_progress >= v_required THEN
        v_weeks := v_weeks + 1;
    END IF;

    RETURN jsonb_build_object(
        'weeks',                 v_weeks,
        'current_week_progress', v_current_week_progress,
        'required',              v_required
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_weekly_streak(UUID) TO authenticated;

COMMENT ON FUNCTION public.get_weekly_streak(UUID) IS
'Phase 5 STREAK-01: consecutive ISO weeks meeting user_profiles.training_frequency. Current partial week never breaks streak. See CONTEXT "Streak model".';


-- ---------------------------------------------------------------------------
-- 4. reschedule_session(p_session_id, p_new_date) RETURNS VOID
--    Guarded UPDATE of workout_sessions.scheduled_date.
--    Rejects: session not found, cross-user, or status='completed'.
--    Preserves status='scheduled' so weekly-streak accounting is unaffected
--    (CAL-03 + RESEARCH RQ6 risk note).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reschedule_session(
    p_session_id UUID,
    p_new_date   DATE
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_status TEXT;
    v_user   UUID;
BEGIN
    SELECT status, user_id
      INTO v_status, v_user
    FROM public.workout_sessions
    WHERE id = p_session_id;

    IF v_user IS NULL THEN
        RAISE EXCEPTION 'session % not found', p_session_id;
    END IF;

    IF auth.uid() IS NOT NULL AND auth.uid() <> v_user THEN
        RAISE EXCEPTION 'permission denied';
    END IF;

    IF v_status = 'completed' THEN
        RAISE EXCEPTION 'cannot reschedule completed session';
    END IF;

    UPDATE public.workout_sessions
       SET scheduled_date = p_new_date
     WHERE id = p_session_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.reschedule_session(UUID, DATE) TO authenticated;

COMMENT ON FUNCTION public.reschedule_session(UUID, DATE) IS
'Phase 5 CAL-03: move a scheduled session to a new date. Rejects completed sessions. Preserves status=scheduled so the weekly-completion streak is not affected.';
