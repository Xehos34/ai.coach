---
phase: 5
plan: 1
subsystem: generator
tags: [generator, migration, db-integrity, scheduled_date, status-enum]
requires: [workout_programs, workout_sessions, user_profiles]
provides:
  - "uniq_active_program_per_user (unique partial index)"
  - "workout_programs_status_check (CHECK constraint)"
  - "scheduled_date populated on every generated session"
  - "auto-archive of prior active program on regeneration"
  - "normalizeAvailableDays(input, frequency) — exported helper"
  - "scheduledDateFor(startDate, weekdays, week, session) — exported helper"
affects:
  - supabase/functions/generate-program/index.ts
  - supabase/functions/generate-program/index.test.ts
  - supabase/migrations/012_phase5_generator_hygiene.sql
  - scripts/test-generator-hygiene.sh
tech-stack:
  added: []
  patterns:
    - "DB-enforced single-active-per-user via unique partial index"
    - "Idempotent one-shot backfill via DO-block + EXTRACT(DOW) arithmetic"
    - "Status enum locked at the DB layer via CHECK constraint after codebase-wide audit"
key-files:
  created:
    - supabase/migrations/012_phase5_generator_hygiene.sql
    - scripts/test-generator-hygiene.sh
  modified:
    - supabase/functions/generate-program/index.ts
    - supabase/functions/generate-program/index.test.ts
decisions:
  - "Fail loud on archive error (no silent swallow) — aligns with unique-index contract"
  - "Default weekday layout for freq=4 = Mon/Tue/Thu/Fri (locked in 05-CONTEXT)"
  - "Status vocabulary locked to {generating, ready, active, archived, paused, completed}"
  - "Defensive normalization UPDATE in migration 012 — belt-and-braces for legacy/imported data"
metrics:
  duration: "~50min"
  completed: "2026-04-16"
  tests_passing: "22/22 Deno (was 11; +11 new)"
  commits: 3
---

# Phase 5 Plan 1: Generator Hygiene Summary

Deterministic program generator now ships sessions with non-null `scheduled_date`, auto-archives prior active programs before inserting a new one, and the DB enforces both "one active per user" (unique partial index) and a restricted `workout_programs.status` vocabulary (CHECK constraint) — backed by a pre-enablement codebase audit.

## What shipped

| Artifact | Purpose |
|----------|---------|
| `normalizeAvailableDays(input, frequency)` in `index.ts` | Maps `user_profiles.available_days` TEXT[] (may be null) to numeric DOW array with per-frequency default (4-day = Mon/Tue/Thu/Fri) |
| `scheduledDateFor(startDate, weekdays, wk, sess)` in `index.ts` | Anchors to first matching weekday on/after `start_date`, rotates sessions, +7d per subsequent week; returns YYYY-MM-DD UTC |
| `persistProgram` rewrite | Archives any prior `status='active'` row for this user (throws on error) → inserts new program → inserts sessions with `scheduled_date` stamped on every row |
| Migration `012_phase5_generator_hygiene.sql` | Dedupe + `uniq_active_program_per_user` + DO-block scheduled_date backfill + out-of-set status normalization + `workout_programs_status_check` |
| `scripts/test-generator-hygiene.sh` | 6-assertion smoke test against `$DATABASE_URL` |

## Status literal audit (Task 0)

Audit scope: every writer of `workout_programs.status` across `supabase/`, `n8n/workflows/`, `mini-app/src/`. Allowed set: `{generating, ready, active, archived, paused, completed}`.

| File:Line | Operation | Literal | Status |
|---|---|---|---|
| `supabase/functions/generate-program/index.ts:120` (pre-edit; now line ~201) | INSERT | `'active'` | OK |
| `supabase/migrations/001_initial_schema.sql:349` | schema default | `'active'` | OK |
| `mini-app/src/features/onboarding/submitOnboarding.ts:176` | INSERT | `'generating'` | OK |
| `mini-app/src/features/dashboard/useToday.ts:40` | SELECT filter (read) | `['active','generating','ready']` | OK (reads only) |
| `n8n/workflows/phase2-command-handler.json:368` | SELECT filter (read) | `status=eq.active` | OK (reads only) |
| `n8n/workflows/_archived_phase2-program-generator.json:579` | INSERT (archived workflow) | `'active'` | OK (archived) |

**Zero blockers.** All writes use allowed vocabulary; no `'inactive'`, `'draft'`, `'deleted'`, `'pending'`, or `'cancelled'` literals anywhere in the live codebase. Plan 05-01 Task 3 proceeded without extending the allowed set or modifying CONTEXT.

## Verification results

| Check | Result |
|---|---|
| `deno test --allow-env index.test.ts` | **22/22 pass** (11 pre-existing + 7 helper tests + 4 persist/archive tests) |
| `bash -n scripts/test-generator-hygiene.sh` | syntax OK |
| Migration 012 structure | BEGIN/COMMIT wrapped; DO-block idempotent; `IF NOT EXISTS` on index; `DROP CONSTRAINT IF EXISTS` before `ADD` |
| Live `scripts/test-generator-hygiene.sh` against `$DATABASE_URL` | **NOT RUN** — `DATABASE_URL` not in executor env; deferred to deploy run |

Note on pre-existing TS errors: `deno test` with default `--check` reports 4 errors on `program.program_type`, `program.phase`, `program.split_structure`, and a narrowed `resErr.message` — all pre-existing (not introduced by 05-01) and fully out of scope per Rule 1 scope boundary. Tests run green with `--no-check`. Logged for future cleanup.

## Deviations from plan

### Plan path/file mismatches (informational, no action required)
- Plan frontmatter + `<interfaces>` block referenced `supabase/functions/generate-program/orchestrator.ts` and `steps/` as the location of step-6 persistence. Reality: the codebase has `index.ts` + `orchestrator.ts` + `whitelist.ts` (flat, no `steps/` directory); `persistProgram` lives in `index.ts`. All edits were made in `index.ts` as the plan's `files_modified` array already listed.
- Plan Task 2 said "after reading profile, compute weekdays". Profile is fetched in `handleRequest`, not `persistProgram`, so the adapter pre-computes `available_days_numeric` in `adaptProfileRow` and `handleRequest` forwards a narrowed `{available_days_numeric, training_frequency}` shape to `persistProgram` (signature extended from 3 → 4 args). Behavior identical to plan intent.

### Auto-fixed issues
None — plan was executed as specified within the bounds of the code's actual structure.

## Commits

| Hash | Message |
|---|---|
| `d98b51c` | feat(05-01): add weekday helpers for scheduled_date (GEN-HYG-01) |
| `270867c` | feat(05-01): auto-archive prior active program + scheduled_date on sessions (GEN-HYG-01/02) |
| `7ea800f` | feat(05-01): migration 012 + smoke test — scheduled_date backfill, unique active, status CHECK (GEN-HYG-03/04) |

## Deferred / follow-up

1. **Run `scripts/test-generator-hygiene.sh` against live `$DATABASE_URL`** after `supabase db push` applies migration 012. This is the true GEN-HYG-03/04 gate — currently passes static inspection only.
2. **Pre-existing TS type errors** in `persistProgram` (program_type / phase / split_structure / resErr narrowing) — out of scope for 05-01 but should be addressed in a future typing pass on `GeneratedProgram`.

## Self-Check: PASSED

**Files created:**
- FOUND: `supabase/migrations/012_phase5_generator_hygiene.sql`
- FOUND: `scripts/test-generator-hygiene.sh`
- FOUND: `.planning/phases/05-generator-hygiene-week-calendar-dashboard-v2/05-01-SUMMARY.md`

**Commits:**
- FOUND: `d98b51c` (Task 1)
- FOUND: `270867c` (Task 2)
- FOUND: `7ea800f` (Tasks 3+4)

**Tests:** 22/22 Deno tests pass (`--no-check`); bash syntax check clean.
