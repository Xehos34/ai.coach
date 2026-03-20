-- =============================================================================
-- Migration 001: Initial Schema
-- FitCoach AI — All 16 tables, extensions, and non-embedding indexes
-- =============================================================================
-- Order: Extensions → Tables (in FK dependency order) → Non-embedding Indexes
-- IMPORTANT: No HNSW/IVFFlat indexes here. Embedding columns are vector(1536)
--            but NULL initially. HNSW index created in 004_seed_exercises.sql
--            after data is loaded.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS vector;    -- pgvector for embeddings
CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- trigram index for fuzzy text search
CREATE EXTENSION IF NOT EXISTS unaccent;  -- accent-insensitive search

-- ---------------------------------------------------------------------------
-- 1. public.users
-- Extends auth.users. Links Telegram identity to Supabase auth.
-- Includes OTP link token columns for future web-to-Telegram account linking.
-- ---------------------------------------------------------------------------
CREATE TABLE public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    telegram_id BIGINT UNIQUE,
    telegram_username VARCHAR(255),
    first_name VARCHAR(255),
    display_name VARCHAR(255),
    avatar_url TEXT,
    timezone VARCHAR(50) DEFAULT 'Europe/Madrid',
    preferred_language VARCHAR(10) DEFAULT 'en',
    onboarding_completed BOOLEAN DEFAULT FALSE,
    onboarding_step VARCHAR(50) DEFAULT 'welcome',
    status VARCHAR(20) DEFAULT 'active',   -- active, paused, inactive

    -- OTP link token for web-to-Telegram account linking (implemented in v2)
    link_token VARCHAR(64) UNIQUE,
    link_token_expires_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_active TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 2. public.user_profiles
-- Extended profile data collected during onboarding.
-- ---------------------------------------------------------------------------
CREATE TABLE public.user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    -- Personal Data
    age INTEGER,
    gender VARCHAR(20),
    height_cm DECIMAL(5,2),
    weight_kg DECIMAL(5,2),
    body_fat_percent DECIMAL(4,2),

    -- Goals
    primary_goal VARCHAR(50),             -- bulk, cut, recomp, maintain, athlete, general_fitness
    secondary_goals TEXT[],
    target_weight_kg DECIMAL(5,2),
    target_body_fat_percent DECIMAL(4,2),
    timeline_weeks INTEGER,
    motivation_notes TEXT,

    -- Training Background
    training_experience VARCHAR(50),      -- beginner, intermediate, advanced
    training_frequency INTEGER,
    session_duration INTEGER,
    available_days TEXT[],
    equipment_access TEXT[],
    training_location VARCHAR(50),        -- home, commercial_gym, home_gym, outdoor, hotel
    preferred_split VARCHAR(50),          -- push_pull_legs, upper_lower, full_body, bro_split, auto

    -- Nutrition Preferences
    dietary_restrictions TEXT[],
    food_allergies TEXT[],
    preferred_diet VARCHAR(50),
    meals_per_day INTEGER DEFAULT 4,
    supplements TEXT[],
    cooking_skill VARCHAR(20),
    meal_prep_willing BOOLEAN DEFAULT TRUE,
    household_size INTEGER DEFAULT 1,
    nutrition_mode VARCHAR(20) DEFAULT 'individual',  -- individual, household

    -- Lifestyle
    daily_steps INTEGER,
    sleep_hours DECIMAL(3,1),
    stress_level VARCHAR(20),
    occupation_activity VARCHAR(50),
    other_activities TEXT[],
    work_schedule VARCHAR(50),

    -- Limitations & Preferences
    injuries TEXT[],
    limitations TEXT[],
    exercise_preferences TEXT[],
    exercise_dislikes TEXT[],

    -- Calculated Nutrition Targets
    bmr INTEGER,
    tdee INTEGER,
    target_calories INTEGER,
    protein_g INTEGER,
    fat_g INTEGER,
    carbs_g INTEGER,
    fiber_g INTEGER,

    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(user_id)
);

-- ---------------------------------------------------------------------------
-- 3. public.exercises
-- Master exercise library (2,500+ exercises).
-- Embedding column is vector(1536) but NO HNSW index here — created in 004.
-- ---------------------------------------------------------------------------
CREATE TABLE public.exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    name_slug VARCHAR(255) UNIQUE NOT NULL,
    aliases TEXT[],

    -- Classification
    category VARCHAR(50) NOT NULL,        -- compound, isolation, cardio, flexibility, plyometric
    movement_pattern VARCHAR(50),         -- push, pull, hinge, squat, carry, rotate, gait
    muscle_group_primary VARCHAR(50) NOT NULL,
    muscle_groups_secondary TEXT[],
    force_type VARCHAR(20),               -- push, pull, static

    -- Requirements
    equipment_required TEXT[],
    equipment_optional TEXT[],
    minimum_equipment TEXT[],
    difficulty VARCHAR(20) NOT NULL,      -- beginner, intermediate, advanced

    -- Coaching Data
    form_cues TEXT[],
    common_mistakes TEXT[],
    breathing_pattern TEXT,
    tempo_recommendation VARCHAR(20),
    rest_recommendation VARCHAR(50),

    -- Media
    video_url TEXT,                       -- NULL allowed for exercises without demos
    video_thumbnail_url TEXT,
    image_urls TEXT[],

    -- RAG Embedding (NULL until n8n batch workflow runs — HNSW index in 004)
    description TEXT,
    embedding vector(1536),

    -- Full-text search
    search_text TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(name, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(array_to_string(aliases, ' '), '')), 'A') ||
        setweight(to_tsvector('english', coalesce(muscle_group_primary, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(array_to_string(muscle_groups_secondary, ' '), '')), 'B') ||
        setweight(to_tsvector('english', coalesce(description, '')), 'C')
    ) STORED,

    metadata JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 4. public.knowledge_base
-- Training science articles for RAG retrieval.
-- Embedding column is vector(1536) but NO HNSW index here — created in 004.
-- ---------------------------------------------------------------------------
CREATE TABLE public.knowledge_base (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    category VARCHAR(50) NOT NULL,        -- exercise_science, programming, nutrition, recovery, injury
    subcategory VARCHAR(100),

    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,

    -- RAG Embedding (NULL until n8n batch workflow — HNSW index in 004)
    embedding vector(1536),

    -- Full-text search
    search_text TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(content, '')), 'B')
    ) STORED,

    source VARCHAR(255),
    metadata JSONB DEFAULT '{}',

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 5. public.food_items
-- Cached nutrition data from USDA FoodData Central + user-custom items.
-- ---------------------------------------------------------------------------
CREATE TABLE public.food_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,                         -- NULL = global/USDA, UUID = user-custom

    name VARCHAR(255) NOT NULL,
    brand VARCHAR(255),

    -- Per 100g
    calories_per_100g INTEGER,
    protein_per_100g DECIMAL(5,1),
    fat_per_100g DECIMAL(5,1),
    carbs_per_100g DECIMAL(5,1),
    fiber_per_100g DECIMAL(5,1),

    -- Common serving
    serving_size_g DECIMAL(6,1),
    serving_description VARCHAR(100),

    -- Source
    usda_fdc_id INTEGER,
    barcode VARCHAR(50),
    source VARCHAR(50) DEFAULT 'usda',    -- usda, custom, open_food_facts

    search_text TSVECTOR GENERATED ALWAYS AS (
        to_tsvector('english', coalesce(name, '') || ' ' || coalesce(brand, ''))
    ) STORED,

    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 6. public.recipes
-- System and user-created recipes. NULL user_id = system recipe.
-- ---------------------------------------------------------------------------
CREATE TABLE public.recipes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id),  -- NULL = system recipe, UUID = user-created

    title VARCHAR(255) NOT NULL,
    description TEXT,
    cuisine VARCHAR(50),
    meal_types TEXT[],

    -- Nutrition per serving
    servings INTEGER NOT NULL DEFAULT 1,
    calories_per_serving INTEGER,
    protein_per_serving DECIMAL(5,1),
    fat_per_serving DECIMAL(5,1),
    carbs_per_serving DECIMAL(5,1),
    fiber_per_serving DECIMAL(5,1),

    -- Recipe data
    ingredients JSONB NOT NULL,
    instructions TEXT[] NOT NULL,
    prep_time_minutes INTEGER,
    cook_time_minutes INTEGER,

    -- Tags
    tags TEXT[],
    dietary_tags TEXT[],
    difficulty VARCHAR(20) DEFAULT 'easy',

    -- Media
    image_url TEXT,
    source_url TEXT,
    is_public BOOLEAN DEFAULT FALSE,      -- TRUE for system recipes visible to all users

    -- AI generation
    generated_by VARCHAR(100),

    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 7. public.nutrition_plans
-- AI-generated nutrition plans per user.
-- ---------------------------------------------------------------------------
CREATE TABLE public.nutrition_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    plan_name VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,

    -- Daily Targets
    calories INTEGER NOT NULL,
    protein_g INTEGER NOT NULL,
    fat_g INTEGER NOT NULL,
    carbs_g INTEGER NOT NULL,
    fiber_g INTEGER,

    -- Structure
    meals_per_day INTEGER DEFAULT 4,
    meal_timing TEXT[],
    calorie_distribution JSONB,

    -- Training day adjustments
    training_day_calories INTEGER,
    training_day_carbs_g INTEGER,
    rest_day_calories INTEGER,
    rest_day_carbs_g INTEGER,

    mode VARCHAR(20) DEFAULT 'individual',  -- individual, household
    generated_by VARCHAR(100),
    status VARCHAR(20) DEFAULT 'active',

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 8. public.workout_programs
-- AI-generated workout programs per user.
-- ---------------------------------------------------------------------------
CREATE TABLE public.workout_programs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    program_name VARCHAR(255) NOT NULL,
    program_type VARCHAR(50) NOT NULL,
    phase VARCHAR(50) NOT NULL,           -- hypertrophy, strength, power, deload, peaking, general
    mesocycle_number INTEGER DEFAULT 1,

    start_date DATE NOT NULL,
    end_date DATE,
    weeks_duration INTEGER NOT NULL,
    current_week INTEGER DEFAULT 1,

    frequency INTEGER NOT NULL,
    split_structure JSONB NOT NULL,

    -- Volume parameters
    sets_per_muscle_per_week JSONB,
    intensity_range VARCHAR(50),
    progression_scheme VARCHAR(100),

    -- AI generation metadata
    generated_by VARCHAR(100),
    generation_prompt TEXT,
    generation_context JSONB,

    status VARCHAR(20) DEFAULT 'active',  -- active, completed, paused, abandoned
    notes TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 9. public.workout_sessions
-- Individual training sessions (scheduled or ad-hoc).
-- ---------------------------------------------------------------------------
CREATE TABLE public.workout_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program_id UUID REFERENCES public.workout_programs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    day_name VARCHAR(100) NOT NULL,
    day_number INTEGER NOT NULL,
    week_number INTEGER NOT NULL,

    scheduled_date DATE,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'scheduled',  -- scheduled, in_progress, completed, skipped, rescheduled

    duration_minutes INTEGER,
    session_rpe DECIMAL(3,1),
    session_fatigue VARCHAR(20),

    notes TEXT,
    ai_feedback TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 10. public.workout_exercises
-- Exercise prescriptions within a session (no direct user_id — joins via sessions).
-- ---------------------------------------------------------------------------
CREATE TABLE public.workout_exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
    exercise_id UUID NOT NULL REFERENCES public.exercises(id),

    order_in_session INTEGER NOT NULL,
    superset_group VARCHAR(10),

    -- Prescription
    target_sets INTEGER NOT NULL,
    target_reps_min INTEGER NOT NULL,
    target_reps_max INTEGER NOT NULL,
    target_rpe DECIMAL(3,1),
    target_weight_kg DECIMAL(6,2),
    rest_seconds INTEGER DEFAULT 120,
    tempo VARCHAR(20),

    -- Technique modifiers
    technique VARCHAR(50),
    notes TEXT,

    is_completed BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 11. public.workout_sets
-- Logged set performance. user_id is denormalized for RLS efficiency.
-- ---------------------------------------------------------------------------
CREATE TABLE public.workout_sets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workout_exercise_id UUID NOT NULL REFERENCES public.workout_exercises(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    set_number INTEGER NOT NULL,
    set_type VARCHAR(20) DEFAULT 'working',  -- warmup, working, drop, backoff, amrap
    weight_kg DECIMAL(6,2),
    reps INTEGER,
    rpe DECIMAL(3,1),
    rir INTEGER,

    completed BOOLEAN DEFAULT FALSE,
    skipped BOOLEAN DEFAULT FALSE,
    logged_at TIMESTAMPTZ,

    notes TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 12. public.meals_log
-- Daily meal tracking entries.
-- ---------------------------------------------------------------------------
CREATE TABLE public.meals_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    meal_date DATE NOT NULL DEFAULT CURRENT_DATE,
    meal_time TIME,
    meal_type VARCHAR(50) NOT NULL,       -- breakfast, lunch, snack, dinner, pre_workout, post_workout

    -- Macros
    calories INTEGER,
    protein_g DECIMAL(5,1),
    fat_g DECIMAL(5,1),
    carbs_g DECIMAL(5,1),
    fiber_g DECIMAL(5,1),

    -- Logging method
    description TEXT NOT NULL,
    food_items JSONB,
    recipe_id UUID REFERENCES public.recipes(id),
    photo_url TEXT,

    -- AI metadata
    ai_estimated BOOLEAN DEFAULT FALSE,
    confidence VARCHAR(20),

    logged_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 13. public.body_measurements
-- Weight, body fat, and circumference tracking.
-- ---------------------------------------------------------------------------
CREATE TABLE public.body_measurements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    measurement_date DATE NOT NULL DEFAULT CURRENT_DATE,

    weight_kg DECIMAL(5,2),
    body_fat_percent DECIMAL(4,2),

    -- Circumferences (cm)
    neck_cm DECIMAL(4,1),
    shoulders_cm DECIMAL(4,1),
    chest_cm DECIMAL(4,1),
    waist_cm DECIMAL(4,1),
    hips_cm DECIMAL(4,1),
    bicep_left_cm DECIMAL(4,1),
    bicep_right_cm DECIMAL(4,1),
    thigh_left_cm DECIMAL(4,1),
    thigh_right_cm DECIMAL(4,1),
    calf_left_cm DECIMAL(4,1),
    calf_right_cm DECIMAL(4,1),

    notes TEXT,
    logged_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 14. public.progress_photos
-- Progress photo storage references.
-- ---------------------------------------------------------------------------
CREATE TABLE public.progress_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    photo_date DATE NOT NULL DEFAULT CURRENT_DATE,
    photo_type VARCHAR(20) NOT NULL,      -- front, back, side_left, side_right
    storage_path TEXT NOT NULL,
    thumbnail_path TEXT,
    notes TEXT,
    uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 15. public.strength_benchmarks
-- 1RM records (measured or estimated via Epley formula).
-- ---------------------------------------------------------------------------
CREATE TABLE public.strength_benchmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    exercise_id UUID NOT NULL REFERENCES public.exercises(id),
    benchmark_date DATE NOT NULL DEFAULT CURRENT_DATE,

    one_rep_max_kg DECIMAL(6,2) NOT NULL,
    estimated BOOLEAN DEFAULT FALSE,
    source_weight_kg DECIMAL(6,2),
    source_reps INTEGER,

    notes TEXT,
    logged_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 16. public.conversation_history
-- Full conversation log with AI metadata for context + cost tracking.
-- ---------------------------------------------------------------------------
CREATE TABLE public.conversation_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    session_id VARCHAR(100),
    telegram_message_id BIGINT,
    role VARCHAR(20) NOT NULL,            -- user, assistant, system, tool
    content TEXT NOT NULL,

    -- AI metadata
    model_used VARCHAR(100),
    tokens_input INTEGER,
    tokens_output INTEGER,
    cost_usd DECIMAL(8,6),
    latency_ms INTEGER,

    -- Context
    intent VARCHAR(50),
    tool_calls JSONB,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================================
-- INDEXES (non-embedding)
-- NOTE: HNSW vector indexes for exercises.embedding and knowledge_base.embedding
--       are created in 004_seed_exercises.sql AFTER data is loaded.
-- =============================================================================

-- exercises indexes
CREATE INDEX idx_exercises_search_text ON public.exercises USING GIN (search_text);
CREATE INDEX idx_exercises_name_trgm ON public.exercises USING GIN (name gin_trgm_ops);
CREATE INDEX idx_exercises_muscle ON public.exercises (muscle_group_primary);
CREATE INDEX idx_exercises_category ON public.exercises (category);
CREATE INDEX idx_exercises_equipment ON public.exercises USING GIN (equipment_required);
CREATE INDEX idx_exercises_difficulty ON public.exercises (difficulty);

-- knowledge_base indexes
CREATE INDEX idx_kb_search_text ON public.knowledge_base USING GIN (search_text);
CREATE INDEX idx_kb_category ON public.knowledge_base (category, subcategory);

-- workout_sessions indexes
-- idx_sessions_user_date is CRITICAL for workout_exercises RLS EXISTS subquery performance (Pitfall 5)
CREATE INDEX idx_sessions_user_date ON public.workout_sessions (user_id, scheduled_date);
CREATE INDEX idx_sessions_status ON public.workout_sessions (user_id, status);

-- workout_sets indexes
CREATE INDEX idx_sets_exercise ON public.workout_sets (workout_exercise_id);
CREATE INDEX idx_sets_user ON public.workout_sets (user_id, logged_at);

-- meals_log indexes
CREATE INDEX idx_meals_user_date ON public.meals_log (user_id, meal_date);

-- food_items indexes
CREATE INDEX idx_food_search ON public.food_items USING GIN (search_text);
CREATE INDEX idx_food_name_trgm ON public.food_items USING GIN (name gin_trgm_ops);

-- recipes indexes
CREATE INDEX idx_recipes_tags ON public.recipes USING GIN (tags);
CREATE INDEX idx_recipes_dietary ON public.recipes USING GIN (dietary_tags);

-- body_measurements indexes
CREATE INDEX idx_measurements_user_date ON public.body_measurements (user_id, measurement_date);

-- strength_benchmarks indexes
CREATE INDEX idx_benchmarks_user_exercise ON public.strength_benchmarks (user_id, exercise_id, benchmark_date);

-- conversation_history indexes
CREATE INDEX idx_conversations_user_time ON public.conversation_history (user_id, created_at DESC);
CREATE INDEX idx_conversations_session ON public.conversation_history (session_id);
CREATE INDEX idx_conversations_intent ON public.conversation_history (user_id, intent);
