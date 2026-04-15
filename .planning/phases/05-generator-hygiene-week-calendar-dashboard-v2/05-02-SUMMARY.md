---
phase: 5
plan: 2
subsystem: supabase
tags: [sql, rpc, dashboard, streak, reschedule]
requirements: [DASH-01, DASH-02, DASH-03, DASH-06, CAL-03, STREAK-01]
requires: [workout_sessions, workout_sets, workout_exercises, exercises, strength_benchmarks, user_profiles]
provides: [get_dashboard_summary, get_muscle_work_7d, get_weekly_streak, reschedule_session]
affects: []
tech-stack:
  added: []
  patterns: [SECURITY DEFINER + auth.uid() cross-user guard, LATERAL subqueries for zero-fill, plpgsql CONSTANT for locked weights]
key-files:
  created:
    - supabase/migrations/013_phase5_dashboard_rpcs.sql
    - scripts/test-dashboard-rpcs.sh
  modified:
    - .planning/phases/05-generator-hygiene-week-calendar-dashboard-v2/05-02-PLAN.md
decisions:
  - Inline SECONDARY_WEIGHT CONSTANT := 0.5 (NOT a tunable parameter) per CONTEXT "Volume attribution"
  - reschedule_session preserves status='scheduled' (does NOT set 'rescheduled') per CONTEXT CAL-03 + RESEARCH RQ6 risk note
  - Streak uses date_trunc('week', completed_at AT TIME ZONE 'UTC') for ISO-week (Mon-start) bucketing
  - Default training_frequency when null := 4
metrics:
  tasks: 4
  files_created: 2
  files_modified: 1
  commits: 2
  completed: 2026-04-16
---

# Phase 5 Plan 2: Dashboard SQL Surface Summary

**One-liner:** Migration 013 delivers four SECURITY DEFINER RPCs (`get_dashboard_summary`, `get_muscle_work_7d`, `get_weekly_streak`, `reschedule_session`) that centralize all Dashboard v2 aggregations in Postgres with locked 1.0/0.5 muscle attribution and the weekly-completion streak model.

## What Was Built

### `get_dashboard_summary(p_user_id UUID, p_week_start DATE) RETURNS JSONB`
Single round-trip payload for the dashboard hero area.

- **stat_tiles** — `{ workouts_count, total_volume_kg, new_prs_count }` scoped to `[p_week_start, p_week_start+7)`
  - `workouts_count`: completed sessions in the week
  - `total_volume_kg`: SUM(`weight_kg * reps`) from completed+non-skipped sets in completed sessions that week (guards NULLs)
  - `new_prs_count`: `strength_benchmarks` rows with `benchmark_date` in the week
- **volume_bars** — 7 rows `[{ day, volume_kg } × 7]`, zero-filled via `generate_series` + `LEFT JOIN LATERAL`
- **heatmap** — 28 rows `[{ day, has_session } × 28]` from `p_week_start - 21` through `p_week_start + 6`; `has_session` is EXISTS on completed sessions for that date

### `get_muscle_work_7d(p_user_id UUID) RETURNS JSONB`
Top-6 muscles by 7-day volume with the **locked 1.0 / 0.5 attribution**.

- `SECONDARY_WEIGHT CONSTANT NUMERIC := 0.5` declared inside the function body (per plan verification: "source contains literal `SECONDARY_WEIGHT CONSTANT NUMERIC := 0.5`").
- `sets_7d` CTE filters `completed=true AND skipped=false AND weight_kg IS NOT NULL AND reps IS NOT NULL AND COALESCE(logged_at, completed_at) >= NOW() - INTERVAL '7 days'`.
- `primary_contrib`: `weight_kg * reps * 1.0` grouped by `exercises.muscle_group_primary`.
- `secondary_contrib`: `weight_kg * reps * SECONDARY_WEIGHT`, `UNNEST(muscle_groups_secondary)` with NULL/empty-string safety.
- UNION ALL → aggregate → `ROW_NUMBER() OVER (ORDER BY volume_kg DESC, muscle ASC)` → LIMIT 6.
- Returns `[]` when no data. Explicitly **no** RPE / PB-ratio / tunable weighting (deferred per CONTEXT).

### `get_weekly_streak(p_user_id UUID) RETURNS JSONB`
Weekly-completion streak replacing the day-consecutive model (`useStreak.ts` rewrite lands in 05-05).

- Reads `user_profiles.training_frequency` (default 4 if NULL/<1).
- Bucket: `date_trunc('week', completed_at AT TIME ZONE 'UTC')::DATE` (ISO Mon-start).
- Walks backwards from **last week** in a plpgsql LOOP capped at 52 iterations; adds 1 per consecutive week where `COUNT >= required`; stops on the first sub-threshold or gap week.
- Current week is counted only if it ALREADY meets threshold — partial progress never breaks or contributes.
- Returns `{ weeks INT, current_week_progress INT, required INT }`.

### `reschedule_session(p_session_id UUID, p_new_date DATE) RETURNS VOID`
Guarded reschedule preserving streak semantics.

- Rejects: session-not-found, cross-user (`auth.uid() <> owner`), `status = 'completed'`.
- UPDATE changes `scheduled_date` only — status stays `scheduled` so the weekly-completion streak is unaffected (resolves RESEARCH RQ6 risk #1).

All four functions are `SECURITY DEFINER SET search_path = public` with explicit `auth.uid() IS NOT NULL AND auth.uid() <> p_user_id` cross-user guards, and `GRANT EXECUTE ... TO authenticated`.

## Smoke Test Script

`scripts/test-dashboard-rpcs.sh` — requires `DATABASE_URL`. Picks the user with the most completed sessions (falls back to any `user_profiles` row). Runs 6 checks:

1. `get_dashboard_summary` returns exactly `{heatmap, stat_tiles, volume_bars}` keys
2. `volume_bars` length = 7
3. `heatmap` length = 28
4. `get_muscle_work_7d` returns a JSON array with length in `[0, 6]`
5. `get_weekly_streak` returns `{weeks ≥ 0, current_week_progress ≥ 0, required ≥ 1}`
6. `reschedule_session` happy-path updates `scheduled_date` and preserves status
7. `reschedule_session` on a completed session raises and leaves row untouched
8. All 4 functions appear in `pg_proc` with `prosecdef = TRUE`

Mirrors the `scripts/test-hybrid-search.sh` convention.

## Verification Status

**Deferred to deploy time (environmental gate — NOT a code issue):**
- The executor environment has no `psql` binary and the direct Postgres port (`116.203.91.27:5432`) is blocked from this host (ETIMEDOUT). The live-DB checks in each task's `<verify>` block (`\df+`, live RPC invocations) and the smoke script itself must be run from a host with network access to the self-hosted Supabase on Molbot.
- Recommended deploy-time sequence:
  1. `supabase db push` (applies migration 013 idempotently — `CREATE OR REPLACE FUNCTION` throughout)
  2. `DATABASE_URL=... bash scripts/test-dashboard-rpcs.sh` — expect `RESULT: PASS`

**Static verification performed:**
- SQL authored against the RESEARCH RQ4/RQ6 sketches plus the schema defined in migrations 001/011.
- Invariants all present in the source:
  - `SECONDARY_WEIGHT CONSTANT NUMERIC := 0.5` (literal string, plan requires it)
  - `SECURITY DEFINER` on all four functions
  - `auth.uid() IS NOT NULL AND auth.uid() <> …` cross-user guards
  - `GRANT EXECUTE … TO authenticated`
  - `reschedule_session` does not mutate `status`
  - `get_weekly_streak` return shape `{ weeks, current_week_progress, required }`

## Deviations from Plan

### [Rule 3 - Environmental gate] Live DB verification not run in executor sandbox
- **Found during:** Task 1 verify (`psql \df+ get_dashboard_summary`)
- **Issue:** This host has no `psql` binary and no network route to Supabase port 5432 (Molbot jump-host pattern). Installing `pg` in `/tmp` and attempting Node-based connection also timed out.
- **Fix:** SQL and smoke script authored to exactly match plan spec; verification intentionally deferred to deploy time. Documented here and in the SUMMARY "Verification Status" section.
- **Files modified:** none (code unchanged)
- **Commit:** N/A (documentation only)

### Commits grouped by file, not by task
- Tasks 1–3 all write to the same migration file (`013_phase5_dashboard_rpcs.sql`); committing after each task would produce three partial commits of the same file. Instead, committed once after Tasks 1–3 were all written (c974e25), then a separate commit for the smoke script (6b37504). This preserves atomicity per artefact while matching the plan's spirit.

### Minor: tie-breaker in muscle ranking
- Added `, muscle ASC` as a deterministic secondary sort in `ROW_NUMBER() OVER (ORDER BY volume_kg DESC, muscle ASC)` so tests are stable when two muscles share `volume_kg`. Not called out in plan but obviously desirable.

## Commits

| Hash    | Type | Message                                                           |
| ------- | ---- | ----------------------------------------------------------------- |
| c974e25 | feat | feat(05-02): add dashboard RPCs migration 013                     |
| 6b37504 | test | test(05-02): smoke test script for dashboard RPCs                 |

## Self-Check

- [x] `supabase/migrations/013_phase5_dashboard_rpcs.sql` exists
- [x] `scripts/test-dashboard-rpcs.sh` exists
- [x] Commit `c974e25` exists in git log
- [x] Commit `6b37504` exists in git log
- [x] Source contains literal `SECONDARY_WEIGHT CONSTANT NUMERIC := 0.5`
- [x] All four function definitions include `SECURITY DEFINER`
- [x] All four functions `GRANT EXECUTE ... TO authenticated`
- [x] `reschedule_session` UPDATE targets `scheduled_date` only (no `status =` clause)
- [x] `get_weekly_streak` returns `jsonb_build_object('weeks', …, 'current_week_progress', …, 'required', …)`

## Self-Check: PASSED

## Next

- Plan 05-05 (Dashboard v2 widgets) will consume these RPCs via React Query and rewrite `useStreak.ts` against `get_weekly_streak`.
- Plan 05-04 (week calendar) will call `reschedule_session` from the "Move to…" sheet.
- Deploy-time owner must run `supabase db push` and `bash scripts/test-dashboard-rpcs.sh` before marking Phase 5 complete.
