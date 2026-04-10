-- Migration 009 - finalize a workout session and attribute PRs.

CREATE OR REPLACE FUNCTION public.finalize_workout_session(p_session_id UUID)
RETURNS TABLE (
    exercise_id UUID,
    max_e1rm_kg DECIMAL,
    source_weight DECIMAL,
    source_reps INTEGER,
    is_new_pr BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_started TIMESTAMPTZ;
BEGIN
    SELECT user_id, started_at
    INTO v_user_id, v_started
    FROM public.workout_sessions
    WHERE id = p_session_id;

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'session % not found', p_session_id;
    END IF;

    IF auth.uid() IS NOT NULL AND auth.uid() <> v_user_id THEN
        RAISE EXCEPTION 'permission denied for session %', p_session_id;
    END IF;

    UPDATE public.workout_sessions
    SET status = 'completed',
        completed_at = NOW(),
        duration_minutes = COALESCE(
            EXTRACT(EPOCH FROM (NOW() - v_started))::INTEGER / 60,
            duration_minutes
        )
    WHERE id = p_session_id;

    RETURN QUERY
    WITH per_set AS (
        SELECT we.exercise_id,
               s.weight_kg,
               s.reps,
               public.calculate_e1rm(s.weight_kg::FLOAT, s.reps) AS e1rm
        FROM public.workout_exercises we
        JOIN public.workout_sets s ON s.workout_exercise_id = we.id
        WHERE we.session_id = p_session_id
          AND s.set_type = 'working'
          AND s.completed = TRUE
          AND s.skipped = FALSE
          AND s.weight_kg IS NOT NULL
          AND s.reps IS NOT NULL
    ),
    best_per_exercise AS (
        SELECT DISTINCT ON (exercise_id)
               exercise_id, weight_kg, reps, e1rm
        FROM per_set
        ORDER BY exercise_id, e1rm DESC
    ),
    previous_best AS (
        SELECT b.exercise_id,
               MAX(sb.one_rep_max_kg) AS previous_max
        FROM best_per_exercise b
        LEFT JOIN public.strength_benchmarks sb
          ON sb.user_id = v_user_id
         AND sb.exercise_id = b.exercise_id
        GROUP BY b.exercise_id
    ),
    inserted AS (
        INSERT INTO public.strength_benchmarks (
            user_id,
            exercise_id,
            session_id,
            benchmark_date,
            one_rep_max_kg,
            estimated,
            source_weight_kg,
            source_reps,
            logged_at
        )
        SELECT v_user_id,
               b.exercise_id,
               p_session_id,
               CURRENT_DATE,
               b.e1rm::DECIMAL(6,2),
               TRUE,
               b.weight_kg,
               b.reps,
               NOW()
        FROM best_per_exercise b
        RETURNING exercise_id, one_rep_max_kg, source_weight_kg, source_reps
    )
    SELECT i.exercise_id,
           i.one_rep_max_kg::DECIMAL,
           i.source_weight_kg::DECIMAL,
           i.source_reps,
           i.one_rep_max_kg > COALESCE(pb.previous_max, 0)
    FROM inserted i
    JOIN previous_best pb ON pb.exercise_id = i.exercise_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.finalize_workout_session(UUID) TO authenticated;
