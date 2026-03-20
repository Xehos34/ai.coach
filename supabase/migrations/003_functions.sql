-- =============================================================================
-- Migration 003: Database Functions
-- FitCoach AI — hybrid_exercise_search, hybrid_kb_search,
--               calculate_e1rm, get_daily_nutrition
-- =============================================================================
-- NOTE: embedding columns are NULL at this point.
--       Both hybrid search functions handle NULL embeddings gracefully
--       by using OR logic so text search still works before n8n plan 06.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. hybrid_exercise_search
-- Hybrid RRF search: 70% vector similarity + 30% full-text (tsvector).
-- Handles NULL embeddings via OR logic — text search works pre-embedding.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION hybrid_exercise_search(
    query_embedding vector(1536),
    query_text TEXT,
    match_threshold FLOAT DEFAULT 0.3,
    match_count INT DEFAULT 10,
    vector_weight FLOAT DEFAULT 0.7,
    text_weight FLOAT DEFAULT 0.3
)
RETURNS TABLE (
    id UUID,
    name VARCHAR,
    muscle_group_primary VARCHAR,
    equipment_required TEXT[],
    difficulty VARCHAR,
    video_url TEXT,
    similarity FLOAT
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT e.id, e.name, e.muscle_group_primary, e.equipment_required,
           e.difficulty, e.video_url,
           (
               vector_weight * COALESCE(1 - (e.embedding <=> query_embedding), 0) +
               text_weight * COALESCE(ts_rank_cd(e.search_text, websearch_to_tsquery('english', query_text)), 0)
           ) AS similarity
    FROM public.exercises e
    WHERE e.is_active = TRUE
      AND (
          (e.embedding IS NOT NULL AND (1 - (e.embedding <=> query_embedding)) > match_threshold)
          OR ts_rank_cd(e.search_text, websearch_to_tsquery('english', query_text)) > 0
      )
    ORDER BY similarity DESC
    LIMIT match_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. hybrid_kb_search
-- Hybrid RRF search for knowledge_base: 70% vector + 30% full-text.
-- Same NULL-embedding handling as hybrid_exercise_search.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION hybrid_kb_search(
    query_embedding vector(1536),
    query_text TEXT,
    match_threshold FLOAT DEFAULT 0.3,
    match_count INT DEFAULT 5,
    vector_weight FLOAT DEFAULT 0.7,
    text_weight FLOAT DEFAULT 0.3
)
RETURNS TABLE (
    id UUID,
    title TEXT,
    content TEXT,
    category VARCHAR,
    source TEXT,
    similarity FLOAT
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT kb.id, kb.title, kb.content, kb.category, kb.source,
           (
               vector_weight * COALESCE(1 - (kb.embedding <=> query_embedding), 0) +
               text_weight * COALESCE(ts_rank_cd(kb.search_text, websearch_to_tsquery('english', query_text)), 0)
           ) AS similarity
    FROM public.knowledge_base kb
    WHERE (
        (kb.embedding IS NOT NULL AND (1 - (kb.embedding <=> query_embedding)) > match_threshold)
        OR ts_rank_cd(kb.search_text, websearch_to_tsquery('english', query_text)) > 0
    )
    ORDER BY similarity DESC
    LIMIT match_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. calculate_e1rm
-- Epley formula: estimated one-rep max from weight and reps performed.
-- IMMUTABLE — safe to use in indexes and generated columns.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION calculate_e1rm(weight FLOAT, reps INT)
RETURNS FLOAT
LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE WHEN reps = 1 THEN weight
                ELSE weight * (1 + reps::FLOAT / 30.0)
           END;
$$;

-- ---------------------------------------------------------------------------
-- 4. get_daily_nutrition
-- Aggregate macros from meals_log for a given user on a given date.
-- Returns zeros (not NULLs) for days with no logged meals.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION get_daily_nutrition(
    p_user_id UUID,
    p_date DATE DEFAULT CURRENT_DATE
)
RETURNS TABLE (
    total_calories INTEGER,
    total_protein DECIMAL,
    total_fat DECIMAL,
    total_carbs DECIMAL,
    total_fiber DECIMAL,
    meal_count INTEGER
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT
        COALESCE(SUM(ml.calories), 0)::INTEGER,
        COALESCE(SUM(ml.protein_g), 0),
        COALESCE(SUM(ml.fat_g), 0),
        COALESCE(SUM(ml.carbs_g), 0),
        COALESCE(SUM(ml.fiber_g), 0),
        COUNT(*)::INTEGER
    FROM public.meals_log ml
    WHERE ml.user_id = p_user_id
      AND ml.meal_date = p_date;
END;
$$;
