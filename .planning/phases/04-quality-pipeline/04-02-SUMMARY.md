---
phase: 04-quality-pipeline
plan: 02
subsystem: testing
tags: [deno, typescript, progression, split-selection, injury-tags, periodization]

# Dependency graph
requires:
  - phase: 04-quality-pipeline/04-01
    provides: "rubric/types.ts — InjuryTag, Muscle, Experience, Goal, ExerciseCategory unions; B1 volume-landmarks; B2 scaffold; B4 contraindications"
provides:
  - "split-selection.ts — splitFor(frequency, experience, goal) returning ordered SessionTemplate array for all (freq 2..6, experience, goal) combos"
  - "progression.ts — progressionDelta(model, week, is_deload) returning ProgressionDelta for linear/dup/block across weeks 1..8"
  - "injury-tags.ts — INJURY_TAGS runtime array + INJURY_TAG_LABELS Record for UI and logging"
  - "tables.test.ts — 28 Deno tests with 150+ implicit assertions validating all Stream B tables exhaustively"
affects:
  - 04-03
  - 04-04
  - 04-05

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Pure TS table pattern: functions not data files — keeps tree-shaking simple and co-locates comments/citations next to values"
    - "Progression deltas not absolute values — lets the same model compose with any starting volume"
    - "Split templates name movement patterns, not specific exercises — keeps split table equipment-agnostic"

key-files:
  created:
    - supabase/functions/_shared/tables/split-selection.ts
    - supabase/functions/_shared/tables/progression.ts
    - supabase/functions/_shared/tables/injury-tags.ts
    - supabase/functions/_shared/tables/tables.test.ts
  modified: []

key-decisions:
  - "unsure experience folds to beginner in both splitFor and landmarkFor — conservative default that avoids over-prescribing volume"
  - "freq=5 advanced hypertrophy → bro_split (honored but noted as suboptimal frequency); all other freq=5 combos → upper_lower+weak-point"
  - "Block periodization week-7 is the realization/PR week (max load, minimal sets); week-8 is always deload"
  - "is_deload=true overrides all model-specific deltas with shared DELOAD constant — consistent deload experience across models"
  - "InjuryTag type re-exported from types.ts via satisfies readonly InjuryTag[] — runtime array without duplicating the union definition"

patterns-established:
  - "All Stream B tables: export named lookup function + export const ROWS array for iteration in tests"
  - "Progression sources cited inline: Helms 2014/2018 (linear), Rhea 2002 (DUP), Israetel 2017 / Issurin 2010 (block)"

requirements-completed: [QUAL-02, QUAL-04]

# Metrics
duration: 25min
completed: 2026-04-14
---

# Phase 04 Plan 02: Stream B Deterministic Tables Summary

**Pure TS split-selection, progression delta, and injury-tag tables completing the Stream B layer — 28 Deno tests pass, 0 failures, covering all (Muscle×Experience), (Goal×Category), (InjuryTag), (freq×exp×goal), and (model×week×deload) combinations exhaustively**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-04-14T00:00:00Z
- **Completed:** 2026-04-14
- **Tasks:** 4 files (B3, B5, B6, B7)
- **Files modified:** 4 created, 0 modified

## Accomplishments

- B3 `split-selection.ts` — deterministic PPL/UL/FB/Bro split picker for all (freq 2..6, experience, goal) combos; fallback safe for unknown combos
- B5 `progression.ts` — week-over-week delta table for linear (Helms), DUP (Rhea 2002), and block (Israetel/Issurin) periodization; deload override consistent across all models
- B6 `injury-tags.ts` — closed-set `INJURY_TAGS` runtime array + `INJURY_TAG_LABELS` Record; `satisfies readonly InjuryTag[]` keeps types.ts as the single source of truth
- B7 `tables.test.ts` — 28 Deno tests (0 failures): exhaustive landmark, scaffold, contraindication, split, and progression coverage

## Task Commits

1. **B6 — injury-tags vocabulary** - `47ecdb5` (feat)
2. **B3 — split-selection table** - `9f20fbe` (feat)
3. **B5 — progression delta table** - `e19037a` (feat)
4. **B7 — tables.test.ts** - `691b612` (test)

## Files Created/Modified

- `supabase/functions/_shared/tables/injury-tags.ts` — INJURY_TAGS array + INJURY_TAG_LABELS for all 11 canonical InjuryTag values
- `supabase/functions/_shared/tables/split-selection.ts` — splitFor() covering full_body/upper_lower/push_pull/push_pull_legs/bro_split for frequencies 2..6
- `supabase/functions/_shared/tables/progression.ts` — progressionDelta() for linear/dup/block across weeks 1..8 with deload override
- `supabase/functions/_shared/tables/tables.test.ts` — Deno test file with 28 test cases validating all enum combinations

## Decisions Made

- `unsure` experience folds to `beginner` in `splitFor()` (conservative default, matches `landmarkFor()` behavior)
- `freq=5 advanced hypertrophy` → `bro_split` (honored per plan spec, noted as suboptimal)
- Progression deltas are *relative to week 1 baseline* (not absolute) — Stream D Step 4 walks forward from scaffold baseline
- Deload override shared as a constant (`DELOAD_DELTA`) across all three periodization models
- InjuryTag array uses `as const satisfies readonly InjuryTag[]` to get compile-time narrowing without duplicating the union

## Deviations from Plan

None - plan executed exactly as written. The 04-02-PLAN.md mentioned `forbiddenFor(tag)` but the shipped contraindications.ts exports `contraindicationFor(tag)` — tests use the actual exported name, which is correct behavior (plan naming was a documentation approximation).

## Issues Encountered

None. All 28 tests passed on first run.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All Stream B tables are complete and tested: B1 volume-landmarks, B2 scaffold, B3 split-selection, B4 contraindications, B5 progression, B6 injury-tags
- 04-03 (Stream C: golden profiles + trainer review) can reference these tables via `splitFor()`, `progressionDelta()`, and the existing `landmarkFor()` / `scaffoldFor()` / `contraindicationFor()`
- 04-04 (Stream D: Edge Function decomposition) can import all 6 table modules without any DB or network dependency

---
*Phase: 04-quality-pipeline*
*Completed: 2026-04-14*
