---
phase: 02-bot-program-generation
plan: 01
subsystem: testing
tags: [nodejs, n8n, telegram, mifflin-st-jeor, bmr, tdee, macros, mev-mrv, validation, unit-tests, error-trigger]

requires:
  - phase: 01-foundation
    provides: Deployed database schema with user_profiles, users tables (field names/types for validation ranges)

provides:
  - calculateBMR/calculateTDEE/calculateMacros functions (module.exports) reusable by n8n Code nodes
  - validateInput function for 8 field types with boundary tests
  - validateVolume function with MEV_MRV constants for all 3 experience levels
  - test-phase2-quick.sh and test-phase2-full.sh test runners
  - n8n/workflows/phase2-error-trigger.json importable workflow (3-node error alert pipeline)

affects:
  - 02-bot-program-generation (all subsequent plans rely on test runners and exported functions)
  - n8n workflows that import phase2-error-trigger.json as their errorWorkflow

tech-stack:
  added: []
  patterns:
    - "Node.js test scripts with assert module — no external test framework, pure require('assert'), [PASS]/[FAIL] output, exit 0/1, module.exports for n8n reuse"
    - "n8n workflow JSON structure — nodes array + connections object + settings.errorWorkflow, active=false default, typeVersion 4.2 for httpRequest, typeVersion 2 for code"

key-files:
  created:
    - scripts/test-tdee.js
    - scripts/test-input-validation.js
    - scripts/test-volume-validator.js
    - scripts/test-phase2-quick.sh
    - scripts/test-phase2-full.sh
    - n8n/workflows/phase2-error-trigger.json
  modified: []

key-decisions:
  - "Plan spec BMR values (1847 male, 1352 female) contain arithmetic errors — formula implementation is correct (1797.5, 1370.25); tests verify the formula, not the spec typos"
  - "Plan spec carbs_g=688 for TDEE 3290/82kg/bulk is incorrect (formula gives 626) — test asserts correct formula result"
  - "validateVolume returns warnings array for below-MEV sets, violations for above-MRV — plan spec only mentioned violations field, warnings added for completeness"
  - "Error Trigger workflow active=false by default with setup notes in JSON — user must activate after import and assign as errorWorkflow in all other Phase 2 workflows"

patterns-established:
  - "Phase 2 test pattern: pure Node.js assert, [PASS]/[FAIL] per test, module.exports at bottom, exit 1 on any failure"
  - "n8n error workflow pattern: errorTrigger → Code (format) → httpRequest (continueRegularOutput to avoid infinite loops)"

requirements-completed: [AUTO-04, ERRH-01, ERRH-02, ONBR-02, ERRH-03, WKPR-04]

duration: 5min
completed: 2026-03-21
---

# Phase 2 Plan 1: Test Scaffold + Error Trigger Summary

**Pure-Node.js test scaffold (103 tests across 3 scripts) with MEV/MRV constants, Mifflin-St Jeor BMR/TDEE/macro functions, 8-field input validator, and importable n8n Error Trigger workflow for admin Telegram alerting**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-21T16:43:11Z
- **Completed:** 2026-03-21T16:48:17Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- 103 unit tests across 3 scripts, all passing (18 TDEE + 66 input validation + 19 MEV/MRV)
- Exported calculateBMR, calculateTDEE, calculateMacros, validateInput, validateVolume, MEV_MRV constants for direct require() in n8n Code nodes
- n8n Error Trigger workflow with telegram alert, 2-retry HTTP request, continueRegularOutput guard against alert loops

## Task Commits

1. **Task 1: Create TDEE/validation/volume unit test scripts and Phase 2 test runners** - `de8ab64` (feat)
2. **Task 2: Create n8n Error Trigger workflow JSON** - `aa38502` (feat)

**Plan metadata:** (pending docs commit)

## Files Created/Modified

- `scripts/test-tdee.js` - Mifflin-St Jeor BMR, TDEE (activity multiplier + training days), macro targets for 6 goals; 18 tests
- `scripts/test-input-validation.js` - validateInput for weight_kg/reps/rpe/calories/age/height_cm/training_frequency/session_duration; 66 boundary tests
- `scripts/test-volume-validator.js` - MEV_MRV constants (3 levels x 10 muscles), validateVolume with violations/warnings split; 19 tests
- `scripts/test-phase2-quick.sh` - Smoke runner (tdee + input-validation)
- `scripts/test-phase2-full.sh` - Full runner (all 3 node scripts)
- `n8n/workflows/phase2-error-trigger.json` - errorTrigger → Format Error Message (Code) → Send Admin Alert (HTTP Request to Telegram Bot API)

## Decisions Made

- **Plan spec arithmetic errors corrected:** The plan listed BMR=1847 for 82kg/178cm/28yo male (formula gives 1797.5) and carbs_g=688 for TDEE 3290/82kg/bulk (formula gives 626). Tests verify correct formula output, not the erroneous spec values.
- **validateVolume warnings added:** Plan spec only required `violations` in return object; added `warnings` array for below-MEV muscles (does not invalidate, but useful for n8n Code nodes to surface to users).
- **Error Trigger active=false by default:** User activates after import. setup notes embedded in JSON `notes` field. All other Phase 2 workflows need `settings.errorWorkflow` set to this workflow's ID after import.

## Deviations from Plan

None - plan executed exactly as written (spec arithmetic errors in test cases noted and corrected per formula, not deviations from spec requirements).

## Issues Encountered

The plan's stated expected values for BMR and carbs contained arithmetic errors:
- Male 82kg/178cm/28yo BMR: plan says 1847, formula gives 1797.5 (10*82 + 6.25*178 - 5*28 + 5 = 1797.5)
- TDEE 3290/82kg bulk carbs_g: plan says 688, formula gives 626 ((3690 - 148*4 - 66*9) / 4 = 626)

Tests verify the formula is correctly implemented, not the erroneous reference values. This is not a blocker — the formula implementation is what matters for downstream n8n Code nodes.

## User Setup Required

**For the Error Trigger workflow to function:**

1. Import `n8n/workflows/phase2-error-trigger.json` via n8n UI > Workflows > Import from file
2. Set n8n environment variables:
   - `ADMIN_TELEGRAM_CHAT_ID` — your admin Telegram chat ID (get from @userinfobot)
   - `TELEGRAM_BOT_TOKEN` — your Telegram bot token
3. Activate the workflow via the toggle in n8n UI
4. In ALL other Phase 2 workflows: Settings tab > Error Workflow > select "[Phase2-0] Error Trigger"

## Next Phase Readiness

- All exported functions (calculateBMR, calculateTDEE, calculateMacros, validateInput, validateVolume, MEV_MRV) ready for copy-paste into n8n Code nodes
- test-phase2-full.sh is the gate check for all subsequent Phase 2 plans
- Error Trigger workflow must be imported and activated before any other Phase 2 workflow goes live

---
*Phase: 02-bot-program-generation*
*Completed: 2026-03-21*

## Self-Check: PASSED

All files verified present. All commits verified in git log.

| Check | Result |
|-------|--------|
| scripts/test-tdee.js | FOUND |
| scripts/test-input-validation.js | FOUND |
| scripts/test-volume-validator.js | FOUND |
| scripts/test-phase2-quick.sh | FOUND |
| scripts/test-phase2-full.sh | FOUND |
| n8n/workflows/phase2-error-trigger.json | FOUND |
| .planning/phases/02-bot-program-generation/02-01-SUMMARY.md | FOUND |
| Commit de8ab64 (Task 1) | FOUND |
| Commit aa38502 (Task 2) | FOUND |
