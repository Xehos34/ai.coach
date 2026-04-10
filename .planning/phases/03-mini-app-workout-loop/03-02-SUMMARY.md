---
phase: 03-mini-app-workout-loop
plan: 02
subsystem: database
tags: [supabase, postgres, rls, edge-functions, telegram]

requires:
  - phase: 03-mini-app-workout-loop
    provides: "Plan 03-01 Phase 3 test harness entry points"
provides:
  - "rest_timers table with RLS and active timer indexes"
  - "workout_sessions.current_exercise_id for active workout tracking"
  - "strength_benchmarks.session_id for PR attribution"
  - "get_recommended_weight RPE auto-progression function"
  - "finalize_workout_session session completion and PR detection function"
  - "telegram-notify Edge Function and pg_cron dispatcher"
affects: [mini-app, active-workout, n8n, telegram, supabase]

tech-stack:
  added: []
  patterns:
    - "Server-side workout primitives are delivered as ordered Supabase SQL migrations"
    - "SQL harnesses use transactional psql fixtures and roll back test data"

key-files:
  created:
    - supabase/migrations/006_phase3_rest_timers.sql
    - supabase/migrations/007_phase3_session_current_exercise.sql
    - supabase/migrations/008_phase3_auto_progression_fn.sql
    - supabase/migrations/009_phase3_finalize_session_fn.sql
    - supabase/migrations/010_phase3_rest_timer_cron.sql
    - supabase/migrations/011_phase3_strength_benchmarks_session.sql
    - supabase/functions/telegram-notify/index.ts
    - supabase/functions/telegram-notify/deno.json
  modified:
    - scripts/test-rest-timer.sh
    - scripts/test-phase3-rls.sh
    - scripts/test-recommended-weight.sh
    - scripts/test-finalize-session.sh
    - scripts/test-pr-detection.sh

key-decisions:
  - "rest_timers uses skipped_at/notified_at null semantics instead of a boolean skipped flag, matching the Mini App active timer query model."
  - "finalize_workout_session compares a new e1RM strictly greater than previous best for PR detection; equal repeats are not new PRs."
  - "telegram-notify mirrors the existing validate-telegram Edge Function import style with esm.sh Supabase client imports."

patterns-established:
  - "Phase 3 psql harnesses skip only when DATABASE_URL is absent; with DATABASE_URL set they fail fast if required migrations are missing."
  - "Fixture tests insert auth.users plus public.users rows to satisfy the public.users FK to auth.users."

requirements-completed:
  - WKCO-04
  - WKCO-05
  - WKCO-06
  - WKCO-07

duration: 42 min
completed: 2026-04-10
---

# Phase 03 Plan 02: Server Primitives Summary

**Supabase workout-loop primitives for rest timers, auto-progression, PR finalization, and Telegram timer notifications**

## Performance

- **Duration:** 42 min
- **Started:** 2026-04-10T13:45:00Z
- **Completed:** 2026-04-10T14:27:00Z
- **Tasks:** 3 completed
- **Files modified:** 13

## Accomplishments

- Added migrations `006` through `011` for rest timers, active exercise tracking, auto-progression, finalization, cron dispatch, and PR session attribution.
- Replaced the Plan 03-01 SQL stubs with transactional fixture assertions for rest timers, RLS, recommended weight, finalization, and PR detection.
- Added `telegram-notify` Edge Function for rest timer Telegram `sendMessage` delivery and marking timers notified.
- Preserved clean no-environment skips so `bash scripts/test-phase3-full.sh` remains green before a live database is configured.

## Task Commits

Each task was committed atomically:

1. **Task 1: Migration 006/007/011 rest timer schema + RLS + indexes** - `17ad7a1` (feat)
2. **Task 2: Migrations 008/009 auto-progression + finalize session functions** - `f8a5fab` (feat)
3. **Task 3: Migration 010 + telegram-notify Edge Function** - `f39b249` (feat)

## Files Created/Modified

- `supabase/migrations/006_phase3_rest_timers.sql` - Creates `rest_timers`, active timer indexes, RLS policies, and authenticated grants.
- `supabase/migrations/007_phase3_session_current_exercise.sql` - Adds nullable `workout_sessions.current_exercise_id`.
- `supabase/migrations/008_phase3_auto_progression_fn.sql` - Adds `get_recommended_weight()` with all four RPE rule branches.
- `supabase/migrations/009_phase3_finalize_session_fn.sql` - Adds `finalize_workout_session()` with working-set e1RM and PR detection.
- `supabase/migrations/010_phase3_rest_timer_cron.sql` - Registers `rest_timer_dispatcher` through `pg_cron` and `pg_net`.
- `supabase/migrations/011_phase3_strength_benchmarks_session.sql` - Adds nullable `strength_benchmarks.session_id`.
- `supabase/functions/telegram-notify/index.ts` - Sends Telegram rest-over notifications and updates `notified_at`.
- `supabase/functions/telegram-notify/deno.json` - Function-level import mapping placeholder.
- `scripts/test-rest-timer.sh` - Rest timer schema, index, duplicate-active, and cron registration checks.
- `scripts/test-phase3-rls.sh` - Rest timer RLS policy and cross-user assertion harness.
- `scripts/test-recommended-weight.sh` - Four-branch auto-progression fixture test.
- `scripts/test-finalize-session.sh` - Finalize-session benchmark insertion fixture test.
- `scripts/test-pr-detection.sh` - PR true/true/false sequence fixture test.

## Decisions Made

- Used strict `>` for PR detection rather than `>=`; matching the requirement that only a higher e1RM is a new PR.
- Added explicit authenticated grants on `rest_timers` so RLS policies are usable by authenticated clients.
- Kept live SQL tests transactional with `ROLLBACK`, preventing fixture pollution in shared databases.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Corrected fixture schema for workout_programs**
- **Found during:** Task 2 (SQL fixture harnesses)
- **Issue:** The plan skeleton used non-existent columns `name`, `goal`, and `duration_weeks`.
- **Fix:** Fixture inserts now use real Phase 1 columns: `program_name`, `program_type`, `phase`, `weeks_duration`, `frequency`, and `split_structure`.
- **Files modified:** SQL harness scripts
- **Verification:** Static schema read against `001_initial_schema.sql`; no-DB suite passes.
- **Committed in:** `f8a5fab`

**2. [Rule 2 - Missing Critical] Added authenticated grants for rest_timers**
- **Found during:** Task 1 (RLS migration)
- **Issue:** Policies alone do not guarantee authenticated clients can access a newly-created table.
- **Fix:** Added `GRANT SELECT, INSERT, UPDATE ON public.rest_timers TO authenticated`.
- **Files modified:** `supabase/migrations/006_phase3_rest_timers.sql`
- **Verification:** Static acceptance grep confirmed RLS policies and grants are present.
- **Committed in:** `17ad7a1`

---

**Total deviations:** 2 auto-fixed (1 bug, 1 missing critical)
**Impact on plan:** Both fixes are required for the planned behavior; no scope expansion.

## Issues Encountered

- `DATABASE_URL` is not set in this environment, so the live psql migration/application checks were not run. The scripts skip cleanly without it and will execute real assertions once a database URL is provided.
- `deno` is not installed, so `deno check supabase/functions/telegram-notify/index.ts` could not run. The function was kept close to the existing `validate-telegram` Deno style and uses direct esm.sh imports.

## User Setup Required

After deploying migrations and the function, configure the dispatcher settings:

```sql
ALTER DATABASE postgres SET app.telegram_notify_url = 'https://<ref>.supabase.co/functions/v1/telegram-notify';
ALTER DATABASE postgres SET app.service_role_key = '<SERVICE_ROLE_JWT>';
```

Deploy the function:

```bash
supabase functions deploy telegram-notify --no-verify-jwt
```

Enable required extensions in Supabase if not already enabled:

```sql
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
```

## Verification

- `bash scripts/test-phase3-full.sh` - passed with clean `DATABASE_URL` skips and existing n8n pending messages.
- Static acceptance greps confirmed required migration/function strings and harness assertions.
- Not run: live psql verification, because `DATABASE_URL` is unset.
- Not run: `deno check`, because `deno` is not installed.

## Next Phase Readiness

Plan 03-03 can scaffold the Mini App against these server-side contracts. Later deployment verification must run the live database and Deno checks before Phase 3 is considered production-ready.

---
*Phase: 03-mini-app-workout-loop*
*Completed: 2026-04-10*
