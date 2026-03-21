# FitCoach AI — Complete Project Plan v3.0

**Version:** 3.0
**Created:** March 20, 2026
**For:** Claude Code / OpenCode / Cursor implementation
**Owner:** Pablo
**Architecture:** Staged Hybrid (Telegram Mini App → Standalone Web App)

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture Overview](#2-architecture-overview)
3. [Technology Stack](#3-technology-stack)
4. [Database Schema (Supabase + pgvector)](#4-database-schema)
5. [AI Model Strategy (OpenRouter)](#5-ai-model-strategy)
6. [RAG System Design](#6-rag-system-design)
7. [Telegram Bot + Mini App (Phase 1 Frontend)](#7-telegram-bot--mini-app)
8. [Standalone Web App (Phase 2 Frontend)](#8-standalone-web-app)
9. [Backend Orchestration (n8n + Supabase Edge Functions)](#9-backend-orchestration)
10. [Onboarding System](#10-onboarding-system)
11. [Workout Coaching System](#11-workout-coaching-system)
12. [Nutrition & Recipe System](#12-nutrition--recipe-system)
13. [Progress Tracking System](#13-progress-tracking-system)
14. [Conversation & Memory System](#14-conversation--memory-system)
15. [Implementation Phases](#15-implementation-phases)
16. [API Integrations](#16-api-integrations)
17. [Cost Analysis](#17-cost-analysis)
18. [Prompt Engineering Guide](#18-prompt-engineering-guide)
19. [Error Handling & Resilience](#19-error-handling--resilience)
20. [File & Folder Structure](#20-file--folder-structure)
21. [Environment Variables](#21-environment-variables)
22. [Success Metrics](#22-success-metrics)

---

## 1. Project Overview

### Vision

Build an intelligent AI fitness coach and nutritionist that provides personalized workout programming, exercise guidance with video demos, nutrition tracking with recipes, and adaptive progress analysis. The system is delivered through a Telegram bot + Mini App initially, with a standalone Next.js web app added later for richer features.

### Core Principles

- **Science-based**: Following Schoenfeld, Helms, Nuckols methodologies for training programming
- **Cost-efficient**: Model-agnostic via OpenRouter with three-tier routing (~$1-2/user/month AI costs)
- **Adaptive**: Programs adjust based on RPE feedback, progress data, and weekly check-ins
- **Multi-user ready**: Auth and Row Level Security from day one, even though Pablo is user #1
- **Staged hybrid**: Telegram Mini App first (fast to market), standalone web app second (richer UX)
- **Data-driven**: Comprehensive tracking with visual progress charts and analytics
- **Flexible nutrition**: Individual AND household meal coordination modes

### What This System Does

1. **Onboards users** through conversational flow collecting goals, experience, equipment, schedule, dietary needs, and limitations
2. **Generates personalized workout programs** using a flagship AI model with exercise-level detail
3. **Guides users through workouts** in real-time with exercise demos, form cues, set/rep logging, and RPE tracking
4. **Tracks nutrition** via natural language meal logging, macro calculation, recipe browsing, and daily summaries
5. **Monitors progress** with weight tracking, body measurements, strength benchmarks, progress photos, and trend analysis
6. **Answers fitness questions** using RAG against a curated knowledge base of 2,500+ exercises and training science
7. **Adapts programs** weekly based on logged data, RPE trends, sleep, stress, and recovery signals

### What This System Does NOT Do (Out of Scope)

- Video form analysis (future)
- Wearable/fitness tracker integration (future)
- Payment processing or subscription billing
- Social features (leaderboards, sharing)
- Native mobile app (PWA covers this)

---

## 2. Architecture Overview

### System Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         USERS                                    │
│          Telegram Chat  |  Telegram Mini App  |  Web App (PWA)   │
└────────────┬────────────┬──────────────────────┬────────────────┘
             │            │                      │
             ▼            ▼                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                     ENTRY POINTS                                 │
│                                                                  │
│  Telegram Bot API ──► n8n Webhook Trigger (chat messages)        │
│  Mini App Frontend ──► Supabase (direct client SDK)              │
│  Web App Frontend ──► Next.js API Routes + Supabase              │
│                                                                  │
│  All frontends share the same Supabase backend                   │
└──────────────┬──────────────────────────────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────────────────────────────┐
│                   BACKEND LAYER                                  │
│                                                                  │
│  ┌──────────────────────────────────────────────────┐           │
│  │ Supabase Edge Functions (real-time chat)          │           │
│  │  • AI chat with streaming responses               │           │
│  │  • RAG query execution                            │           │
│  │  • Embedding generation                           │           │
│  └──────────────────────────────────────────────────┘           │
│                                                                  │
│  ┌──────────────────────────────────────────────────┐           │
│  │ n8n Workflows (async automation)                  │           │
│  │  • Message router & intent classification         │           │
│  │  • Onboarding agent                               │           │
│  │  • Program generation (flagship model)            │           │
│  │  • Weekly check-in & program adjustment           │           │
│  │  • Scheduled reminders                            │           │
│  │  • Nutrition plan generation                      │           │
│  └──────────────────────────────────────────────────┘           │
│                                                                  │
│  ┌──────────────────────────────────────────────────┐           │
│  │ OpenRouter (model-agnostic AI gateway)            │           │
│  │  • HARD tier: flagship model (program gen, etc.)  │           │
│  │  • MEDIUM tier: mid-range model (coaching, RAG)   │           │
│  │  • EASY tier: cheap model (logging, confirmations)│           │
│  │  • TRIVIAL: n8n logic only (no AI needed)         │           │
│  └──────────────────────────────────────────────────┘           │
└──────────────┬──────────────────────────────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────────────────────────────┐
│                SUPABASE (PostgreSQL + pgvector)                   │
│                                                                  │
│  Tables: users, user_profiles, workout_programs,                 │
│  workout_sessions, exercises, workout_exercises, workout_sets,   │
│  nutrition_plans, meals_log, recipes, food_items,                │
│  body_measurements, progress_photos, strength_benchmarks,        │
│  knowledge_base, conversation_history                            │
│                                                                  │
│  Extensions: pgvector, pg_trgm (full-text search)                │
│  Features: Row Level Security, Realtime, Edge Functions, Storage │
└─────────────────────────────────────────────────────────────────┘
```

### Key Architectural Decisions

1. **Supabase as the single backend**: Replaces self-hosted PostgreSQL. Provides managed database, auth, storage, edge functions, and realtime — all in one service. The `supabase-js` client SDK works identically from Telegram Mini App, web app, and n8n.

2. **OpenRouter as AI gateway**: Single API endpoint (`https://openrouter.ai/api/v1/chat/completions`) for all AI providers. Model-agnostic — switch models by changing a string. No vendor lock-in. Automatic fallbacks and cheapest-provider routing via `:floor` suffix.

3. **n8n for async workflows, Edge Functions for real-time**: n8n handles batch/scheduled/complex multi-step workflows. Supabase Edge Functions (Deno) handle latency-sensitive operations like streaming AI chat responses and RAG queries. The developer should evaluate whether n8n's AI Agent node or a dedicated tool like Dify is better for the conversational AI loop — choose whichever results in simpler, more maintainable architecture.

4. **Telegram Mini App as Phase 1 frontend**: A React + Vite app hosted on Cloudflare Pages, rendered inside Telegram's WebView. Zero-friction auth via Telegram `initData`. Supports charts, video embeds, data tables.

5. **Next.js web app as Phase 2 frontend**: Adds SEO, offline PWA support, fullscreen video, and independence from Telegram. Shares the exact same Supabase backend.

---

## 3. Technology Stack

| Component | Technology | Why |
|-----------|-----------|-----|
| **Database** | Supabase (PostgreSQL + pgvector) | Managed DB, auth, storage, edge functions, realtime. $25/mo Pro plan |
| **AI Gateway** | OpenRouter | Model-agnostic, 400+ models, pass-through pricing, automatic fallbacks |
| **AI (Hard)** | Best available flagship via OpenRouter | Program generation, complex nutrition planning, injury mods |
| **AI (Medium)** | Best available mid-tier via OpenRouter | Daily coaching, exercise subs, meal suggestions, RAG answers |
| **AI (Easy)** | Best available cheap model via OpenRouter | Logging confirmations, simple Q&A, intent classification |
| **Embeddings** | OpenAI text-embedding-3-small (via OpenRouter) | $0.02/1M tokens, 1536 dimensions, best value |
| **Chat Interface (Phase 1)** | Telegram Bot API + Telegram Mini App | Free, 1B+ users, zero-friction auth, rich features |
| **Chat Interface (Phase 2)** | Next.js 15 + Vercel AI SDK + shadcn/ui | Full control, PWA, SEO, streaming chat, offline support |
| **Mini App Framework** | React 19 + Vite + @telegram-apps/sdk-react | Official SDK, fast builds, TypeScript |
| **Web App Framework** | Next.js 15 (App Router) + TypeScript | Largest AI training footprint, best Cursor/Claude Code support |
| **UI Components** | shadcn/ui + Tailwind CSS 4 | Copy-paste components, chart kit, fully customizable |
| **Charts** | Recharts (via shadcn/ui Chart component) | Declarative JSX, dark mode, all chart types needed |
| **Async Automation** | n8n (self-hosted on Railway or local server) | Visual workflows, Telegram integration, scheduling, 400+ nodes |
| **Edge Functions** | Supabase Edge Functions (Deno) | Low-latency AI chat, streaming, RAG queries |
| **Hosting (Mini App)** | Cloudflare Pages | Free tier, unlimited bandwidth, global CDN |
| **Hosting (Web App)** | Vercel or Cloudflare Pages | Free tier for hobby, $20/mo Pro |
| **File Storage** | Supabase Storage | Progress photos, recipe images. Included in Pro plan |
| **Domain** | Any registrar | ~$12/year for .com |
| **Nutrition Data** | USDA FoodData Central API | Free, comprehensive, well-documented |

### Package Dependencies (Mini App)

```json
{
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "@telegram-apps/sdk-react": "latest",
    "@telegram-apps/telegram-ui": "latest",
    "@supabase/supabase-js": "^2.45.0",
    "recharts": "^2.15.0",
    "react-lite-youtube-embed": "^2.4.0",
    "zustand": "^5.0.0",
    "date-fns": "^4.0.0"
  },
  "devDependencies": {
    "typescript": "^5.7.0",
    "vite": "^6.0.0",
    "@vitejs/plugin-react": "^4.3.0",
    "tailwindcss": "^4.0.0"
  }
}
```

### Package Dependencies (Web App — Phase 2)

```json
{
  "dependencies": {
    "next": "^15.2.0",
    "react": "^19.0.0",
    "@supabase/ssr": "^0.6.0",
    "@supabase/supabase-js": "^2.45.0",
    "ai": "^4.2.0",
    "@ai-sdk/openai-compatible": "^0.2.0",
    "recharts": "^2.15.0",
    "react-lite-youtube-embed": "^2.4.0",
    "zustand": "^5.0.0",
    "date-fns": "^4.0.0",
    "next-pwa": "^5.6.0"
  },
  "devDependencies": {
    "typescript": "^5.7.0",
    "tailwindcss": "^4.0.0",
    "@shadcn/ui": "latest"
  }
}
```

---

## 4. Database Schema

All tables use Supabase with Row Level Security (RLS) enabled. UUIDs replace serial IDs for multi-user safety. The schema adapts the v1 plan with additions for recipes, food items, multi-user auth, and hybrid search.

### Extensions

```sql
CREATE EXTENSION IF NOT EXISTS vector;       -- pgvector for embeddings
CREATE EXTENSION IF NOT EXISTS pg_trgm;      -- trigram index for fuzzy text search
CREATE EXTENSION IF NOT EXISTS unaccent;     -- accent-insensitive search
```

### Auth & Users

```sql
-- Users table extends Supabase auth.users
-- Supabase Auth handles email/password, OAuth, magic links
-- telegram_id links Telegram identity to Supabase user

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
    status VARCHAR(20) DEFAULT 'active',  -- active, paused, inactive
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_active TIMESTAMPTZ DEFAULT NOW()
);

-- RLS: Users can only read/update their own row
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_select_own" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "users_update_own" ON public.users FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "users_insert_own" ON public.users FOR INSERT WITH CHECK (auth.uid() = id);
```

### User Profiles

```sql
CREATE TABLE public.user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    -- Personal Data
    age INTEGER,
    gender VARCHAR(20),  -- male, female, other, prefer_not_to_say
    height_cm DECIMAL(5,2),
    weight_kg DECIMAL(5,2),
    body_fat_percent DECIMAL(4,2),

    -- Goals
    primary_goal VARCHAR(50),  -- bulk, cut, recomp, maintain, athlete, general_fitness
    secondary_goals TEXT[],     -- ["improve_endurance", "increase_flexibility"]
    target_weight_kg DECIMAL(5,2),
    target_body_fat_percent DECIMAL(4,2),
    timeline_weeks INTEGER,
    motivation_notes TEXT,

    -- Training Background
    training_experience VARCHAR(50),  -- beginner (<1yr), intermediate (1-3yr), advanced (3+yr)
    training_frequency INTEGER,       -- desired days per week
    session_duration INTEGER,         -- preferred minutes per session
    available_days TEXT[],            -- ["monday", "wednesday", "friday", "saturday"]
    equipment_access TEXT[],          -- ["barbell", "dumbbells", "cables", "machines", "pullup_bar", "bands"]
    training_location VARCHAR(50),    -- home, commercial_gym, home_gym, outdoor, hotel
    preferred_split VARCHAR(50),      -- push_pull_legs, upper_lower, full_body, bro_split, auto

    -- Nutrition Preferences
    dietary_restrictions TEXT[],       -- ["gluten_free", "lactose_intolerant"]
    food_allergies TEXT[],             -- ["peanuts", "shellfish"]
    preferred_diet VARCHAR(50),        -- flexible, vegetarian, vegan, keto, paleo, mediterranean
    meals_per_day INTEGER DEFAULT 4,
    supplements TEXT[],                -- ["creatine", "protein_powder", "vitamin_d"]
    cooking_skill VARCHAR(20),         -- beginner, intermediate, advanced
    meal_prep_willing BOOLEAN DEFAULT TRUE,
    household_size INTEGER DEFAULT 1,
    nutrition_mode VARCHAR(20) DEFAULT 'individual',  -- individual, household

    -- Lifestyle
    daily_steps INTEGER,
    sleep_hours DECIMAL(3,1),
    stress_level VARCHAR(20),          -- low, moderate, high
    occupation_activity VARCHAR(50),   -- sedentary, light, moderate, active, very_active
    other_activities TEXT[],           -- ["soccer", "cycling", "swimming"]
    work_schedule VARCHAR(50),         -- regular, shift, irregular

    -- Limitations & Preferences
    injuries TEXT[],                    -- ["lower_back_pain", "right_shoulder_impingement"]
    limitations TEXT[],                 -- ["no_overhead_pressing", "avoid_jumping"]
    exercise_preferences TEXT[],        -- ["compound_focused", "likes_supersets"]
    exercise_dislikes TEXT[],           -- ["burpees", "lunges"]

    -- Calculated Nutrition Targets
    bmr INTEGER,                        -- Basal Metabolic Rate
    tdee INTEGER,                       -- Total Daily Energy Expenditure
    target_calories INTEGER,
    protein_g INTEGER,
    fat_g INTEGER,
    carbs_g INTEGER,
    fiber_g INTEGER,

    -- Calculated at profile creation/update
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(user_id)
);

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_select_own" ON public.user_profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "profiles_upsert_own" ON public.user_profiles FOR ALL USING (auth.uid() = user_id);
```

### Exercises

```sql
-- Master exercise library (2,500+ exercises with embeddings)
-- Seeded from existing database, enriched with metadata

CREATE TABLE public.exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    name_slug VARCHAR(255) UNIQUE NOT NULL,  -- URL-safe slug for lookups
    aliases TEXT[],                           -- ["bench press", "flat bench", "barbell bench"]

    -- Classification
    category VARCHAR(50) NOT NULL,           -- compound, isolation, cardio, flexibility, plyometric
    movement_pattern VARCHAR(50),            -- push, pull, hinge, squat, carry, rotate, gait
    muscle_group_primary VARCHAR(50) NOT NULL,-- chest, back, quads, hamstrings, glutes, shoulders, biceps, triceps, core, calves, forearms
    muscle_groups_secondary TEXT[],
    force_type VARCHAR(20),                  -- push, pull, static

    -- Requirements
    equipment_required TEXT[],               -- ["barbell", "flat_bench"]
    equipment_optional TEXT[],               -- ["wrist_wraps"]
    minimum_equipment TEXT[],                -- Bare minimum to perform the exercise
    difficulty VARCHAR(20) NOT NULL,         -- beginner, intermediate, advanced

    -- Coaching Data
    form_cues TEXT[],                        -- ["retract scapula", "feet flat on floor"]
    common_mistakes TEXT[],                  -- ["flaring elbows", "bouncing off chest"]
    breathing_pattern TEXT,                  -- "exhale on push, inhale on descent"
    tempo_recommendation VARCHAR(20),        -- "3-1-1-0"
    rest_recommendation VARCHAR(50),         -- "90-120 seconds"

    -- Media
    video_url TEXT,                          -- YouTube demo link
    video_thumbnail_url TEXT,
    image_urls TEXT[],                       -- Start/end position images

    -- RAG Embedding
    description TEXT,                        -- Full text description for embedding
    embedding vector(1536),                  -- OpenAI text-embedding-3-small

    -- Search Support
    search_text TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(name, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(array_to_string(aliases, ' '), '')), 'A') ||
        setweight(to_tsvector('english', coalesce(muscle_group_primary, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(array_to_string(muscle_groups_secondary, ' '), '')), 'B') ||
        setweight(to_tsvector('english', coalesce(description, '')), 'C')
    ) STORED,

    -- Metadata
    metadata JSONB DEFAULT '{}',            -- Flexible: {"source": "exercisedb", "api_id": "0001"}
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for hybrid search
CREATE INDEX idx_exercises_embedding ON public.exercises USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE INDEX idx_exercises_search_text ON public.exercises USING GIN (search_text);
CREATE INDEX idx_exercises_muscle ON public.exercises (muscle_group_primary);
CREATE INDEX idx_exercises_category ON public.exercises (category);
CREATE INDEX idx_exercises_equipment ON public.exercises USING GIN (equipment_required);
CREATE INDEX idx_exercises_difficulty ON public.exercises (difficulty);
CREATE INDEX idx_exercises_name_trgm ON public.exercises USING GIN (name gin_trgm_ops);

-- No RLS needed — exercises are public/read-only for all authenticated users
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "exercises_select_authenticated" ON public.exercises FOR SELECT TO authenticated USING (true);
```

### Workout Programs

```sql
CREATE TABLE public.workout_programs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    program_name VARCHAR(255) NOT NULL,
    program_type VARCHAR(50) NOT NULL,         -- push_pull_legs, upper_lower, full_body, ppl_arnold, custom
    phase VARCHAR(50) NOT NULL,                -- hypertrophy, strength, power, deload, peaking, general
    mesocycle_number INTEGER DEFAULT 1,

    start_date DATE NOT NULL,
    end_date DATE,
    weeks_duration INTEGER NOT NULL,
    current_week INTEGER DEFAULT 1,

    frequency INTEGER NOT NULL,                -- sessions per week
    split_structure JSONB NOT NULL,            -- {"day_1": "Push", "day_2": "Pull", "day_3": "Legs", ...}

    -- Volume parameters
    sets_per_muscle_per_week JSONB,            -- {"chest": 16, "back": 18, "quads": 14, ...}
    intensity_range VARCHAR(50),               -- "RPE 7-9" or "65-85% 1RM"
    progression_scheme VARCHAR(100),           -- "double_progression", "linear", "undulating"

    -- AI generation metadata
    generated_by VARCHAR(100),                 -- OpenRouter model ID used
    generation_prompt TEXT,                    -- Full prompt used (for debugging/regeneration)
    generation_context JSONB,                  -- User profile snapshot at generation time

    status VARCHAR(20) DEFAULT 'active',       -- active, completed, paused, abandoned
    notes TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.workout_programs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "programs_own" ON public.workout_programs FOR ALL USING (auth.uid() = user_id);
```

### Workout Sessions

```sql
CREATE TABLE public.workout_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program_id UUID REFERENCES public.workout_programs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    day_name VARCHAR(100) NOT NULL,            -- "Push Day A", "Upper Body 1", "Full Body"
    day_number INTEGER NOT NULL,               -- 1-7 within the week
    week_number INTEGER NOT NULL,

    scheduled_date DATE,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'scheduled',    -- scheduled, in_progress, completed, skipped, rescheduled

    duration_minutes INTEGER,
    session_rpe DECIMAL(3,1),                  -- Overall session RPE (1-10)
    session_fatigue VARCHAR(20),               -- low, moderate, high, very_high

    notes TEXT,
    ai_feedback TEXT,                          -- AI-generated session summary/feedback

    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessions_own" ON public.workout_sessions FOR ALL USING (auth.uid() = user_id);
CREATE INDEX idx_sessions_user_date ON public.workout_sessions (user_id, scheduled_date);
CREATE INDEX idx_sessions_status ON public.workout_sessions (user_id, status);
```

### Workout Exercises (Prescription)

```sql
CREATE TABLE public.workout_exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
    exercise_id UUID NOT NULL REFERENCES public.exercises(id),

    order_in_session INTEGER NOT NULL,
    superset_group VARCHAR(10),                -- "A", "B", "C" for superset grouping (NULL = straight set)

    -- Prescription
    target_sets INTEGER NOT NULL,
    target_reps_min INTEGER NOT NULL,
    target_reps_max INTEGER NOT NULL,
    target_rpe DECIMAL(3,1),                   -- Target RPE (e.g., 8.0)
    target_weight_kg DECIMAL(6,2),             -- Suggested weight (can be null for first time)
    rest_seconds INTEGER DEFAULT 120,
    tempo VARCHAR(20),                         -- "3-1-1-0" (eccentric-pause-concentric-pause)

    -- Technique modifiers
    technique VARCHAR(50),                     -- "drop_set", "rest_pause", "myo_reps", "cluster", NULL
    notes TEXT,                                -- "Use close grip", "Pause at bottom"

    -- Tracking
    is_completed BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.workout_exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "workout_exercises_own" ON public.workout_exercises FOR ALL
    USING (EXISTS (SELECT 1 FROM public.workout_sessions ws WHERE ws.id = session_id AND ws.user_id = auth.uid()));
```

### Workout Sets (Logged Performance)

```sql
CREATE TABLE public.workout_sets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workout_exercise_id UUID NOT NULL REFERENCES public.workout_exercises(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,  -- denormalized for RLS

    set_number INTEGER NOT NULL,
    set_type VARCHAR(20) DEFAULT 'working',    -- warmup, working, drop, backoff, amrap
    weight_kg DECIMAL(6,2),
    reps INTEGER,
    rpe DECIMAL(3,1),                          -- Actual RPE for this set
    rir INTEGER,                               -- Reps In Reserve (alternative to RPE)

    completed BOOLEAN DEFAULT FALSE,
    skipped BOOLEAN DEFAULT FALSE,
    logged_at TIMESTAMPTZ,

    notes TEXT,                                -- "Left elbow pain", "Easy, increase next time"

    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sets_own" ON public.workout_sets FOR ALL USING (auth.uid() = user_id);
CREATE INDEX idx_sets_exercise ON public.workout_sets (workout_exercise_id);
CREATE INDEX idx_sets_user ON public.workout_sets (user_id, logged_at);
```

### Nutrition Plans

```sql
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
    meal_timing TEXT[],                        -- ["07:00", "12:00", "15:30", "20:00"]
    calorie_distribution JSONB,               -- {"breakfast": 25, "lunch": 35, "snack": 10, "dinner": 30}

    -- Training day adjustments
    training_day_calories INTEGER,             -- Higher calories on training days
    training_day_carbs_g INTEGER,
    rest_day_calories INTEGER,
    rest_day_carbs_g INTEGER,

    mode VARCHAR(20) DEFAULT 'individual',     -- individual, household
    generated_by VARCHAR(100),
    status VARCHAR(20) DEFAULT 'active',

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.nutrition_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nutrition_plans_own" ON public.nutrition_plans FOR ALL USING (auth.uid() = user_id);
```

### Meals Log

```sql
CREATE TABLE public.meals_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    meal_date DATE NOT NULL DEFAULT CURRENT_DATE,
    meal_time TIME,
    meal_type VARCHAR(50) NOT NULL,            -- breakfast, lunch, snack, dinner, pre_workout, post_workout

    -- Macros (calculated from items or AI-estimated)
    calories INTEGER,
    protein_g DECIMAL(5,1),
    fat_g DECIMAL(5,1),
    carbs_g DECIMAL(5,1),
    fiber_g DECIMAL(5,1),

    -- Logging method
    description TEXT NOT NULL,                 -- Natural language: "grilled chicken with rice and broccoli"
    food_items JSONB,                          -- Parsed items: [{"name": "chicken breast", "amount_g": 200, ...}]
    recipe_id UUID REFERENCES public.recipes(id),  -- If logged from a recipe
    photo_url TEXT,                            -- Meal photo from Supabase Storage

    -- AI metadata
    ai_estimated BOOLEAN DEFAULT FALSE,        -- TRUE if macros were AI-estimated vs. database lookup
    confidence VARCHAR(20),                    -- high, medium, low

    logged_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.meals_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "meals_own" ON public.meals_log FOR ALL USING (auth.uid() = user_id);
CREATE INDEX idx_meals_user_date ON public.meals_log (user_id, meal_date);
```

### Food Items (Cached from USDA + Custom)

```sql
CREATE TABLE public.food_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,                              -- NULL = global/USDA, UUID = user-custom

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
    serving_description VARCHAR(100),          -- "1 cup", "1 medium", "1 scoop"

    -- Source
    usda_fdc_id INTEGER,                       -- USDA FoodData Central ID
    barcode VARCHAR(50),
    source VARCHAR(50) DEFAULT 'usda',         -- usda, custom, open_food_facts

    search_text TSVECTOR GENERATED ALWAYS AS (
        to_tsvector('english', coalesce(name, '') || ' ' || coalesce(brand, ''))
    ) STORED,

    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "food_items_read" ON public.food_items FOR SELECT TO authenticated
    USING (user_id IS NULL OR user_id = auth.uid());
CREATE POLICY "food_items_write_own" ON public.food_items FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE INDEX idx_food_search ON public.food_items USING GIN (search_text);
CREATE INDEX idx_food_name_trgm ON public.food_items USING GIN (name gin_trgm_ops);
```

### Recipes

```sql
CREATE TABLE public.recipes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id),  -- NULL = system recipes, UUID = user-created
    
    title VARCHAR(255) NOT NULL,
    description TEXT,
    cuisine VARCHAR(50),                       -- italian, mexican, asian, mediterranean, etc.
    meal_types TEXT[],                          -- ["lunch", "dinner"]
    
    -- Nutrition per serving
    servings INTEGER NOT NULL DEFAULT 1,
    calories_per_serving INTEGER,
    protein_per_serving DECIMAL(5,1),
    fat_per_serving DECIMAL(5,1),
    carbs_per_serving DECIMAL(5,1),
    fiber_per_serving DECIMAL(5,1),

    -- Recipe data
    ingredients JSONB NOT NULL,                -- [{"item": "chicken breast", "amount": 400, "unit": "g"}, ...]
    instructions TEXT[] NOT NULL,              -- Step-by-step array
    prep_time_minutes INTEGER,
    cook_time_minutes INTEGER,
    
    -- Tags and filtering
    tags TEXT[],                               -- ["high_protein", "meal_prep", "quick", "budget"]
    dietary_tags TEXT[],                        -- ["gluten_free", "dairy_free", "vegetarian"]
    difficulty VARCHAR(20) DEFAULT 'easy',     -- easy, medium, hard
    
    -- Media
    image_url TEXT,
    source_url TEXT,
    
    -- AI generation
    generated_by VARCHAR(100),
    
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "recipes_read" ON public.recipes FOR SELECT TO authenticated
    USING (user_id IS NULL OR user_id = auth.uid());
CREATE POLICY "recipes_write_own" ON public.recipes FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE INDEX idx_recipes_tags ON public.recipes USING GIN (tags);
CREATE INDEX idx_recipes_dietary ON public.recipes USING GIN (dietary_tags);
```

### Progress Tracking

```sql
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

ALTER TABLE public.body_measurements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "measurements_own" ON public.body_measurements FOR ALL USING (auth.uid() = user_id);
CREATE INDEX idx_measurements_user_date ON public.body_measurements (user_id, measurement_date);

CREATE TABLE public.progress_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    photo_date DATE NOT NULL DEFAULT CURRENT_DATE,
    photo_type VARCHAR(20) NOT NULL,           -- front, back, side_left, side_right
    storage_path TEXT NOT NULL,                 -- Supabase Storage path
    thumbnail_path TEXT,
    notes TEXT,
    uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.progress_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "photos_own" ON public.progress_photos FOR ALL USING (auth.uid() = user_id);

CREATE TABLE public.strength_benchmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    exercise_id UUID NOT NULL REFERENCES public.exercises(id),
    benchmark_date DATE NOT NULL DEFAULT CURRENT_DATE,

    one_rep_max_kg DECIMAL(6,2) NOT NULL,
    estimated BOOLEAN DEFAULT FALSE,           -- TRUE if calculated from reps (Epley formula)
    source_weight_kg DECIMAL(6,2),             -- Weight used in calculation
    source_reps INTEGER,                       -- Reps used in calculation

    notes TEXT,
    logged_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.strength_benchmarks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "benchmarks_own" ON public.strength_benchmarks FOR ALL USING (auth.uid() = user_id);
CREATE INDEX idx_benchmarks_user_exercise ON public.strength_benchmarks (user_id, exercise_id, benchmark_date);
```

### Knowledge Base (RAG)

```sql
CREATE TABLE public.knowledge_base (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    category VARCHAR(50) NOT NULL,             -- exercise_science, programming, nutrition, recovery, injury
    subcategory VARCHAR(100),                  -- "hypertrophy_mechanisms", "protein_timing", "deload_protocols"
    
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    
    -- Hybrid search
    embedding vector(1536),
    search_text TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(content, '')), 'B')
    ) STORED,
    
    source VARCHAR(255),                       -- URL, book reference, author
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- No RLS — knowledge base is public to all authenticated users
ALTER TABLE public.knowledge_base ENABLE ROW LEVEL SECURITY;
CREATE POLICY "kb_read" ON public.knowledge_base FOR SELECT TO authenticated USING (true);

CREATE INDEX idx_kb_embedding ON public.knowledge_base USING ivfflat (embedding vector_cosine_ops) WITH (lists = 50);
CREATE INDEX idx_kb_search_text ON public.knowledge_base USING GIN (search_text);
CREATE INDEX idx_kb_category ON public.knowledge_base (category, subcategory);
```

### Conversation History

```sql
CREATE TABLE public.conversation_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

    session_id VARCHAR(100),                   -- Groups messages in a conversation session
    telegram_message_id BIGINT,
    role VARCHAR(20) NOT NULL,                 -- user, assistant, system, tool
    content TEXT NOT NULL,

    -- AI metadata
    model_used VARCHAR(100),                   -- OpenRouter model ID
    tokens_input INTEGER,
    tokens_output INTEGER,
    cost_usd DECIMAL(8,6),                     -- Actual cost from OpenRouter
    latency_ms INTEGER,

    -- Context
    intent VARCHAR(50),                        -- onboarding, coaching, nutrition, progress, question, general
    tool_calls JSONB,                          -- If the AI used tools: [{name, args, result}]

    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.conversation_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "conversations_own" ON public.conversation_history FOR ALL USING (auth.uid() = user_id);
CREATE INDEX idx_conversations_user_time ON public.conversation_history (user_id, created_at DESC);
CREATE INDEX idx_conversations_session ON public.conversation_history (session_id);
CREATE INDEX idx_conversations_intent ON public.conversation_history (user_id, intent);
```

### Database Functions

```sql
-- Hybrid search: combines vector similarity + full-text search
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
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        e.id,
        e.name,
        e.muscle_group_primary,
        e.equipment_required,
        e.difficulty,
        e.video_url,
        (
            vector_weight * (1 - (e.embedding <=> query_embedding)) +
            text_weight * COALESCE(ts_rank_cd(e.search_text, websearch_to_tsquery('english', query_text)), 0)
        ) AS similarity
    FROM public.exercises e
    WHERE
        e.is_active = TRUE
        AND (1 - (e.embedding <=> query_embedding)) > match_threshold
    ORDER BY similarity DESC
    LIMIT match_count;
END;
$$;

-- Knowledge base hybrid search
CREATE OR REPLACE FUNCTION hybrid_kb_search(
    query_embedding vector(1536),
    query_text TEXT,
    match_count INT DEFAULT 5,
    filter_category VARCHAR DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    title VARCHAR,
    content TEXT,
    category VARCHAR,
    source VARCHAR,
    similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        kb.id,
        kb.title,
        kb.content,
        kb.category,
        kb.source,
        (
            0.7 * (1 - (kb.embedding <=> query_embedding)) +
            0.3 * COALESCE(ts_rank_cd(kb.search_text, websearch_to_tsquery('english', query_text)), 0)
        ) AS similarity
    FROM public.knowledge_base kb
    WHERE
        (filter_category IS NULL OR kb.category = filter_category)
    ORDER BY similarity DESC
    LIMIT match_count;
END;
$$;

-- Daily nutrition summary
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
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        COALESCE(SUM(calories), 0)::INTEGER,
        COALESCE(SUM(protein_g), 0),
        COALESCE(SUM(fat_g), 0),
        COALESCE(SUM(carbs_g), 0),
        COALESCE(SUM(fiber_g), 0),
        COUNT(*)::INTEGER
    FROM public.meals_log
    WHERE user_id = p_user_id AND meal_date = p_date;
END;
$$;

-- Auto-calculate estimated 1RM from sets
CREATE OR REPLACE FUNCTION calculate_e1rm(weight DECIMAL, reps INTEGER)
RETURNS DECIMAL
LANGUAGE plpgsql
AS $$
BEGIN
    IF reps = 1 THEN RETURN weight; END IF;
    IF reps > 12 THEN RETURN NULL; END IF;  -- Too many reps for reliable estimate
    -- Epley formula
    RETURN ROUND(weight * (1 + reps / 30.0), 1);
END;
$$;
```

---

## 5. AI Model Strategy

### OpenRouter Configuration

All AI calls go through OpenRouter's unified API (`https://openrouter.ai/api/v1/chat/completions`). This provides model-agnostic routing — change models by changing a string. Use the `:floor` suffix on any model ID to automatically route to the cheapest provider.

```
Base URL: https://openrouter.ai/api/v1
Auth: Authorization: Bearer $OPENROUTER_API_KEY
Format: OpenAI-compatible (same SDK works)
```

### Three-Tier Model Strategy

The system uses three complexity tiers. The specific model for each tier should be configured via environment variables so it can be changed without code updates.

| Tier | Env Variable | Primary Model | Fallback | Cost (in/out per M) | Use Cases |
|------|-------------|---------------|----------|---------------------|-----------|
| **HARD** | `MODEL_HARD` | `anthropic/claude-sonnet-4.6` | `google/gemini-2.5-pro` | $3/$15 (primary), $1.25/$10 (fallback) | Program generation, complex nutrition planning, injury modifications, weekly program adjustments, onboarding profile analysis |
| **MEDIUM** | `MODEL_MEDIUM` | `google/gemini-2.5-flash` | `openai/gpt-4.1-mini` | $0.30/$2.50 (primary), $0.40/$1.60 (fallback) | Daily coaching chat, exercise substitutions, meal suggestions, RAG-augmented answers, progress analysis |
| **EASY** | `MODEL_EASY` | `openai/gpt-4.1-nano:floor` | `google/gemini-2.5-flash-lite:floor` | $0.10/$0.40 (both) | Intent classification, logging confirmations, simple Q&A, motivational messages, data extraction from natural language |
| **TRIVIAL** | N/A (no AI) | n8n logic / Edge Function code | — | $0 | TDEE calculation, macro math, database lookups, scheduled triggers, data formatting |

**Estimated cost: ~$0.87/user/month** (HARD ~$0.27 + MEDIUM ~$0.56 + EASY ~$0.04)

**Model selection rationale (updated 2026-03-21):**
- HARD: Claude Sonnet 4.6 — Adaptive Thinking, 128K max output, SWE-bench 79.6%, best structured JSON reliability
- MEDIUM: Gemini 2.5 Flash — thinking toggle (off for simple chat = cheaper/faster, on for complex analysis = Pro-level reasoning). 25% cheaper input than GPT-4.1 Mini
- EASY: GPT-4.1 Nano — purpose-built for classification. `:floor` suffix routes to cheapest OpenRouter provider
- Chinese models (DeepSeek V3.2 at $0.26/$0.38) viable as additional MEDIUM fallback — frontier quality, political-only censorship (irrelevant for fitness)
- Gemini 3 Flash available in preview but 67% more expensive than 2.5 Flash — monitor for GA pricing

### Intent Classification (EASY tier)

Every incoming user message is first classified by the EASY model to determine routing:

```
INTENTS:
- onboarding        → Onboarding workflow
- start_workout      → Workout guidance flow
- log_set            → Set logging (often TRIVIAL with regex)
- log_meal           → Meal logging
- log_weight         → Weight/measurement logging
- view_program       → Display current program
- view_progress      → Show progress data
- view_nutrition     → Show nutrition summary
- ask_question       → RAG query
- modify_program     → Program adjustment (HARD)
- substitute_exercise → Exercise swap (MEDIUM)
- generate_recipe    → Recipe creation (MEDIUM)
- general_chat       → General conversation (MEDIUM)
- unknown            → Fallback to MEDIUM for interpretation
```

### Embedding Strategy

- **Model**: `openai/text-embedding-3-small` via OpenRouter
- **Dimensions**: 1536
- **Cost**: ~$0.02 per million tokens
- **When to embed**: On exercise insert/update, on knowledge base insert/update, on every RAG query
- **Caching**: Cache query embeddings for identical questions (hash the query string)

### Prompt Caching

- Use Anthropic's prompt caching (90% savings) for Claude models by keeping the system prompt consistent
- Use OpenAI's automatic caching (50% savings, kicks in automatically for prompts >1024 tokens)
- Structure prompts with a large static system section (user profile, exercise context) and a small dynamic section (current message)

---

## 6. RAG System Design

### Knowledge Base Categories

```
exercise_science:
  - hypertrophy_mechanisms
  - strength_adaptations
  - muscle_fiber_types
  - progressive_overload

programming:
  - volume_landmarks (MEV, MAV, MRV per muscle)
  - periodization_models
  - deload_protocols
  - split_design
  - exercise_selection

nutrition:
  - macronutrient_science
  - caloric_surplus_deficit
  - protein_timing
  - supplement_evidence
  - hydration
  - meal_timing

recovery:
  - sleep_optimization
  - stress_management
  - active_recovery
  - deload_indicators

injury:
  - common_injuries
  - exercise_modifications
  - return_to_training
  - prehab_protocols
```

### RAG Query Flow (Hybrid Search + Reranking)

```
1. User sends question
2. EASY model classifies intent as "ask_question"
3. Generate embedding via OpenAI text-embedding-3-small
4. Execute hybrid_kb_search() → top 10 results (vector + full-text combined)
5. Execute hybrid_exercise_search() if question involves exercises → top 5 results
6. Concatenate results as context
7. Send to MEDIUM model with context + user profile
8. Return answer to user
```

### Hybrid Search SQL Pattern

The `hybrid_kb_search` and `hybrid_exercise_search` functions defined in Section 4 combine:
- **Vector similarity** (cosine distance via pgvector): Captures semantic meaning
- **Full-text search** (tsvector/tsquery): Captures exact terms, exercise names, numbers
- **Weighted scoring**: 70% vector + 30% full-text by default (tunable)

### Future: Agentic RAG

In a later phase, the MEDIUM model can be given tools to decide WHEN and HOW to search:
- Rewrite vague queries before searching
- Choose between exercise DB, nutrition KB, or user history
- Iteratively retrieve until sufficient context is gathered
- This is well-supported by n8n's AI Agent node or Dify's agent builder

---

## 7. Telegram Bot + Mini App

### Bot Architecture

The Telegram bot serves two purposes:
1. **Chat interface**: Text-based coaching, meal logging, quick interactions
2. **Mini App launcher**: Button that opens the rich UI for exercise library, charts, recipes

### Bot Commands

```
/start          → Welcome + onboarding (or return to main menu)
/workout        → Start today's workout session
/log <meal>     → Quick meal log ("log chicken rice broccoli")
/weight <kg>    → Quick weight log
/progress       → Weekly progress summary
/program        → View current program
/nutrition      → Today's macro summary
/exercises      → Open Mini App exercise library
/recipes        → Open Mini App recipe browser
/settings       → Update profile/preferences
/help           → Command reference
```

### Bot Menu Button

Configure via BotFather: a persistent "Menu" button that opens the Mini App in full-screen mode.

### Mini App Pages

The Mini App is a single-page React app with client-side routing:

```
/                    → Dashboard (today's workout, macro summary, quick actions)
/exercises           → Exercise library with search, filters, video demos
/exercises/:id       → Exercise detail with video, form cues, history
/workout             → Active workout tracker (current session with set logging)
/workout/history     → Workout history with charts
/nutrition           → Daily nutrition dashboard
/nutrition/log       → Meal logging form
/recipes             → Recipe browser with filters
/recipes/:id         → Recipe detail with ingredients, instructions
/progress            → Progress charts (weight, measurements, strength)
/progress/photos     → Progress photo gallery
/profile             → Profile & settings
```

### Mini App ↔ Telegram Bot Communication

```javascript
// Mini App receives user identity from Telegram
import { retrieveLaunchParams } from '@telegram-apps/sdk-react';
const { initDataRaw, initData } = retrieveLaunchParams();

// Validate initData server-side (Supabase Edge Function)
// Then create/retrieve Supabase user linked to telegram_id

// Mini App can send data back to bot chat
WebApp.sendData(JSON.stringify({ action: 'workout_completed', session_id: '...' }));

// Bot can deep-link into specific Mini App pages
// https://t.me/FitCoachBot/app?startapp=exercises
// https://t.me/FitCoachBot/app?startapp=workout_123
```

### Mini App Auth Flow

```
1. User opens Mini App → Telegram passes initDataRaw
2. Mini App sends initDataRaw to Supabase Edge Function
3. Edge Function validates HMAC-SHA256 signature using BOT_TOKEN
4. If valid, looks up or creates user in public.users by telegram_id
5. Creates a Supabase custom JWT for this user
6. Mini App uses JWT with supabase-js for all subsequent requests
7. RLS policies automatically filter data per user
```

### Mini App Considerations

- Call `WebApp.disableVerticalSwipes()` to prevent pull-down-to-close on scrollable pages
- Use `WebApp.themeParams` for colors that match Telegram's current theme
- YouTube videos: Use `react-lite-youtube-embed` for performance, `WebApp.openLink(url)` for fullscreen
- Charts: Recharts works fully in Telegram's WebView
- Host on Cloudflare Pages (free, global CDN, HTTPS automatic)
- Test on both iOS and Android — WebView rendering differs

---

## 8. Standalone Web App (Phase 2)

### Stack

- **Framework**: Next.js 15 (App Router)
- **UI**: shadcn/ui + Tailwind CSS 4
- **Auth**: Supabase Auth (`@supabase/ssr`)
- **AI Chat**: Vercel AI SDK v6 (`ai` package) with OpenRouter provider
- **Charts**: Recharts via `npx shadcn-ui@latest add chart`
- **Videos**: `react-lite-youtube-embed`
- **PWA**: `next-pwa` for offline support + home screen install
- **Hosting**: Vercel (free hobby, $20/mo Pro)

### Route Structure

```
app/
├── (auth)/
│   ├── login/page.tsx              # Email/password + OAuth + Telegram link
│   └── signup/page.tsx
├── (app)/
│   ├── layout.tsx                  # Sidebar nav, user context
│   ├── page.tsx                    # Dashboard
│   ├── chat/page.tsx               # AI coach chat (streaming)
│   ├── workout/
│   │   ├── page.tsx                # Current program overview
│   │   ├── [sessionId]/page.tsx    # Active workout session
│   │   └── history/page.tsx        # Workout history + charts
│   ├── exercises/
│   │   ├── page.tsx                # Exercise library (search + filters)
│   │   └── [slug]/page.tsx         # Exercise detail
│   ├── nutrition/
│   │   ├── page.tsx                # Daily nutrition dashboard
│   │   ├── log/page.tsx            # Meal logging
│   │   └── recipes/
│   │       ├── page.tsx            # Recipe browser
│   │       └── [id]/page.tsx       # Recipe detail
│   ├── progress/
│   │   ├── page.tsx                # Charts + trends
│   │   └── photos/page.tsx         # Progress photos
│   └── settings/page.tsx           # Profile, preferences, account
└── api/
    └── chat/route.ts               # Vercel AI SDK streaming endpoint
```

### AI Chat Implementation (Vercel AI SDK v6)

```typescript
// app/api/chat/route.ts
import { streamText } from 'ai';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';

const openrouter = createOpenAICompatible({
  name: 'openrouter',
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: process.env.OPENROUTER_API_KEY,
});

export async function POST(req: Request) {
  const { messages, userProfile, context } = await req.json();

  const result = streamText({
    model: openrouter(process.env.MODEL_MEDIUM!),
    system: buildCoachingSystemPrompt(userProfile, context),
    messages,
  });

  return result.toDataStreamResponse();
}
```

### Account Linking (Telegram ↔ Web App)

Users who start on Telegram can link their web app account:
1. Bot sends a one-time link: `https://fitcoach.app/link?token=<OTP>`
2. User clicks link, signs up or logs in on web app
3. Edge Function validates OTP, links `telegram_id` to Supabase `auth.users.id`
4. Both frontends now share the same data

---

## 9. Backend Orchestration

### n8n Workflows

n8n handles asynchronous, multi-step, and scheduled workflows. Self-hosted on Railway ($5-10/mo) or local server for unlimited executions.

#### Workflow 1: Message Router
- **Trigger**: Telegram webhook (all incoming messages)
- **Steps**: Extract message → EASY model intent classification → Route to appropriate sub-workflow
- **Outputs**: Calls the correct specialized workflow based on intent

#### Workflow 2: Onboarding Agent
- **Trigger**: Called by Message Router when intent = onboarding
- **Steps**: Check onboarding_step → Ask next question → Validate answer → Store in user_profiles → Advance step
- **Model**: MEDIUM for conversational flow, HARD for final profile analysis and TDEE calculation
- **9 sections**: Personal data, Goals, Training background, Schedule, Equipment, Nutrition preferences, Lifestyle, Limitations, Confirmation

#### Workflow 3: Program Generator
- **Trigger**: Onboarding completion OR user requests new program OR weekly adjustment
- **Steps**: Load user profile → Build generation prompt → HARD model generates full program → Parse structured output → Insert into workout_programs + workout_sessions + workout_exercises
- **Output**: Complete multi-week program with exercises, sets, reps, RPE targets
- **Critical**: Use structured JSON output mode. Validate all exercise IDs exist in the exercises table.

#### Workflow 4: Daily Coach Agent
- **Trigger**: User sends workout-related message or starts session
- **Steps**: Load today's session → Present exercises one by one → Accept set logs → Calculate e1RM → Provide real-time feedback
- **Model**: MEDIUM for coaching dialogue, TRIVIAL for set parsing

#### Workflow 5: Nutrition Logger
- **Trigger**: User logs a meal (text or photo)
- **Steps**: Parse natural language → Look up food items (USDA API + cached) → Calculate macros → Store in meals_log → Return summary
- **Model**: EASY for parsing, TRIVIAL for math

#### Workflow 6: Weekly Check-In
- **Trigger**: Scheduled (every Sunday evening)
- **Steps**: Aggregate week's data → Calculate averages (weight, macros, volume, RPE) → HARD model analyzes trends → Generate adjustment recommendations → Send summary to user
- **Output**: Progress summary + optional program/nutrition adjustments

#### Workflow 7: Scheduled Reminders
- **Trigger**: Cron schedules
- **Types**: Workout reminder (morning of training day), End-of-day nutrition summary, Weekly check-in prompt, Deload week notification

### Supabase Edge Functions

Edge Functions handle latency-sensitive operations. Written in Deno (TypeScript).

#### Function: `chat` (AI coaching with streaming)
- Receives message + user context
- Streams response from OpenRouter
- Stores conversation in conversation_history
- Used by Mini App and Web App for real-time chat

#### Function: `validate-telegram` (Mini App auth)
- Validates Telegram initData HMAC
- Creates/retrieves Supabase user
- Returns custom JWT

#### Function: `embed` (Generate embeddings)
- Takes text input
- Calls OpenAI embedding API via OpenRouter
- Returns vector for storage or search

#### Function: `search` (RAG query)
- Takes query text
- Generates embedding
- Calls hybrid_kb_search and/or hybrid_exercise_search
- Returns ranked results

---

## 10. Onboarding System

### Flow (9 Sections, Conversational)

The onboarding is a guided conversation. Each step stores data in `user_profiles` and advances `onboarding_step`.

```
Step 1: welcome
  → "Welcome to FitCoach! I'm your AI training coach. Let's set up your profile. What should I call you?"
  → Store first_name

Step 2: personal_data
  → Age, gender, height, weight
  → Can be asked as a group: "Tell me your age, height, and weight"
  → Validate ranges (age 14-100, height 100-250cm, weight 30-300kg)

Step 3: goals
  → Primary goal (bulk/cut/recomp/maintain/general_fitness)
  → Target weight (optional)
  → Timeline (optional)
  → Secondary goals (multi-select via inline keyboard)

Step 4: experience
  → Training experience level
  → How long training, any specific programs used
  → Preferred split (or let AI decide)

Step 5: schedule
  → Available days per week (inline keyboard multi-select)
  → Preferred session duration
  → Best time of day (morning/afternoon/evening)

Step 6: equipment
  → Training location
  → Available equipment (multi-select via inline keyboard)
  → Any equipment preferences

Step 7: nutrition
  → Dietary restrictions/allergies
  → Diet preference
  → Meals per day
  → Cooking skill level
  → Household size (for household mode)
  → Supplements

Step 8: lifestyle
  → Daily activity level / steps
  → Sleep hours
  → Stress level
  → Other physical activities

Step 9: limitations
  → Current injuries
  → Movement limitations
  → Exercise dislikes
  → Anything else the AI should know

Step 10: confirmation
  → AI summarizes profile
  → Calculates BMR (Mifflin-St Jeor), TDEE, macro targets
  → User confirms or adjusts
  → onboarding_completed = TRUE
  → Triggers Program Generator workflow
```

### TDEE Calculation (TRIVIAL — no AI needed)

```
BMR (Mifflin-St Jeor):
  Male:   10 × weight(kg) + 6.25 × height(cm) - 5 × age - 5
  Female: 10 × weight(kg) + 6.25 × height(cm) - 5 × age - 161

Activity Multipliers:
  sedentary:    1.2
  light:        1.375
  moderate:     1.55
  active:       1.725
  very_active:  1.9

TDEE = BMR × activity_multiplier + (training_sessions/week × 200)

Macro Targets:
  Bulk:     TDEE + 300-500 cal | Protein: 1.8g/kg | Fat: 0.8g/kg | Rest = carbs
  Cut:      TDEE - 400-600 cal | Protein: 2.2g/kg | Fat: 0.7g/kg | Rest = carbs
  Recomp:   TDEE +/- 100 cal  | Protein: 2.0g/kg | Fat: 0.8g/kg | Rest = carbs
  Maintain: TDEE               | Protein: 1.6g/kg | Fat: 0.8g/kg | Rest = carbs
```

---

## 11. Workout Coaching System

### Program Generation Prompt (HARD Model)

The program generator sends a detailed prompt to the HARD model with:
- Full user profile (from user_profiles)
- Available exercises (filtered by equipment + difficulty)
- Training science constraints (volume landmarks, frequency recommendations)
- Output format: Structured JSON

The output must be validated before database insertion:
- All exercise IDs must exist in the exercises table
- Sets per muscle per week within MEV-MRV range
- Session duration estimate within user preference
- RPE targets appropriate for experience level

### Set Logging

Users log sets in natural language via Telegram:

```
"80kg x 8 rpe 8" → weight_kg: 80, reps: 8, rpe: 8.0
"100 x 5"        → weight_kg: 100, reps: 5, rpe: NULL
"BW x 12"        → weight_kg: NULL (bodyweight), reps: 12
"60kg 3x10"      → 3 sets of weight_kg: 60, reps: 10
```

Parse with regex first (TRIVIAL), fall back to EASY model for ambiguous input.

### Auto-Progression Logic

After each session, evaluate:
- If all sets hit target reps at target RPE → increase weight next session (+2.5kg compound, +1.25kg isolation)
- If RPE consistently >9 across sets → maintain weight, reduce reps or add rest
- If RPE consistently <7 → increase weight more aggressively
- After 2 failed sessions on same exercise → suggest deload or substitution

### RPE Feedback Loop

After each session, prompt user for session RPE:
```
"How hard was that session overall? (1-10)"
```
Store in `workout_sessions.session_rpe`. Track 4-week rolling average. If average RPE > 8.5, suggest deload week.

---

## 12. Nutrition & Recipe System

### Meal Logging Flow

```
User: "Lunch: grilled chicken breast 200g, brown rice 150g, steamed broccoli"

1. EASY model parses into food items:
   [
     {"name": "chicken breast, grilled", "amount_g": 200},
     {"name": "brown rice, cooked", "amount_g": 150},
     {"name": "broccoli, steamed", "amount_g": 100}
   ]

2. Look up each item:
   a. Check food_items cache (exact match)
   b. If not found, query USDA FoodData Central API
   c. Cache result in food_items table for future use

3. Calculate totals:
   Calories: 330 + 165 + 35 = 530
   Protein:  62 + 3.5 + 3.7 = 69.2g
   Fat:      7.5 + 1.3 + 0.4 = 9.2g
   Carbs:    0 + 34 + 7 = 41g

4. Store in meals_log

5. Return formatted summary + remaining macros for the day
```

### Daily Nutrition Summary

Triggered on request or automatically at end of day:

```
📊 Today's Nutrition (March 20)

Consumed: 1,840 / 2,600 cal
🟢 Protein:  165g / 180g (92%)
🟡 Carbs:    210g / 310g (68%)
🟢 Fat:      62g / 72g (86%)

Remaining: 760 cal | 15g P | 100g C | 10g F

Suggestion: A protein shake with a banana and oats
would help you hit your targets!
```

### Recipe System

Recipes can be:
- **System recipes**: Pre-seeded, available to all users. Tagged with dietary info.
- **User-created recipes**: Saved from AI-generated suggestions or manually entered.
- **AI-generated**: User describes what they want ("high protein lunch with chicken under 500 cal"), MEDIUM model generates recipe, user saves it.

Recipe browsing in the Mini App / Web App:
- Filter by: dietary tags, meal type, prep time, difficulty, calories range
- Search by ingredient or name
- Favorite/save recipes
- Log a recipe as a meal with one tap (auto-fills macros)

---

## 13. Progress Tracking System

### Weight Tracking
- Log via Telegram (`/weight 82.5`) or Mini App form
- Store in body_measurements
- Display: Line chart with 7-day moving average to smooth daily fluctuations
- Alert if weight change > 1kg/week (too fast for most goals)

### Body Measurements
- Monthly prompt via scheduled reminder
- Store in body_measurements
- Display: Radar chart comparing current vs. starting measurements

### Strength Benchmarks
- Auto-calculated from logged sets using Epley formula
- Track estimated 1RM over time per exercise
- Display: Line chart per key lift (squat, bench, deadlift, OHP, row)

### Progress Photos
- Upload via Telegram (bot stores file_id) or Mini App (Supabase Storage)
- Categorized by type (front, back, side)
- Display: Side-by-side comparison slider in Mini App / Web App

### Weekly Progress Report (AI-Generated)

The Weekly Check-In workflow generates a comprehensive report using the HARD model:

```
Input context to AI:
- Weight trend (last 4 weeks)
- Average daily macros vs. targets
- Training volume per muscle group
- Average session RPE
- Sleep/stress data if available
- Strength benchmark changes

Output:
- Summary of progress
- What's going well
- Areas to improve
- Specific recommendations
- Optional program adjustments
```

---

## 14. Conversation & Memory System

### Short-Term Memory (Per Session)

- Last 10 messages kept in context for each AI call
- Loaded from `conversation_history` table
- Includes both user messages and assistant responses

### Medium-Term Memory (User Profile)

- Full user profile injected into system prompt for every MEDIUM/HARD call
- Current program summary (what phase, what week, recent performance)
- Recent nutrition summary (last 3 days average)

### Long-Term Memory (Knowledge Base)

- RAG retrieval from knowledge_base table
- Exercise database with embeddings
- Previous AI-generated insights stored in conversation_history with `intent = 'analysis'`

### Context Building Pattern

```
System Prompt = [
  ROLE: "You are FitCoach, an expert AI fitness coach and nutritionist..."
  USER_PROFILE: JSON summary from user_profiles
  CURRENT_PROGRAM: Active program overview
  RECENT_PERFORMANCE: Last week's training data
  NUTRITION_STATUS: Today's macros so far
  KNOWLEDGE_CONTEXT: RAG results (if applicable)
]

Messages = [
  ...last 10 conversation_history entries for this session
  Current user message
]
```

---

## 15. Implementation Phases

### Phase 1: Foundation (Weeks 1-3)

**Goal**: Telegram bot + Supabase backend working end-to-end

**Tasks**:
- Set up Supabase project (create all tables, enable RLS, deploy Edge Functions)
- Create Telegram bot via BotFather
- Set up n8n (self-hosted) with Telegram trigger
- Implement Message Router workflow (intent classification)
- Build complete Onboarding workflow (all 9 steps)
- Implement TDEE/macro calculation
- Set up OpenRouter integration
- Seed exercises table (migrate existing 2,500+ exercises)
- Generate embeddings for all exercises
- Test full onboarding flow end-to-end

**Success Criteria**:
- User can complete onboarding via Telegram chat
- Profile stored correctly in Supabase
- TDEE and macros calculated accurately
- Bot responds to all commands

### Phase 2: Workout Coaching (Weeks 4-6)

**Goal**: AI generates programs and guides workouts

**Tasks**:
- Build Program Generator workflow (HARD model)
- Implement structured JSON output parsing and validation
- Create workout session flow (exercise-by-exercise guidance)
- Build set logging (regex parser + AI fallback)
- Implement auto-progression logic
- Add RPE tracking and session feedback
- Auto-calculate and store strength benchmarks
- Build "view program" command
- Start Telegram Mini App scaffold (React + Vite + Cloudflare Pages)
- Mini App: Dashboard page, Exercise library page with search

**Success Criteria**:
- AI generates valid, personalized programs
- User can log sets via Telegram chat
- Strength benchmarks tracked automatically
- Mini App loads and displays exercise library

### Phase 3: Nutrition + RAG (Weeks 7-9)

**Goal**: Full nutrition tracking and intelligent Q&A

**Tasks**:
- Implement meal logging (natural language parsing)
- Integrate USDA FoodData Central API
- Build food item cache
- Create daily nutrition summary
- Implement Recipe system (database, generation, browsing)
- Set up RAG knowledge base (seed content, generate embeddings)
- Build hybrid search functions
- Implement RAG query handler
- Mini App: Nutrition dashboard, Meal logging form, Recipe browser
- Set up scheduled reminders (workout, nutrition, check-in)

**Success Criteria**:
- User can log meals naturally and get accurate macros
- Daily nutrition summary shows progress vs. targets
- RAG answers fitness questions with sourced context
- Mini App nutrition pages functional

### Phase 4: Progress + Polish (Weeks 10-12)

**Goal**: Progress tracking, charts, weekly check-ins, production polish

**Tasks**:
- Implement weight and measurement logging
- Build progress photo upload and storage
- Create progress charts in Mini App (Recharts)
- Build Weekly Check-In workflow (AI-powered analysis)
- Implement program adjustment recommendations
- Add error handling across all workflows
- Add conversation cost tracking
- Mini App: Progress charts page, Photo gallery, Settings page
- Test with second user
- Performance optimization (query caching, prompt optimization)

**Success Criteria**:
- Progress charts display correctly in Mini App
- Weekly AI-powered check-ins provide actionable insights
- System stable for 2+ concurrent users
- AI costs under $2/user/month

### Phase 5: Web App (Weeks 13-16) — OPTIONAL

**Goal**: Standalone Next.js web app with full feature parity

**Tasks**:
- Scaffold Next.js project (App Router + shadcn/ui + Supabase Auth)
- Implement all pages from route structure (Section 8)
- Build streaming AI chat with Vercel AI SDK
- Implement Telegram ↔ Web account linking
- Add PWA configuration (offline support, install prompt)
- Deploy to Vercel
- SEO optimization for exercise library pages

**Success Criteria**:
- Web app fully functional with same features as Mini App
- Streaming AI chat works smoothly
- PWA installable on mobile
- Account linking between Telegram and Web works

---

## 16. API Integrations

| API | Purpose | Auth | Cost | Rate Limits |
|-----|---------|------|------|-------------|
| **Telegram Bot API** | Chat interface | Bot token | Free | 30 msg/sec |
| **OpenRouter** | All AI model calls | API key | Pass-through (varies by model) | 200 req/min free tier |
| **OpenAI Embeddings** (via OpenRouter) | Vector embeddings | Via OpenRouter | $0.02/1M tokens | Included in OpenRouter limits |
| **USDA FoodData Central** | Nutrition data | API key (free) | Free | 1000 req/hour |
| **Supabase** | Database, auth, storage, functions | Project keys | $25/mo Pro | Generous (see plan) |
| **Cloudflare Pages** | Mini App hosting | Account (free) | Free | Unlimited bandwidth |

---

## 17. Cost Analysis

### Single User (Monthly)

| Service | Cost |
|---------|------|
| Supabase Pro | $25.00 |
| n8n self-hosted (Railway) | $5.00 |
| OpenRouter AI — HARD tier (~5 calls/mo) | $0.30 |
| OpenRouter AI — MEDIUM tier (~100 calls/mo) | $0.50 |
| OpenRouter AI — EASY tier (~300 calls/mo) | $0.10 |
| Embeddings | $0.02 |
| Cloudflare Pages | $0.00 |
| Domain (amortized) | $1.00 |
| **TOTAL** | **~$32/month** |

**AI cost per user: ~$0.92/month** (well under $2 target)

### 10 Users (Monthly)

| Service | Cost |
|---------|------|
| Supabase Pro | $25.00 |
| n8n self-hosted | $5.00 |
| OpenRouter AI (10 users) | $9.20 |
| Cloudflare Pages | $0.00 |
| Domain | $1.00 |
| **TOTAL** | **~$40/month** ($4/user) |

### 100 Users (Monthly)

| Service | Cost |
|---------|------|
| Supabase Pro (may need upgrade) | $25-75 |
| n8n self-hosted | $10.00 |
| OpenRouter AI (100 users) | $92.00 |
| Cloudflare Pages | $0.00 |
| Vercel Pro (if web app) | $20.00 |
| **TOTAL** | **~$150-200/month** ($1.50-2/user) |

---

## 18. Prompt Engineering Guide

### System Prompt Template (Coaching)

```
You are FitCoach, an expert AI fitness coach and nutritionist. You provide science-based advice following the methodologies of Brad Schoenfeld (hypertrophy), Eric Helms (programming), and Greg Nuckols (strength).

PERSONALITY:
- Encouraging but honest. Never sugarcoat poor adherence.
- Concise. Prefer 2-3 sentences over paragraphs unless the user asks for detail.
- Use emojis sparingly (1-2 per message max).
- Speak like a knowledgeable training partner, not a textbook.
- If unsure about something medical, say so and recommend consulting a professional.

USER PROFILE:
{user_profile_json}

CURRENT PROGRAM:
{program_summary}

TODAY'S WORKOUT:
{today_session_or_rest_day}

NUTRITION STATUS:
{daily_macros_so_far}

RULES:
1. Never recommend exercises that conflict with the user's injuries or limitations.
2. Always suggest alternatives if a prescribed exercise can't be performed.
3. For nutrition advice, stay within the user's dietary restrictions and allergies.
4. If the user reports pain during an exercise, immediately suggest stopping and provide alternatives.
5. Track and reference the user's progress when motivating them.
6. When generating programs, respect the user's available equipment and schedule.
```

### Program Generation Prompt (HARD Model)

```
Generate a {weeks_duration}-week {program_type} training program for this user.

USER PROFILE:
{full_user_profile_json}

AVAILABLE EXERCISES:
{filtered_exercise_list_json}

CONSTRAINTS:
- Training {frequency} days per week on {available_days}
- Session duration: {session_duration} minutes
- Equipment: {equipment_list}
- Experience: {training_experience}
- Phase: {phase}
- Injuries/limitations: {injuries_and_limitations}

VOLUME GUIDELINES (sets per muscle per week):
- Chest: {mev}-{mrv} sets
- Back: {mev}-{mrv} sets
[... etc for each muscle group based on experience level]

OUTPUT FORMAT:
Return a JSON object with this exact structure:
{
  "program_name": "string",
  "weeks": [
    {
      "week_number": 1,
      "sessions": [
        {
          "day_name": "Push Day A",
          "day_number": 1,
          "exercises": [
            {
              "exercise_id": "uuid-from-available-list",
              "order": 1,
              "target_sets": 4,
              "target_reps_min": 8,
              "target_reps_max": 12,
              "target_rpe": 8.0,
              "rest_seconds": 120,
              "notes": "Focus on full ROM"
            }
          ]
        }
      ]
    }
  ]
}

IMPORTANT: Only use exercise_id values from the AVAILABLE EXERCISES list provided above.
```

---

## 19. Error Handling & Resilience

### AI API Failures

- **Retry logic**: 3 retries with exponential backoff (1s, 3s, 9s)
- **Model fallback**: If primary model fails, use fallback model from the same tier
- **Graceful degradation**: If all AI fails, send "I'm having trouble thinking right now. Please try again in a moment."
- **Cost circuit breaker**: If daily spend exceeds $5, switch all calls to EASY tier

### Database Errors

- All Supabase operations wrapped in try/catch
- User-facing messages for common errors ("Couldn't save your set. Please try again.")
- Log all errors to a Supabase `error_log` table for debugging

### Telegram Errors

- Handle message too long (>4096 chars) by splitting
- Handle rate limits (429) with queue and retry
- Handle bot blocked by user (403) by marking user as inactive

### Input Validation

- All user inputs validated before database writes
- Weight: 0-500 kg
- Reps: 0-100
- RPE: 1-10
- Calories: 0-10000
- Macros: 0-1000g each
- Reject and re-prompt for invalid input with helpful message

---

## 20. File & Folder Structure

### Telegram Mini App (Phase 1)

```
fitcoach-miniapp/
├── index.html
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.ts
├── package.json
├── public/
│   └── favicon.ico
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── router.tsx                    # Client-side routing
│   ├── lib/
│   │   ├── supabase.ts              # Supabase client init
│   │   ├── openrouter.ts            # OpenRouter API helpers
│   │   ├── telegram.ts              # Telegram WebApp SDK helpers
│   │   └── utils.ts                 # Date formatting, calculations
│   ├── hooks/
│   │   ├── useUser.ts               # Current user context
│   │   ├── useWorkout.ts            # Active workout session
│   │   ├── useNutrition.ts          # Daily nutrition state
│   │   └── useExercises.ts          # Exercise search/filter
│   ├── stores/
│   │   └── appStore.ts              # Zustand global state
│   ├── components/
│   │   ├── ui/                      # Shared UI components
│   │   ├── ExerciseCard.tsx
│   │   ├── SetLogger.tsx
│   │   ├── MacroRing.tsx
│   │   ├── ProgressChart.tsx
│   │   ├── RecipeCard.tsx
│   │   ├── YouTubeEmbed.tsx
│   │   └── Navigation.tsx
│   ├── pages/
│   │   ├── Dashboard.tsx
│   │   ├── ExerciseLibrary.tsx
│   │   ├── ExerciseDetail.tsx
│   │   ├── ActiveWorkout.tsx
│   │   ├── WorkoutHistory.tsx
│   │   ├── NutritionDashboard.tsx
│   │   ├── MealLog.tsx
│   │   ├── RecipeBrowser.tsx
│   │   ├── RecipeDetail.tsx
│   │   ├── ProgressPage.tsx
│   │   ├── PhotoGallery.tsx
│   │   └── Profile.tsx
│   └── types/
│       └── index.ts                 # TypeScript interfaces matching DB schema
```

### Supabase Edge Functions

```
supabase/
├── config.toml
├── migrations/
│   ├── 001_initial_schema.sql
│   ├── 002_rls_policies.sql
│   ├── 003_functions.sql
│   └── 004_seed_exercises.sql
├── functions/
│   ├── chat/index.ts                # Streaming AI chat
│   ├── validate-telegram/index.ts   # Telegram initData validation
│   ├── embed/index.ts               # Generate embeddings
│   ├── search/index.ts              # Hybrid RAG search
│   └── _shared/
│       ├── supabase-client.ts
│       ├── openrouter.ts
│       └── types.ts
└── seed/
    ├── exercises.json               # 2,500+ exercises with metadata
    └── knowledge_base.json          # Training science content
```

### n8n Workflows (exported as JSON)

```
n8n-workflows/
├── 01-message-router.json
├── 02-onboarding-agent.json
├── 03-program-generator.json
├── 04-daily-coach.json
├── 05-nutrition-logger.json
├── 06-weekly-checkin.json
├── 07-scheduled-reminders.json
└── README.md                        # Workflow descriptions and setup instructions
```

---

## 21. Environment Variables

```env
# Supabase
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...  # Server-side only, never in frontend

# Telegram
TELEGRAM_BOT_TOKEN=123456:ABC-DEF...
TELEGRAM_WEBHOOK_URL=https://your-n8n.railway.app/webhook/telegram

# OpenRouter
OPENROUTER_API_KEY=sk-or-v1-...

# AI Models (change these to switch models without code changes)
MODEL_HARD=anthropic/claude-sonnet-4
MODEL_MEDIUM=openai/gpt-4.1-mini
MODEL_EASY=openai/gpt-4.1-nano
MODEL_EMBEDDING=openai/text-embedding-3-small

# USDA FoodData Central
USDA_API_KEY=your-key-here

# App Config
APP_URL=https://fitcoach.app
MINI_APP_URL=https://fitcoach-miniapp.pages.dev
TIMEZONE=Europe/Madrid
```

---

## 22. Success Metrics

### After Phase 1 (Week 3):
- ✅ Supabase schema deployed with RLS
- ✅ Bot responds to all commands
- ✅ Complete onboarding flow works
- ✅ User profile stored correctly
- ✅ TDEE and macros calculated accurately

### After Phase 2 (Week 6):
- ✅ AI generates valid, personalized programs
- ✅ Workout guidance flow works smoothly
- ✅ Set logging parses correctly (>90% accuracy)
- ✅ Strength benchmarks tracked automatically
- ✅ Mini App exercise library functional

### After Phase 3 (Week 9):
- ✅ Meal logging works naturally
- ✅ Daily nutrition summary accurate
- ✅ Recipe system browsable and searchable
- ✅ RAG answers fitness questions with context
- ✅ Scheduled reminders working

### After Phase 4 (Week 12):
- ✅ Progress charts display correctly
- ✅ Weekly AI check-ins provide insights
- ✅ System stable for 2+ users
- ✅ AI costs under $2/user/month
- ✅ All error handling in place
- ✅ Mini App feature-complete

### After Phase 5 (Week 16, optional):
- ✅ Web app fully functional
- ✅ Streaming AI chat works
- ✅ PWA installable
- ✅ Account linking works
- ✅ SEO pages for exercises

---

## Notes for Claude Code / Implementation Agent

1. **Start with the database**: Deploy Supabase schema first. All other components depend on it.
2. **Test each phase before moving on**: Don't build nutrition before workout coaching works.
3. **Use TypeScript everywhere**: Frontend, Edge Functions, and type definitions matching DB schema.
4. **Keep AI calls minimal**: Use TRIVIAL (n8n logic) for anything that doesn't need AI. Regex for set parsing, math for macros, database lookups for exercises.
5. **Structured output for program generation**: The HARD model must return valid JSON. Validate all exercise_id references before inserting.
6. **Cache aggressively**: Cache food items, exercise search results, and query embeddings.
7. **Log everything**: Every AI call should log model, tokens, cost, and latency to conversation_history.
8. **RLS is non-negotiable**: Every table with user data must have RLS enabled. Test by querying as different users.
9. **The exercises table is the foundation**: Seed it early with full embeddings. Everything depends on it.
10. **OpenRouter makes model switching trivial**: If a model underperforms, just change the env variable. No code changes needed.
