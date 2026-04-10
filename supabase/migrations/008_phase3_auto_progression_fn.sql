-- Migration 008 - RPE-based auto-progression recommendation.

CREATE OR REPLACE FUNCTION public.get_recommended_weight(
    p_user_id UUID,
    p_exercise_id UUID,
    p_prescribed_kg DECIMAL
)
RETURNS TABLE (
    recommended_kg DECIMAL,
    rule_applied TEXT,
    last_3_rpes DECIMAL[],
    source TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_rpes DECIMAL[];
    v_avg DECIMAL;
    v_last_weight DECIMAL;
BEGIN
    SELECT array_agg(sessions_agg.avg_rpe ORDER BY sessions_agg.completed_at DESC)
    INTO v_rpes
    FROM (
        SELECT ws.id, ws.completed_at, AVG(s.rpe) AS avg_rpe
        FROM public.workout_sessions ws
        JOIN public.workout_exercises we ON we.session_id = ws.id
        JOIN public.workout_sets s ON s.workout_exercise_id = we.id
        WHERE ws.user_id = p_user_id
          AND we.exercise_id = p_exercise_id
          AND ws.status = 'completed'
          AND s.completed = TRUE
          AND s.skipped = FALSE
          AND s.set_type = 'working'
          AND s.rpe IS NOT NULL
        GROUP BY ws.id, ws.completed_at
        ORDER BY ws.completed_at DESC
        LIMIT 3
    ) sessions_agg;

    IF v_rpes IS NULL OR array_length(v_rpes, 1) < 3 THEN
        RETURN QUERY SELECT p_prescribed_kg, 'insufficient_history'::TEXT, v_rpes, 'prescribed'::TEXT;
        RETURN;
    END IF;

    SELECT MAX(s.weight_kg)
    INTO v_last_weight
    FROM public.workout_sessions ws
    JOIN public.workout_exercises we ON we.session_id = ws.id
    JOIN public.workout_sets s ON s.workout_exercise_id = we.id
    WHERE ws.user_id = p_user_id
      AND we.exercise_id = p_exercise_id
      AND ws.status = 'completed'
      AND s.completed = TRUE
      AND s.skipped = FALSE
      AND s.set_type = 'working'
      AND ws.completed_at = (
          SELECT MAX(ws2.completed_at)
          FROM public.workout_sessions ws2
          JOIN public.workout_exercises we2 ON we2.session_id = ws2.id
          JOIN public.workout_sets s2 ON s2.workout_exercise_id = we2.id
          WHERE ws2.user_id = p_user_id
            AND we2.exercise_id = p_exercise_id
            AND ws2.status = 'completed'
            AND s2.completed = TRUE
            AND s2.skipped = FALSE
            AND s2.set_type = 'working'
      );

    v_avg := (v_rpes[1] + v_rpes[2] + v_rpes[3]) / 3.0;

    IF v_avg <= 7 THEN
        RETURN QUERY SELECT (v_last_weight + 2.5)::DECIMAL, 'avg_rpe_le_7_plus_2_5'::TEXT, v_rpes, 'progression'::TEXT;
    ELSIF v_avg > 8.5 THEN
        RETURN QUERY SELECT GREATEST(v_last_weight - 2.5, 0)::DECIMAL, 'avg_rpe_gt_8_5_minus_2_5'::TEXT, v_rpes, 'progression'::TEXT;
    ELSE
        RETURN QUERY SELECT v_last_weight::DECIMAL, 'avg_rpe_in_band_hold'::TEXT, v_rpes, 'progression'::TEXT;
    END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_recommended_weight(UUID, UUID, DECIMAL) TO authenticated;
