---
phase: 02-bot-program-generation
plan: 03
subsystem: automation
tags: [n8n, telegram, onboarding, state-machine, supabase, tdee, bmr, macros, inline-keyboards]

# Dependency graph
requires:
  - phase: 02-bot-program-generation
    provides: Message Router workflow (routes to Onboarding Agent), Command Handler workflow, Error Trigger workflow; Supabase schema with users.onboarding_step and user_profiles table
  - phase: 01-foundation
    provides: Supabase migrations 001-006 with all tables deployed, including public.users and public.user_profiles with all exact column names used here
provides:
  - 62-node Onboarding Agent n8n workflow covering all 9 onboarding sections via Step Router + Step Switch state machine
  - BMR (Mifflin-St Jeor) + TDEE + macro calculation in Code node (TRIVIAL tier, no AI cost)
  - Summary card with edit buttons (edit_p, edit_g, edit_ex, edit_s, edit_e, edit_l) and Confirm & Generate Program
  - generate_program step that marks onboarding_completed=true and triggers [Phase2-3] Program Generator via executeWorkflow
affects: [02-04-program-generator, phase3-mini-app]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Onboarding state machine via onboarding_step column in users table — Step Router reads column, Step Switch routes to handler, each handler advances to next step via PATCH /rest/v1/users"
    - "Supabase upsert via POST /rest/v1/user_profiles?on_conflict=user_id with Prefer: resolution=merge-duplicates header"
    - "Multi-phase step handlers — schedule and equipment use phase sub-states (selecting/complete) within the same onboarding_step"
    - "Skippable sections advance directly to next step without writing to user_profiles (skip_nutrition → lifestyle, skip_lifestyle → limitations, skip_limitations → confirmation)"
    - "TDEE calculation: bmr * ACTIVITY_MULTIPLIERS[occupation_activity] + training_frequency * 200 (training_frequency defaults to 4 if lifestyle was skipped)"

key-files:
  created:
    - n8n/workflows/phase2-onboarding-agent.json
  modified: []

key-decisions:
  - "Occupation_activity defaults to 'moderate' when lifestyle step is skipped — ensures TDEE calculation never crashes with undefined activity multiplier"
  - "Training_frequency defaults to 4 when schedule step data is incomplete — safe default for TDEE formula"
  - "executeWorkflow node uses waitForSubWorkflow: false — program generation is async; bot sends 'Generating...' message immediately without waiting for the sub-workflow to complete"
  - "Step Router handles edit callbacks (edit_p, edit_g, etc.) by overriding routedStep — user is sent back to that section handler; after completing the section the normal advance-to-next-step logic runs, which sends them to the next sequential step (not back to confirmation). This is a known simplification: full round-trip back to confirmation requires additional 'came_from_edit' state tracking, deferred to a future enhancement."

patterns-established:
  - "Pattern: n8n state machine via DB column — each handler reads onboarding_step, processes input, writes data, PATCHes onboarding_step forward"
  - "Pattern: Phase sub-states within single step — schedule and equipment use schedulePhase/equipPhase local vars in Code node to handle multi-turn sub-dialogs (freq selection → days → duration → done) without advancing the DB step until fully complete"
  - "Pattern: Validation gate with IF node — Handle* Code node sets parseError=true on invalid input, IF node branches to error message path (no DB write, no step advance) vs. success path (DB write + advance)"

requirements-completed: [ONBR-01, ONBR-02, ONBR-03, AUTO-05, ERRH-02, ERRH-03]

# Metrics
duration: 6min
completed: 2026-03-21
---

# Phase 2 Plan 03: Onboarding Agent Summary

**62-node Telegram onboarding state machine with 9-step profile collection, Mifflin-St Jeor TDEE/macro calculation, summary card with edit buttons, and async Program Generator trigger via executeWorkflow**

## Performance

- **Duration:** 6 min
- **Started:** 2026-03-21T16:52:43Z
- **Completed:** 2026-03-21T16:58:43Z
- **Tasks:** 1
- **Files modified:** 1

## Accomplishments
- Full 9-section onboarding state machine (welcome → personal_data → goals → experience → schedule → equipment → nutrition → lifestyle → limitations → confirmation → generate_program)
- Inline keyboard-driven flow for all structured choices; free text only for personal_data and limitations
- BMR/TDEE/macro calculation in Code node using exact Mifflin-St Jeor formulas from test-tdee.js with no AI cost
- Summary card with 6 edit buttons and Confirm & Generate Program, saved calculated values to user_profiles
- Nutrition, lifestyle, and limitations sections fully skippable via inline keyboard buttons
- generate_program step marks onboarding_completed=true, sends async confirmation message, triggers [Phase2-3] Program Generator via n8n-nodes-base.executeWorkflow node

## Task Commits

Each task was committed atomically:

1. **Task 1: Create Onboarding Agent n8n workflow** - `f439556` (feat)

**Plan metadata:** _(see below — committed with docs commit)_

## Files Created/Modified
- `n8n/workflows/phase2-onboarding-agent.json` - 62-node onboarding state machine; all 9 onboarding sections with validation, data persistence to Supabase, and Program Generator trigger

## Decisions Made
- Occupation_activity defaults to 'moderate' when lifestyle step is skipped to prevent TDEE formula crash
- training_frequency defaults to 4 (safe middle value) when schedule data is incomplete
- executeWorkflow uses waitForSubWorkflow: false — program generation is async; user sees "Generating..." immediately
- Edit callbacks (edit_p, edit_g, etc.) route back to that section but after completion advance sequentially rather than back to confirmation — full round-trip would require came_from_edit state tracking (deferred)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

After importing the workflow:
1. Set n8n environment variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN
2. Update the "Trigger Program Generator" node's workflowId to the actual ID of the imported [Phase2-3] Program Generator workflow
3. Set errorWorkflow to the ID of the imported [Phase2-0] Error Trigger workflow
4. Do NOT activate until [Phase2-1] Message Router is updated to wire the onboarding agent node

## Next Phase Readiness
- Onboarding Agent is complete and ready for import into n8n
- [Phase2-3] Program Generator (02-04 plan) is the immediate next dependency — it receives { chatId, telegramId, userId } from this workflow
- The [Phase2-1] Message Router still has a NoOp placeholder for the Onboarding Agent — it needs to be replaced with an Execute Workflow node pointing to this workflow after import

## Self-Check: PASSED

---
*Phase: 02-bot-program-generation*
*Completed: 2026-03-21*
