---
phase: 01-foundation
plan: 02
subsystem: database
tags: [supabase, postgresql, pgvector, rls, pg_trgm, unaccent, vector-search]

requires:
  - phase: 01-01
    provides: Project context, tech stack decisions, Supabase as backend choice

provides:
  - supabase/migrations/001_initial_schema.sql — all 16 tables with extensions and non-embedding indexes
  - supabase/migrations/002_rls_policies.sql — RLS enable + all policies for all 16 tables
  - supabase/config.toml — Supabase CLI project configuration stub
  - Two-client pattern enforced at policy level (no service_role in SQL policies)

affects:
  - 01-03 (database functions — functions reference these tables)
  - 01-04 (exercise seeding — tables must exist before INSERT; HNSW index in 004)
  - 01-05 (Telegram auth Edge Function — uses public.users table)
  - All phases — every feature depends on the schema defined here

tech-stack:
  added:
    - pgvector (vector(1536) columns on exercises and knowledge_base)
    - pg_trgm (GIN trigram index on exercises.name and food_items.name)
    - unaccent (enabled for accent-insensitive search support)
  patterns:
    - 4-file migration order: 001 schema → 002 RLS → 003 functions → 004 seed+HNSW
    - HNSW index deferred to 004_seed_exercises.sql (create after data, not before)
    - workout_exercises RLS via EXISTS subquery on workout_sessions (no direct user_id)
    - Denormalized user_id on workout_sets for RLS efficiency
    - Two-client Supabase pattern: service_role never in SQL policies (enforced by omission)

key-files:
  created:
    - supabase/migrations/001_initial_schema.sql
    - supabase/migrations/002_rls_policies.sql
    - supabase/config.toml
  modified: []

key-decisions:
  - "No HNSW/IVFFlat index in 001 — embedding columns exist as vector(1536) NULL, HNSW index created in 004 after data load"
  - "workout_exercises uses EXISTS subquery on workout_sessions for RLS (no user_id column) — requires idx_sessions_user_date for performance"
  - "users table includes link_token/link_token_expires_at for future web-to-Telegram OTP linking (v2 feature, schema support now)"
  - "exercises SELECT policy uses is_active = TRUE filter (not TO authenticated) — allows service_role reads during seeding"
  - "recipes SELECT policy uses is_public = TRUE OR user_id = auth.uid() — supports both system and user-created recipes"

patterns-established:
  - "Pattern 1: All RLS policies use auth.uid() only — no service_role references in SQL"
  - "Pattern 2: Tables without direct user_id use EXISTS subquery with indexed parent table"
  - "Pattern 3: Public read tables (exercises, knowledge_base, food_items) have ENABLE ROW LEVEL SECURITY with permissive SELECT policy"

requirements-completed: [FOUN-01, FOUN-02]

duration: 5min
completed: 2026-03-20
---

# Phase 1 Plan 2: Database Schema and RLS Policies Summary

**PostgreSQL schema for 16 tables with pgvector/pg_trgm/unaccent extensions, GENERATED TSVECTOR search columns, and complete RLS policy set enforcing user isolation via auth.uid()**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-20T21:52:45Z
- **Completed:** 2026-03-20T21:58:06Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- All 16 Supabase tables created in FK dependency order with correct column definitions, extensions, and non-embedding indexes
- RLS enabled on all 16 tables with 56 CREATE POLICY statements covering SELECT/INSERT/UPDATE/DELETE for each table
- workout_exercises RLS uses EXISTS subquery pattern (Pitfall 5) with idx_sessions_user_date for query performance
- embedding vector(1536) columns present on exercises and knowledge_base with no HNSW index (deferred to migration 004)
- users table includes telegram_id BIGINT UNIQUE and link_token OTP columns for future account linking

## Task Commits

Each task was committed atomically:

1. **Task 1: Write 001_initial_schema.sql — tables, extensions, indexes** - `83b7d14` (feat)
2. **Task 2: Write 002_rls_policies.sql — RLS enable and all policies** - `b5dfcd8` (feat)

**Plan metadata:** (docs commit — see state update)

## Files Created/Modified

- `supabase/migrations/001_initial_schema.sql` — 3 extensions, 16 CREATE TABLE statements, 16 non-embedding indexes including idx_sessions_user_date and GIN trigram indexes
- `supabase/migrations/002_rls_policies.sql` — 16 ENABLE ROW LEVEL SECURITY statements, 56 CREATE POLICY statements for all tables
- `supabase/config.toml` — Supabase CLI project configuration stub (project_id placeholder for `supabase link`)

## Decisions Made

- HNSW index omitted from 001 per plan specification — embedding columns are vector(1536) NULL until n8n batch workflow, index created in 004 after data load
- workout_exercises policy uses EXISTS subquery (not JOIN) to support Supabase RLS evaluation model
- food_items SELECT policy allows `user_id IS NULL OR user_id = auth.uid()` to support global USDA items alongside user-custom items
- recipes SELECT uses `is_public = TRUE OR user_id = auth.uid()` to support system recipes (user_id NULL, is_public TRUE) and user-owned recipes

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required for schema files. Deployment requires:
- `supabase link --project-ref <your-project-ref>` (update supabase/config.toml with actual ref)
- `supabase db push` to apply migrations 001 and 002 to cloud Supabase project

## Next Phase Readiness

- Schema is ready for 003_functions.sql (hybrid_exercise_search, hybrid_kb_search, get_daily_nutrition, calculate_e1rm)
- Tables exist for 004_seed_exercises.sql exercise data inserts and HNSW index creation
- public.users table ready for Telegram auth Edge Function (plan 01-05)
- Both migration files are ready for `supabase db push` application in lexicographic order (001 → 002)

---
*Phase: 01-foundation*
*Completed: 2026-03-20*
