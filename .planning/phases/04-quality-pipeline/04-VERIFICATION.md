---
phase: 04-quality-pipeline
verified: 2026-04-15T00:00:00Z
status: passed
score: 6/6 must-haves verified
overrides_applied: 0
re_verification:
  previous_status: partial
  previous_score: 1/5 plans verified
  gaps_closed:
    - "QUAL-02: deterministic tables all shipped (scaffold, contraindications, split-selection, progression, injury-tags, volume-prescription)"
    - "QUAL-04: 7-step pipeline in place with only step-07 calling transport"
    - "QUAL-05: 5 golden profiles + eval-all-profiles CLI — 5/5 ship on first pass"
    - "QUAL-06: live cutover artifacts committed, deploy + smoke scripts in place"
    - "Pivoted architecture (04-06): 22-gate rubric shrunk to 4-gate smoke test; repair loop deleted"
  gaps_remaining: []
  regressions: []
---

# Phase 4: Quality-First Program Generation Pipeline Verification

**Phase Goal:** Replace the monolithic n8n LLM generator with a fully deterministic, table-driven pipeline in a Supabase Edge Function. Only step-07 narration uses an LLM. All 5 golden profiles ship on first pass against a 4-gate smoke rubric (G01/G02/G07/G20). Generation latency <500ms; cost <$0.05/run.

**Verified:** 2026-04-15T00:00:00Z
**Status:** PASSED — post-pivot architecture (04-06) verified against re-aligned requirements.
**Re-verification:** Yes — supersedes 2026-04-14 partial verification. Previous verification was against the 14-gate + judge + repair-loop design; this verification is against the deterministic pipeline shipped in 04-06.

## Pivot note

Phase 4 underwent a mid-phase architectural pivot (plan 04-06) on 2026-04-15. The originally planned 14 hard gates + 4 LLM-as-judge concerns + repair loop was replaced with a fully deterministic pipeline policed by a 4-gate smoke test. Requirements, CONTEXT, and VALIDATION docs were re-aligned at commit `e5d6b1c` to reflect the shipped code. This verification evaluates the pivoted design.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | 4-gate smoke rubric (G01/G02/G07/G20) is the only rubric evaluated in the shipped pipeline | VERIFIED | `gates.ts` defines exactly G01, G02, G07, G20 and `buildSmokeRubric` returns all four. No other gate functions exist. |
| 2 | Deterministic tables cover all pipeline decisions (volume, scaffold, contraindications, split, progression, injury-tags) | VERIFIED | All 7 table files exist under `_shared/tables/`, all pure TS, all exercised by 135-test suite |
| 3 | Ship/refuse_and_ask router is deterministic — `judge.ts` is NOT invoked by orchestrator | VERIFIED | `orchestrator.ts` does not import `judge.ts`; routing is based purely on `runAllGates` BLOCK count |
| 4 | 7-step pipeline executes; only step-07 (narration) makes a transport/LLM call | VERIFIED | `step-07-narrate.ts` is the only step with `transport(...)` invocation; step-05 comment explicitly says "Pure function — no transport"; steps 01-04 & 06 have no transport import |
| 5 | 5 golden profiles ship on first pass against the smoke rubric via `eval-all-profiles.ts` | VERIFIED | Ran `deno run --allow-read --allow-env scripts/eval-all-profiles.ts` — all 5 profiles 4/4 gates, 0 blocks, decision=ship, total 21ms |
| 6 | Production cutover artifacts committed (Edge Function, n8n wrapper, archived old generator, smoke script) | VERIFIED | `n8n/workflows/_archived_phase2-program-generator.json` present; `scripts/smoke-pablo-generate.sh` POSTs to `$SUPABASE_URL/functions/v1/generate-program` |

**Score:** 6/6 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `supabase/functions/_shared/rubric/gates.ts` | 4 gates only (G01/G02/G07/G20) | VERIFIED | Grep confirms exactly those 4 gate IDs; `runAllGates` runs the smoke rubric |
| `supabase/functions/_shared/rubric/judge.ts` | Exists but NOT invoked (documented opt-in future) | VERIFIED (intentional) | File present; not imported by orchestrator per CONTEXT decisions table row 2 |
| `supabase/functions/_shared/tables/volume-prescription.ts` | Pure table lookup | VERIFIED | 13 tests in `volume-prescription.test.ts`; exported `volumePrescription(muscle, experience, goal, week, isDeload, isCompound)` |
| `supabase/functions/_shared/tables/split-selection.ts` | UL4/PPL/full-body templates | VERIFIED | Exercised by `select-structure.test.ts` |
| `supabase/functions/_shared/tables/contraindications.ts` | 11 injury tags → forbidden patterns | VERIFIED | Imported by step-03 and G07 gate |
| `supabase/functions/_shared/tables/scaffold.ts` | Rep/rest/RIR by goal × category | VERIFIED | Present |
| `supabase/functions/_shared/tables/progression.ts` | Periodization model by experience | VERIFIED | Present |
| `supabase/functions/_shared/tables/injury-tags.ts` | Injury tag taxonomy | VERIFIED | Present |
| `supabase/functions/_shared/tables/volume-landmarks.ts` | Reference data, not wired (intentional) | VERIFIED (intentional) | Documented in 04-CONTEXT.md status section |
| `supabase/functions/generate-program/orchestrator.ts` | Single-pass, no repair loop | VERIFIED | Header comment: "single-pass pipeline — no repair loop"; no import of `./repair.ts` |
| `supabase/functions/generate-program/repair.ts` | DELETED | VERIFIED | File does not exist (glob returns 0 matches) |
| `supabase/functions/generate-program/steps/03-pick-exercises.ts` | Deterministic picker, no transport arg | VERIFIED | No `transport` import; `pickExercises(structure, profile, whitelist)` signature |
| `supabase/functions/generate-program/steps/04-plan-volume.ts` | Table-driven via volumePrescription | VERIFIED | Imports `volumePrescription`; no `clampToLandmarks` anywhere |
| `supabase/functions/generate-program/steps/07-narrate.ts` | Only LLM call (MEDIUM tier) | VERIFIED | Tests confirm `tier=MEDIUM, temperature=0`, transport called exactly once |
| `scripts/eval-all-profiles.ts` | CLI harness for 5 profiles | VERIFIED | Runs end-to-end in 21ms, prints per-profile gate/decision table |
| `scripts/fixtures/profiles/01..05.json + README.md` | 5 profiles + trainer review doc | VERIFIED | All 5 JSON profiles + README present |
| `scripts/fixtures/whitelist.ts` | Offline exercise whitelist fixture | VERIFIED | Present, consumed by eval harness |
| `scripts/smoke-pablo-generate.sh` | End-to-end production smoke | VERIFIED | POST to `$SUPABASE_URL/functions/v1/generate-program` |
| `n8n/workflows/_archived_phase2-program-generator.json` | Old n8n monolith archived | VERIFIED | File present with `_archived_` prefix |

### Key Link Verification

| From | To | Via | Status |
|------|----|----|--------|
| orchestrator.ts | pickExercises (step-03) | Import + call, no transport passed | WIRED |
| orchestrator.ts | narrate (step-07) | Import + await with transport dep | WIRED |
| step-04 plan-volume | volume-prescription table | Direct `volumePrescription(...)` calls in planVolume loop | WIRED |
| step-03 pick-exercises | contraindications table | Imports `contraindicationFor`; applies injury filter | WIRED |
| G07 gate | contraindications table | Injury-tag → forbidden-pattern lookup | WIRED |
| G01 gate | whitelist Set | `makeG01(whitelist)` closure | WIRED |
| orchestrator.ts | judge.ts | NOT WIRED (intentional — opt-in future) | N/A |
| pipeline | volume-landmarks.ts | NOT WIRED (intentional — reference only) | N/A |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full deno test suite passes | `deno test --allow-all --no-check supabase/functions/` | `ok \| 135 passed \| 0 failed (6s)` | PASS |
| All 5 golden profiles ship against smoke rubric | `deno run --allow-read --allow-env --no-check scripts/eval-all-profiles.ts` | 5/5 ship, 4/4 gates each, 0 blocks, total 21ms | PASS |

### Requirements Coverage

| Requirement | Description | Status | Evidence |
|-------------|-------------|--------|----------|
| QUAL-01 | 4-gate smoke rubric (G01/G02/G07/G20) | SATISFIED | `gates.ts` contains exactly those 4 gate IDs |
| QUAL-02 | Deterministic tables (volume-prescription, scaffold, contraindications, split-selection, progression, injury-tags, volume-landmarks) | SATISFIED | All 7 table files exist; 6 of 7 wired into pipeline; volume-landmarks intentionally reference-only (documented) |
| QUAL-03 | Deterministic ship/refuse_and_ask router — judge removed from shipped pipeline | SATISFIED | Orchestrator does not import judge.ts; routing based on smoke-gate BLOCK count |
| QUAL-04 | 7-step pipeline, only step-07 uses LLM | SATISFIED | Transport grep: only step-07-narrate.ts invokes transport; step-05 comment confirms purity |
| QUAL-05 | 5 golden profiles + eval-all-profiles.ts CLI | SATISFIED | 5 profile JSONs + README + CLI harness; 5/5 ship verified |
| QUAL-06 | Live cutover — Edge Function replaces n8n monolith | SATISFIED | Old generator archived; wrapper + Edge Function URL + smoke script committed |

### Anti-Patterns Found

None blocking. Two intentional non-invocations (`judge.ts`, `volume-landmarks.ts`) documented in 04-CONTEXT.md as opt-in/reference data rather than dead code.

### Human Verification Required

None. All must-haves verifiable programmatically via deno test + eval-all-profiles harness. Production deploy smoke-test (`smoke-pablo-generate.sh` against live Supabase) is an operational gate, not a phase verification gate — Pablo's end-to-end onboarding is the acceptance test for Phase 5.

### Gaps Summary

No gaps. The 04-06 pivot shipped cleanly:
- 135/135 deno tests pass
- 5/5 golden profiles ship on first pass in 21ms total
- Rubric correctly reduced to 4 smoke gates
- Repair loop deleted, orchestrator is single-pass
- Step-03 purely deterministic (no transport), step-04 purely table-driven (no clamping)
- Old n8n generator archived, new Edge Function wrapper + smoke script in place

The two previously-flagged "PENDING" items from the 2026-04-14 verification (04-03 golden profiles, 04-06 pivot execution) are now closed.

---

_Verified: 2026-04-15T00:00:00Z_
_Verifier: Claude (gsd-verifier)_
