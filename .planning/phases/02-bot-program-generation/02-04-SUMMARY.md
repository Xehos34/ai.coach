---
phase: 02-bot-program-generation
plan: 04
subsystem: automation
tags: [n8n, openrouter, supabase, telegram, program-generation, mev-mrv, ai-validation]

# Dependency graph
requires:
  - phase: 02-bot-program-generation
    provides: 02-01 (Message Router), 02-02 (Onboarding Agent), 02-03 (Error Trigger + test scripts)
  - phase: 01-foundation
    provides: exercises table, workout_programs/sessions/exercises tables, user_profiles table, conversation_history table

provides:
  - "[Phase2-3] Program Generator n8n workflow — full 6-phase async pipeline from user profile to validated program insertion and Telegram overview"
  - Exercise filtering by equipment and experience level with up to 120 exercises in AI context
  - HARD-tier AI generation via OpenRouter with model-tier fallback (claude-sonnet-4 → gemini-2.5-pro)
  - Post-generation exercise ID validation against exercises table
  - MEV/MRV volume bound validation with retry loop on violations
  - FK-ordered DB insertion: workout_programs → workout_sessions → workout_exercises
  - Program overview Telegram message with showday_ drill-down callbacks and startprog/regen_full action buttons
  - Cost logging to conversation_history with intent=program_generation

affects: [phase3-mini-app, workout-logging, program-view, exercise-drill-down-handler]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Two-step exercise ID grounding: filter exercises before prompt injection, validate post-generation"
    - "Model-tier fallback: HARD primary (claude-sonnet-4) 3 retries, then HARD fallback (gemini-2.5-pro) one final attempt"
    - "Validation retry loop: Handle Validation Failure → Check Retry Limit → Build Generation Prompt (up to 3 cycles)"
    - "FK-ordered Supabase insertion: programs → sessions (with program_id) → exercises (with session_id)"
    - "Overview-first Telegram UX: compact summary + showday_ inline buttons, never full program in one message"

key-files:
  created:
    - n8n/workflows/phase2-program-generator.json
  modified: []

key-decisions:
  - "Insert Sessions uses Code node to compute scheduled_date as start_date + week_offset + day_offset; all 4 weeks inserted in one batch with Prefer: return=representation to capture session_ids"
  - "Check Complete Failure IF node gates the fallback retry: false output routes back to Select Model (with useFallbackModel=true), true output sends user error message — avoids infinite loop"
  - "Build Generation Prompt is the single re-entry point for both model-tier fallback AND validation retry — both paths carry their context flags (_useFallbackModel, _retryCount, _retryPromptAddition)"
  - "exerciseIdList passed as comma-separated string for PostgREST id=in.(uuid1,uuid2,...) filter syntax"
  - "Overview text uses HTML parse_mode with <b> tags; overview capped at 3000 chars with truncation guard"

patterns-established:
  - "Pattern: n8n retry loop uses IF gate + counter — Validation Gate false → Handle Validation Failure → Check Retry Limit → Build Generation Prompt"
  - "Pattern: model-tier fallback via useFallbackModel flag carried on item JSON, not n8n node settings"
  - "Pattern: Insert Sessions HTTP bulk-inserts all 16 sessions (4 weeks x 4 days) in one POST; Supabase returns all rows for session_id mapping"

requirements-completed: [WKPR-01, WKPR-02, WKPR-03, WKPR-04, AUTO-05, ERRH-01]

# Metrics
duration: 12min
completed: 2026-03-21
---

# Phase 02 Plan 04: Program Generator Summary

**28-node async n8n pipeline generating validated 4-week hypertrophy programs via OpenRouter HARD-tier AI, with two-step exercise ID grounding, MEV/MRV enforcement, FK-ordered DB insertion across 3 tables, and Telegram overview with drill-down callbacks**

## Performance

- **Duration:** 12 min
- **Started:** 2026-03-21T17:02:31Z
- **Completed:** 2026-03-21T17:14:00Z
- **Tasks:** 2
- **Files modified:** 1

## Accomplishments

- Built the complete Program Generator workflow covering all 6 phases: load profile, filter exercises, HARD-tier AI generation with model-tier fallback, validate exercise IDs + volume bounds, insert into 3 DB tables in FK order, send program overview with drill-down inline keyboard
- Implemented model-tier fallback: primary model (claude-sonnet-4) with n8n built-in retries, followed by Check Generation Success routing to fallback model (gemini-2.5-pro) on primary failure
- Implemented validation retry loop: Handle Validation Failure builds error-specific prompt additions (invalid IDs list, volume violations), Check Retry Limit gates up to 3 cycles before sending user error

## Task Commits

Each task was committed atomically:

1. **Task 1 + Task 2: Program Generator workflow (all 6 phases)** - `55c018d` (feat)

**Plan metadata:** (docs commit to follow)

## Files Created/Modified

- `n8n/workflows/phase2-program-generator.json` - Complete 28-node Program Generator workflow: executeWorkflowTrigger entry, user profile load, exercise filter + fetch, AI generation with fallback, validation, DB insertion, Telegram overview

## Decisions Made

- Combined Task 1 and Task 2 into a single file create since n8n workflow JSON must be a single importable unit — splitting across two file writes would leave an invalid intermediate state
- Check Complete Failure IF node used instead of inline routing in Handle Generation Failure — cleaner separation of "needs fallback" vs "all retries exhausted"
- Insert Sessions Code node bulk-assembles all sessions across all 4 weeks into a single array and POSTs once; Insert Sessions HTTP receives the array and returns all rows with `Prefer: return=representation` for session_id extraction
- exerciseIdList formatted as comma-joined string for PostgREST `id=in.(...)` filter — not JSON array

## Deviations from Plan

None — plan executed exactly as written. Both tasks completed in one file write since the workflow is a single JSON artifact.

## Issues Encountered

None.

## User Setup Required

None — no new external service configuration required beyond what Phase 2 earlier plans established. The workflow uses existing n8n environment variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OPENROUTER_API_KEY, TELEGRAM_BOT_TOKEN, MODEL_HARD, MODEL_HARD_FALLBACK.

## Next Phase Readiness

- Program Generator workflow is importable and ready for n8n deployment
- Requires: TELEGRAM_BOT_TOKEN, OPENROUTER_API_KEY, MODEL_HARD (defaults to anthropic/claude-sonnet-4), MODEL_HARD_FALLBACK (defaults to google/gemini-2.5-pro) set in n8n environment
- Callback handlers for showday_N, startprog, swap_ex, regen_split, regen_full need to be implemented in a follow-on workflow (Message Router callback routing)
- All Phase 2 workflows are now complete: Error Trigger, Message Router, Onboarding Agent, Program Generator, Command Handler

---
*Phase: 02-bot-program-generation*
*Completed: 2026-03-21*
