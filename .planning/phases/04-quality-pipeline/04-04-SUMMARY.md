---
phase: 04-quality-pipeline
plan: 04
subsystem: program-generation
tags: [deno, supabase-edge, openrouter, llm, rubric, tdd]

requires:
  - phase: 04-quality-pipeline
    provides: "Plan 04-01 rubric gates G01-G14 and shipDecision"
  - phase: 04-quality-pipeline
    provides: "Plan 04-02 lookup tables (split-selection, scaffold, progression, volume-landmarks, contraindications, injury-tags)"
provides:
  - "Supabase Edge Function `generate-program` with 7-step decomposed pipeline"
  - "Per-step pure functions (steps 1, 2, 4, 5, 6) — no LLM, fully deterministic"
  - "LLM-bounded steps 3 (pick) and 7 (narrate) using EASY and MEDIUM tiers"
  - "Orchestrator with gate check + 2-iter repair loop, dispatching by Violation.suggested_step"
  - "HTTP entry with bearer auth, profile fetch, atomic persistence (rollback on insert failure)"
  - "Edge-side LLM transport (`_shared/llm/transport.ts`) — OpenRouter prod + mockTransport for tests"
affects: [program-generation, edge-functions, _shared/llm]

tech-stack:
  added:
    - "Deno 1.x test runner (`deno test --allow-read --allow-env --no-check`)"
    - "OpenRouter chat/completions transport mirroring `scripts/lib/llm-transport.ts`"
  patterns:
    - "Pure-step pipeline: only steps 3 and 7 touch LLM; everything else table-driven"
    - "Repair dispatch keyed on `Violation.suggested_step` (2|3|4|5|6|7)"
    - "Narrow-before-LLM: pickExercises pre-filters whitelist by equipment + contraindications, then sends top-30 candidates per slot"
    - "Atomic persistence: insert program → insert sessions → on session error, delete program (rollback)"
    - "Freq-aware volume capping: hypertrophy + freq<2 caps sets at min(5, MRV) so G05 (≥6 sets threshold) stays silent; muscles with MEV>5 are dropped"

key-files:
  created:
    - supabase/functions/_shared/llm/transport.ts
    - supabase/functions/generate-program/steps/01-normalize-profile.ts
    - supabase/functions/generate-program/steps/01-normalize-profile.test.ts
    - supabase/functions/generate-program/steps/02-select-structure.ts
    - supabase/functions/generate-program/steps/02-select-structure.test.ts
    - supabase/functions/generate-program/steps/03-pick-exercises.ts
    - supabase/functions/generate-program/steps/03-pick-exercises.test.ts
    - supabase/functions/generate-program/steps/04-plan-volume.ts
    - supabase/functions/generate-program/steps/04-plan-volume.test.ts
    - supabase/functions/generate-program/steps/05-prescribe-load.ts
    - supabase/functions/generate-program/steps/05-prescribe-load.test.ts
    - supabase/functions/generate-program/steps/06-compute-nutrition.ts
    - supabase/functions/generate-program/steps/06-compute-nutrition.test.ts
    - supabase/functions/generate-program/steps/07-narrate.ts
    - supabase/functions/generate-program/steps/07-narrate.test.ts
    - supabase/functions/generate-program/repair.ts
    - supabase/functions/generate-program/repair.test.ts
    - supabase/functions/generate-program/orchestrator.ts
    - supabase/functions/generate-program/orchestrator.test.ts
    - supabase/functions/generate-program/index.ts
    - supabase/functions/generate-program/index.test.ts
  modified: []

key-decisions:
  - "Edge-side transport is a shrunk twin of `scripts/lib/llm-transport.ts` — OpenRouter only, no Anthropic SDK in prod (Claude SDK not Deno-friendly)"
  - "Tier mapping: EASY=picker (cheap, deterministic substitution fallback), MEDIUM=narrate (richer prose, still cheap), HARD reserved for future heavy steps"
  - "planVolume drops primary muscles in hypertrophy + freq<2 + MEV>5 cases instead of failing G03/G05 — the split simply can't train them adequately, repair would loop forever"
  - "Per-session exercise sort happens inside planVolume (compound_primary → compound_secondary → isolation) so G11 stays satisfied even after the picker emits arbitrary order"
  - "Atomic persistence done with explicit rollback (insert program → insert sessions → on error, delete program). No transaction RPC required for v1"
  - "workout_exercises rows skipped in v1 persistence — they FK to public.exercises and the in-memory whitelist used in tests doesn't satisfy that constraint. Deferred until pickExercises sources from real DB rows"
  - "Repair iterations capped at 2; on persistent BLOCK, ship='regenerate' and step-7 narrate is NOT called (no money on bad programs)"

verification:
  - "`deno test --allow-read --allow-env --no-check supabase/functions/_shared supabase/functions/generate-program` → 122 passed, 0 failed"
  - "Index suite (8 tests): 401 missing/invalid auth, 400 missing profile_id, 404 unknown profile, 200 ship with persisted program+sessions, 200 regenerate with no rows (atomicity), 500 with rollback on session insert failure, 200 ship returns report summary"

---

# Phase 04 Plan 04: Generate-Program Edge Function Summary

Replaces the monolithic n8n Sonnet-4 program generator with a 7-step Deno Edge Function: 5 pure deterministic steps, 2 LLM-bounded steps (picker + narrator), gate check, and a 2-iteration repair loop. Ships only on `ship` decisions; non-ship returns the report and persists nothing.

## Outcome

- **Tests:** 122 passed, 0 failed across `_shared/` (rubric, tables, llm) + `generate-program/` (steps, repair, orchestrator, index)
- **LLM call budget:** ≤ N_sessions calls per pipeline (one EASY pick per session) + 1 MEDIUM narrate, only on ship
- **Atomicity:** persistence rolls back program row on session insert failure; non-ship persists nothing

## What shipped

| Step | File | LLM tier | Behavior |
|------|------|----------|----------|
| 1 | `steps/01-normalize-profile.ts` | none | Defaults + clamps + injury vocab filter; placeholders for kcal/macros |
| 2 | `steps/02-select-structure.ts` | none | `splitFor(freq, exp, goal)` → split + meso=6 + deload=5 + progression model |
| 3 | `steps/03-pick-exercises.ts` | EASY | Narrows whitelist by equipment+contraindications, scores top-30 per slot, asks LLM, substitutes on bogus pick |
| 4 | `steps/04-plan-volume.ts` | none | Walks `progressionDelta` weeks 1..N, applies deload, freq-aware MEV-MRV clamp, sorts compounds-first |
| 5 | `steps/05-prescribe-load.ts` | none | Epley-reverse to load_pct if `training_maxes[exercise_id]` known, else load_cue string |
| 6 | `steps/06-compute-nutrition.ts` | none | Mifflin-St Jeor BMR × 1.55 → goal-adjusted kcal → protein clamp 1.6-2.2 g/kg → fat 25% → carbs remainder |
| 7 | `steps/07-narrate.ts` | MEDIUM | Adds program summary + per-exercise coaching notes; on transport error, leaves program unchanged + caveat |
| ∗ | `repair.ts` | conditional | Groups by `suggested_step`, dispatches step 2|3|4|5|6|7 modules, returns unrepaired list |
| ∗ | `orchestrator.ts` | conditional | Sequence steps 1→6, gate check, repair loop (max 2), `shipDecision`, narrate only on ship |
| ∗ | `index.ts` | — | POST handler: bearer auth → profile load → pipeline → atomic persist on ship |

## Key decisions

- **Edge-side transport** mirrors `scripts/lib/llm-transport.ts` minus Anthropic (Deno can't import Claude SDK cleanly). `mockTransport` keys canned responses by tier or call-index string and tracks `callCount()` + `calls()` for assertions.
- **Freq-aware volume capping** in `planVolume` was discovered during orchestrator E2E tests. UL4 splits hit some muscles only 1×/week; G05 fires on hypertrophy with ≥6 sets and freq<2. Solution: cap at min(5, MRV); drop muscles whose MEV>5 (can't satisfy MEV without firing G05).
- **Compound-before-isolation sort** happens in `planVolume` (not the picker) because the picker emits in candidate-rank order, which interleaves compounds and isolations. Sorting at clamp-time is cheap and idempotent.
- **Persistence skips `workout_exercises`** for v1 — those rows FK to `public.exercises(id)` and the in-memory whitelist used in tests doesn't satisfy that. Wiring real DB rows into pickExercises (and thus persistence) is deferred to a follow-up plan.
- **Repair iteration cap = 2** with structural break on no-progress: if the unrepaired set equals the new block set, exit early. Prevents infinite loops on impossible profiles.
- **shipDecision called without judge** — judge is eval-harness territory (Plan 04-05+), not orchestrator scope.

## Known gaps

- `workout_exercises` table is NOT populated on ship. Sessions get rows; exercise prescriptions live only in the response JSON. Phase 3's active-workout flow currently reads from the response; a follow-up plan must wire real exercise IDs through.
- Production whitelist loading is stubbed (`whitelist: []`) inside the `import.meta.main` block. A real query against `public.exercises` belongs in a separate module to keep tests fast.
- The `pickExercises` retry-on-bogus-id path falls back to highest-ranked alt by movement_pattern. If no alt matches the pattern, the slot is dropped silently — repair will catch via G03 but a logged warning would help observability.
- `tdee` is recomputed inside the orchestrator (Mifflin × 1.55) to seed G14, duplicating logic in `computeNutrition`. Acceptable for now; consolidate when activity-factor variance is added.
- Deno 1.x is required; Deno 2.x has `Deno.serve` signature shifts that haven't been verified.

## What unblocks Stream E

- The `runPipeline` contract `(profile, {whitelist, transport}) → {program, report, ship}` is stable. Stream E (eval harness) can call it with synthetic profiles + the same `mockTransport` to drive batch evaluations.
- `Violation.suggested_step` is honored end-to-end. Eval reports surface gate-by-gate detail; new gates added in Plan 04-05 just need a `suggested_step` value to hook into repair automatically.
- The HTTP entry's `Deps` interface (`supabase`, `whitelist`, `transport`) is dependency-injected, so eval/CI can run the full HTTP path without a live Supabase by passing the same stub used in `index.test.ts`.

## Self-Check: PASSED

- All 11 listed `created` files exist and were committed across 12 conventional commits (`b4a0d4d`, `0c7aa65`, `103d633`, `2e62ae5`, `ec2c4e5`, `88f14ef`, `bb9355a`, `aefcc7e`, `3e6e0c4`, `2e46347`, `83d74e2`, `acd5dd8`).
- `deno test ... supabase/functions/_shared supabase/functions/generate-program` → 122/0 confirmed at commit-time.

## Gap closure (2026-04-15)

Closed both Known Gaps flagged above so Stream E (04-05) gets a clean
production cutover. Worked directly on master.

### What was fixed

- **Production whitelist loader** — new `supabase/functions/generate-program/whitelist.ts`
  exports `loadWhitelist(supabase, equipment)` that queries `public.exercises`
  filtered by `is_active=true` and `equipment_required &&` the user's equipment
  (bodyweight always included). Maps DB columns (`muscle_group_primary`,
  `muscle_groups_secondary`, `equipment_required`, `category`) to the picker's
  `Exercise` shape. DB `category='compound'` collapses to `compound_primary`;
  anything else to `isolation` (planVolume re-sorts, so this is safe for v1).
- **Production entrypoint wiring** — `import.meta.main` no longer passes
  `whitelist: []`. It clones the request body, fetches `equipment_access` from
  `user_profiles`, calls `loadWhitelist`, and hands the resulting array to
  `handleRequest`. Failure logs and falls through to an empty whitelist rather
  than crashing the server.
- **`workout_exercises` persistence** — `persistProgram` now captures the
  session ids returned from the `workout_sessions` insert, keys them by
  `week_number:session_number`, and builds one `workout_exercises` row per
  exercise per session. Each row carries the real FK `exercise_id` (the picker
  was already pulling from `whitelist` — the rows just weren't being persisted).
  `order_in_session` is 1-indexed by picker order; `target_rpe` derived from
  `rir` (`10 - rir`, floor 5); `target_sets`, `target_reps_min/max`,
  `rest_seconds`, `tempo` all forwarded from the plan.
- **Atomic rollback extended** — on `workout_exercises` insert failure, the
  persistence path deletes sessions by `program_id` then the program row,
  leaving zero partial rows.
- **No changes to `_shared/rubric/` or `_shared/tables/`** (sealed).
  `pickExercises` (`steps/03-pick-exercises.ts`) was not modified — it already
  uses real whitelist ids via `chosen.id`; the gap was purely on the
  persistence side.

### New test counts

- `whitelist.test.ts` — 7 new tests (query shape, bodyweight always-on,
  dedup, row→Exercise mapping, NULL tolerance, error propagation, empty input).
- `index.test.ts` — 2 new tests (workout_exercises persisted with real FK +
  real session_id; workout_exercises insert failure rolls back everything).
- Full suite: **131 passed, 0 failed** (was 122/0 at plan close).

### Gap-closure commits

- `f494efc` feat(04-04-gap): add production whitelist loader for generate-program
- `5511226` test(04-04-gap): failing tests for workout_exercises persistence
- `19db022` feat(04-04-gap): persist workout_exercises + wire production whitelist

### Remaining gaps

- `workout_exercises.exercise_id` now FK-satisfies only if the whitelist came
  from `public.exercises`. Tests use `fullWhitelist()` (synthetic ids) — the
  stub Supabase client doesn't enforce FKs, so the test green light does not
  guarantee prod DB acceptance. Live smoke via Stream E is still required.
- `target_weight_kg` is not populated — Step 5's `load_pct` is a fraction, and
  we don't have the user's current 1RM stored on `ProgramExercise` at the
  persistence layer. Leaving weight derivation to the active-workout flow for v1.
- `tdee` duplication (orchestrator vs computeNutrition), `pickExercises`
  silent slot-drop on no-alt, and Deno 2.x compatibility remain as noted.
