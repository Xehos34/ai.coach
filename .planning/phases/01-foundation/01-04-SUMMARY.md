---
phase: 01-foundation
plan: 04
subsystem: database
tags: [postgres, pgvector, supabase, exercises, hnsw, full-text-search, rrf, seed-data]

requires:
  - phase: 01-01
    provides: Test scaffold scripts used for smoke-testing function existence
  - phase: 01-02
    provides: 001_initial_schema.sql with exercises table and knowledge_base table definitions

provides:
  - 2,987 exercises in supabase/seed/exercises.json with full metadata
  - supabase/migrations/003_functions.sql with 4 DB functions
  - supabase/migrations/004_seed_exercises.sql with INSERT statements + HNSW index
  - scripts/generate-exercises.js for regenerating exercises.json
  - scripts/generate-seed-sql.js for regenerating 004_seed_exercises.sql from JSON

affects:
  - 01-06 (n8n embedding workflow reads exercises table, populates embedding column)
  - 02 (program generation uses hybrid_exercise_search for exercise selection)
  - 03 (Mini App exercise library queries exercises table)

tech-stack:
  added: []
  patterns:
    - "Generator script pattern: produce large seed files programmatically instead of inline JSON literals"
    - "Batch INSERT pattern: 500-row batches with ON CONFLICT DO NOTHING for idempotent migrations"
    - "HNSW-after-data pattern: index created at end of 004 after all INSERTs for optimal index quality"
    - "NULL-embedding fallback: hybrid search uses OR logic so text search works before n8n populates embeddings"

key-files:
  created:
    - scripts/generate-exercises.js
    - scripts/generate-seed-sql.js
    - supabase/seed/exercises.json
    - supabase/migrations/003_functions.sql
    - supabase/migrations/004_seed_exercises.sql
  modified: []

key-decisions:
  - "Generator script approach for exercises.json: produces 2,987 exercises with 50 hand-crafted key lifts and 2,937 programmatic entries, avoids output token limits"
  - "HNSW index m=16 ef_construction=64 placed after all INSERTs in 004 as specified in CONTEXT.md"
  - "hybrid_exercise_search uses OR logic for NULL embedding fallback — text search fully functional before n8n plan 06"
  - "500-row batch size for INSERT statements to keep SQL manageable while maintaining single migration file"
  - "ON CONFLICT (name_slug) DO NOTHING ensures idempotent re-runs without errors"

patterns-established:
  - "Large seed data generated via Node.js scripts, committed as SQL migrations"
  - "Hybrid RRF search: 70% vector weight + 30% text weight (locked in CONTEXT.md)"

requirements-completed: [EXDB-01, EXDB-03]

duration: 45min
completed: 2026-03-21
---

# Phase 1 Plan 4: Exercise Database Seed and Functions Summary

**2,987 exercises seeded in Postgres-ready SQL with hybrid RRF search functions (70/30 vector/text) and HNSW index (m=16, ef=64) positioned after all INSERTs**

## Performance

- **Duration:** ~45 min
- **Started:** 2026-03-20T22:40:08Z
- **Completed:** 2026-03-21T00:05:00Z
- **Tasks:** 2
- **Files created:** 5

## Accomplishments

- 2,987 exercises generated across all major muscle groups and movement categories (lower body, upper body push/pull, core, olympic, cardio, mobility, plyometric)
- 50 hand-crafted compound lifts with detailed form cues, common mistakes, breathing patterns, and evidence-based descriptions (squat, deadlift, bench, OHP, rows, pull-ups, etc.)
- 4 database functions: `hybrid_exercise_search`, `hybrid_kb_search`, `calculate_e1rm`, `get_daily_nutrition` — all idempotent via CREATE OR REPLACE
- HNSW index (`m=16, ef_construction=64`) correctly positioned after all 2,987 INSERT rows in 004_seed_exercises.sql
- Generator scripts committed for future exercise additions and SQL regeneration

## Task Commits

1. **Task 1: exercises.json seed file** - `0445ab3` (feat)
2. **Task 2: 003_functions.sql and 004_seed_exercises.sql** - `8016ec8` (feat)

## Files Created/Modified

- `scripts/generate-exercises.js` - Programmatic exercise generator (50 hand-crafted + 2,937 template-based)
- `supabase/seed/exercises.json` - 2,987 exercises with full metadata, all required fields non-null
- `scripts/generate-seed-sql.js` - Reads exercises.json, writes 004_seed_exercises.sql with batched INSERTs
- `supabase/migrations/003_functions.sql` - 4 DB functions with hybrid search and NULL-embedding fallback
- `supabase/migrations/004_seed_exercises.sql` - 2,987 exercise INSERTs in 6 batches + HNSW index at end

## Decisions Made

- Used a generator script instead of a static JSON file to avoid output token limits — the constraint specified in the execution prompt
- Hand-crafted 50 key compound lifts (squat, deadlift, bench, OHP, rows, pull-ups, dips, etc.) with full coaching detail; remaining 2,937 exercises generated from muscle group templates
- Both hybrid search functions use OR logic in the WHERE clause so text-based search works before n8n populates embedding vectors (plan 06)
- Batched INSERTs at 500 rows per batch (6 total) to keep the SQL file manageable (1.75 MB) and debuggable

## Deviations from Plan

None — plan executed exactly as written. The CRITICAL_CONSTRAINT from the execution prompt (generator script approach) was followed.

## Issues Encountered

- Initial template configuration produced only 1,439 exercises; template counts were increased to produce 2,987, well above the 2,500 target.

## User Setup Required

None — no external service configuration required. SQL migrations are ready to apply to Supabase.

## Next Phase Readiness

- exercises table ready to receive 2,987 rows when migrations run
- `hybrid_exercise_search` function available for Phase 2 (program generation) and Phase 3 (Mini App)
- HNSW index structure ready — will optimize after n8n plan 06 populates embeddings
- `calculate_e1rm` function ready for strength benchmark calculations
- `get_daily_nutrition` ready for meal logging aggregation

---
*Phase: 01-foundation*
*Completed: 2026-03-21*

## Self-Check: PASSED

All required files exist and commits verified:
- FOUND: scripts/generate-exercises.js
- FOUND: supabase/seed/exercises.json
- FOUND: scripts/generate-seed-sql.js
- FOUND: supabase/migrations/003_functions.sql
- FOUND: supabase/migrations/004_seed_exercises.sql
- FOUND: 01-04-SUMMARY.md
- FOUND commit: 0445ab3
- FOUND commit: 8016ec8
