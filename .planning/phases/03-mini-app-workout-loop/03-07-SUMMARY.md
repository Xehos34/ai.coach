---
phase: 03-mini-app-workout-loop
plan: "07"
subsystem: api
tags: [n8n, telegram, postgres, openrouter, workout-logging, exercise-swap]

# Dependency graph
requires:
  - phase: 03-02
    provides: rest_timers schema, workout_sets schema, order_in_session column, finalize_workout_session
  - phase: 02-bot-program-generation
    provides: phase2-message-router pattern, Execute Workflow node style, Telegram sendMessage pattern
provides:
  - n8n sub-workflow: phase3-set-log-handler (NL set logging with regex fast-path + LLM fallback)
  - n8n sub-workflow: phase3-coach-swap-handler (coach-mediated exercise substitution)
  - Patched phase2-message-router with set_log and coach_swap intent routes
  - 03-07-DEPLOYMENT.md: 6-step operator guide for import, activation, and smoke testing
affects:
  - 03-05 (Mini App ActiveWorkout page — receives workout_exercises UPDATE via Realtime)
  - 03-08 (Wave 3 verification — operator runs DEPLOYMENT.md steps)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "n8n sub-workflow pattern: Execute Workflow Trigger input, fire-and-forget from router"
    - "Regex fast-path before LLM cost: saves EASY-tier token spend for common set log formats"
    - "hybrid_exercise_search with zeros vector + client-side muscle_group_primary filter (no muscle_filter param)"
    - "Rest timer dispatch: UPDATE skipped_at on prior timer before INSERT of new one"
    - "workout_sets INSERT always includes user_id (RLS denormalized NOT NULL column)"

key-files:
  created:
    - n8n/workflows/phase3-set-log-handler.json
    - n8n/workflows/phase3-coach-swap-handler.json
    - scripts/test-phase3-coach-swap.sh
    - .planning/phases/03-mini-app-workout-loop/03-07-DEPLOYMENT.md
  modified:
    - n8n/workflows/phase2-message-router.json
    - scripts/test-phase3-nl-log-fallback.sh
    - scripts/test-phase3-nl-log-reply.sh
    - scripts/test-phase3-full.sh

key-decisions:
  - "Route Decision code node does fast-path /log, /swap command detection and weight-pattern regex BEFORE LLM classification to avoid EASY-tier token cost on common gym messages"
  - "hybrid_exercise_search called with zeros vector (no embedding generated) + post-filter by muscle_group_primary client-side because the RPC has no muscle_filter parameter"
  - "rest_timers dispatch: UPDATE skipped_at on any active timer before INSERT to enforce one-active-timer-per-user invariant (UNIQUE partial index on user_id WHERE skipped_at IS NULL AND notified_at IS NULL)"
  - "Both sub-workflows use fire-and-forget (waitForSubWorkflow: false) so router does not block on DB queries"
  - "Router Intent Route fallbackOutput moved from 2 to 4 (Send Coming Soon) after inserting set_log and swap at outputs 2 and 3"

patterns-established:
  - "n8n-builder.learnings.json consulted before build — no new error patterns encountered; existing patterns applied (code-node-exec-validator: use str.match() not /pattern/.exec(str); http-request-sendbody-required: always set sendBody:true; connection-type-main-not-zero: all connections use type:main)"

requirements-completed:
  - WKCO-02
  - WKCO-04

# Metrics
duration: 45min
completed: 2026-04-10
---

# Phase 3 Plan 07: NL Set Logging + Coach Swap n8n Workflows Summary

**Regex+LLM natural-language set logger and coach-mediated exercise swap as n8n sub-workflows, wired into the Phase 2 message router with fast-path intent detection.**

## Performance

- **Duration:** ~45 min
- **Started:** 2026-04-10T00:00:00Z
- **Completed:** 2026-04-10T00:45:00Z
- **Tasks:** 3
- **Files modified:** 8

## Accomplishments

- Built `phase3-set-log-handler`: 17-node n8n sub-workflow handling `80kg x 8 @8` style messages via three regex patterns (verbatim from `test-nl-set-parse.js`), falling back to OpenRouter EASY-tier LLM when all regexes miss, with bounds checking, DB session resolution, `workout_sets` INSERT (with `user_id` for RLS), rest timer dispatch, and silent Telegram reply with `disable_notification: true`.
- Built `phase3-coach-swap-handler`: 12-node sub-workflow that resolves the active session, calls OpenRouter MEDIUM-tier to pick a substitute exercise, validates it via `hybrid_exercise_search` RPC with zeros vector + `muscle_group_primary` post-filter, UPDATEs `workout_exercises.exercise_id`, and replies. Mini App Realtime subscription picks up the UPDATE automatically (03-05).
- Patched `phase2-message-router`: fast-path `/log`/`/swap` command detection and `^\d+(\.\d+)?\s*kg` weight-pattern regex in Route Decision code node, two new Route Switch outputs (4=set_log, 5=coach_swap), updated Classify Intent prompt with `set_log` and `swap` intent descriptions, Intent Route switch extended to outputs 0–4 (fallback moved to 4), two new Execute Workflow nodes wired to both paths.

## Task Commits

1. **Task 1: Build phase3-set-log-handler workflow + populate fallback/reply tests** — `e8bed1f` (feat)
2. **Task 2: Build phase3-coach-swap-handler workflow + coach swap test** — `5e736e4` (feat)
3. **Task 3: Patch phase2-message-router with new intents + write DEPLOYMENT.md** — `7ed494d` (feat)

## Files Created/Modified

- `n8n/workflows/phase3-set-log-handler.json` — 17-node NL set log sub-workflow
- `n8n/workflows/phase3-coach-swap-handler.json` — 12-node coach swap sub-workflow
- `n8n/workflows/phase2-message-router.json` — Router patched with set_log/coach_swap routes
- `scripts/test-phase3-nl-log-fallback.sh` — 10 grep assertions (regex, OpenRouter, schema columns)
- `scripts/test-phase3-nl-log-reply.sh` — 5 assertions on reply text and Telegram API presence
- `scripts/test-phase3-coach-swap.sh` — 10 assertions including legacy column name drift guards
- `scripts/test-phase3-full.sh` — Coach swap test wired into full suite
- `.planning/phases/03-mini-app-workout-loop/03-07-DEPLOYMENT.md` — 6-step operator guide

## Decisions Made

- Fast-path intent detection in `Route Decision` before LLM: `/log` command, `/swap` command, and `^\d+(\.\d+)?\s*kg` regex all route directly to the sub-workflow without incurring EASY-tier classification cost. This is the common case in a gym setting.
- `hybrid_exercise_search` called with a 1536-element zeros vector (no embedding API call during swap) and results post-filtered by `muscle_group_primary` in SQL. The RPC has no `muscle_filter` parameter; the CTE pattern handles this cleanly.
- `rest_timers` dispatch uses `UPDATE skipped_at = NOW()` on any existing active timer before `INSERT`. The table has a UNIQUE partial index on `(user_id) WHERE skipped_at IS NULL AND notified_at IS NULL` — without the UPDATE, a second set log would violate this constraint.
- Both Execute Workflow nodes in the router use `waitForSubWorkflow: false` (fire-and-forget). The router does not need to block on DB queries; the sub-workflows reply directly to Telegram.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Removed optional chaining in Route Decision code node**
- **Found during:** Task 3 (patching Route Decision jsCode)
- **Issue:** The existing Route Decision code used optional chaining (`user?.id`, `user?.onboarding_completed`) which the n8n-builder learnings flag as unsupported in n8n expressions (learning: `optional-chaining-unsupported`). The new code paths I added could not use it either.
- **Fix:** Replaced all `?.` with `&&` null guards throughout the Route Decision jsCode (`user && user.id`, `user && user.onboarding_completed === true`, etc.)
- **Files modified:** `n8n/workflows/phase2-message-router.json`
- **Committed in:** `7ed494d` (Task 3 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 — bug, optional chaining in n8n Code node)
**Impact on plan:** Required for correctness in n8n Code node runtime. No scope creep.

## Issues Encountered

None beyond the optional chaining fix noted above.

## n8n-builder.learnings.json Check

Consulted before building. No new error patterns encountered. Existing patterns applied:

- `code-node-exec-validator` — used `str.match(/pattern/)` instead of `/pattern/.exec(str)` in all Code nodes to avoid static validator false-positive flagging.
- `http-request-sendbody-required` — all HTTP Request nodes with bodies include `sendBody: true`.
- `connection-type-main-not-zero` — all connections use `"type": "main"`. Zero `"type": "0"` connections in any of the three workflow files.
- `code-node-return-format` — all Code nodes return `items[0].json = {...}; return items;` pattern.
- `create-workflow-syntax` — workflow JSON uses nested parameter objects throughout.

No new patterns were added to the learnings file.

## Smoke Test Results

Not yet run against live bot — awaiting operator execution of DEPLOYMENT.md Steps 1–4 during Wave 3 verification (plan 03-08). The DEPLOYMENT.md smoke test table covers the 7 key scenarios including regex happy path, LLM fallback, bounds error, no-session guard, and coach swap with Mini App Realtime confirmation.

## Workflow IDs

Not yet assigned — sub-workflows have not been imported to the live n8n instance. IDs will be recorded by the operator during Step 1 of DEPLOYMENT.md.

## User Setup Required

**External services require manual configuration.** See [03-07-DEPLOYMENT.md](./03-07-DEPLOYMENT.md) for:
- Importing `phase3-set-log-handler` and `phase3-coach-swap-handler` into n8n
- Optionally updating Execute Workflow node IDs if n8n requires numeric IDs
- Importing/updating the patched `phase2-message-router`
- Activating the two new sub-workflows
- Running smoke tests via Telegram with an active session

Environment variables needed (already set from Phase 2 — verify presence):
- `OPENROUTER_API_KEY`
- `OPENROUTER_MODEL_EASY` (optional, default `google/gemini-flash-1.5-8b`)
- `OPENROUTER_MODEL_MEDIUM` (optional, default `anthropic/claude-3-5-haiku`)

## Next Phase Readiness

- Both sub-workflows are committable JSON; operator can import them at any time.
- Router patch is backward-compatible: existing Phase 2 onboarding/command/program routes untouched.
- Mini App Realtime subscription (03-05) will receive `workout_exercises` UPDATE from coach swap with no additional wiring.
- plan 03-08 (Wave 3 verification) should include DEPLOYMENT.md Steps 1–5 in its manual checklist.

---
*Phase: 03-mini-app-workout-loop*
*Completed: 2026-04-10*
