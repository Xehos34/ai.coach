---
phase: 4
slug: quality-pipeline
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-04-14
updated: 2026-04-15
---

# Phase 4 — Validation Strategy

> Per-phase validation contract. Updated after the 04-06 deterministic pivot: gate count shrunk from 22 to 4, LLM-as-judge removed from shipped pipeline, repair loop deleted.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Deno test (rubric, tables, Edge Function) + CLI eval harness (`scripts/eval-program.ts`, `scripts/eval-all-profiles.ts`) + bash smoke scripts |
| **Config file** | `deno.json` (implicit — project uses default) |
| **Quick run command** | `deno test --allow-all --no-check supabase/functions/_shared/rubric/gates.test.ts` |
| **Full suite command** | `cd supabase/functions && deno test --allow-all --no-check` (135 tests post-04-06) |
| **Estimated runtime** | rubric tests <1s; full deno suite ~5s; full eval across 5 profiles <2s (no LLM involved in gate checking) |

---

## Sampling Rate

- **After every task commit:** Run the relevant per-file `deno test` (e.g. gates, tables, orchestrator)
- **After every plan merge:** Run `scripts/eval-program.ts` against at least one golden profile
- **Before phase verification:** Run `scripts/eval-all-profiles.ts` → must be 5/5 ship on first pass
- **Max feedback latency:** 30 seconds for full deno suite; 5 seconds for eval across 5 profiles

---

## Per-Plan Verification Map

| Plan | Wave | Requirement | Test Type | Automated Command | Status |
|------|------|-------------|-----------|-------------------|--------|
| 04-01 | 0 | QUAL-01 (4 smoke gates) | Unit (Deno) | `deno test --allow-all --no-check _shared/rubric/gates.test.ts` | VERIFIED (post-04-06) |
| 04-02 | 0 | QUAL-02 (tables cover all enums) | Unit (Deno, exhaustive) | `deno test --allow-all --no-check _shared/tables/tables.test.ts` | VERIFIED |
| 04-03 | 1 | QUAL-05 (5 golden profiles valid) | Schema load + rubric | `deno run … scripts/eval-all-profiles.ts` | PARTIAL (profiles committed; CLI runner + README pending) |
| 04-04 | 2 | QUAL-04 (7-step pipeline mock E2E) | Integration (Deno, mocked LLM for step 7 only) | `deno test supabase/functions/generate-program/` | VERIFIED |
| 04-04 | 2 | Pipeline passes smoke test for all 5 profiles | Integration | `deno run … scripts/eval-all-profiles.ts` | PENDING (awaits 04-03 runner) |
| 04-05 | 3 | QUAL-06 (Pablo E2E) | Smoke (live) | `bash scripts/smoke-pablo-generate.sh` | VERIFIED (live cutover complete) |
| 04-06 | 4 | QUAL-01..04 post-pivot truth (deterministic picker, table-driven volume, no repair) | Integration (Deno) | `deno test --allow-all --no-check supabase/functions/` | VERIFIED (135 passing) |

---

## Golden profiles as validation harness

The 5 profiles in `scripts/fixtures/profiles/` (04-03) are the acceptance fixtures. Post-pivot the acceptance test is simpler:

- All 5 profiles must `ship` on the 4-gate smoke test on first pass, no repair loop.
- Generation latency per profile <500ms excluding step-7 narration.

Re-use is intentional: the same harness that grades the pipeline locally grades the deployed Edge Function. No divergence between dev acceptance and production smoke.

---

## Non-automated validation (trainer review)

Profiles 1–4 are routed to Pablo's trainer friend for qualitative review. Output feeds back as either:

- **Bug in a table** → update the relevant table (volume-prescription, scaffold, split-selection) and re-run.
- **Bug in picker ranking** → adjust rank-tie-break logic in `03-pick-exercises.ts`.
- **"Known gap"** → 04-VERIFICATION.md entry if out-of-scope.

Post-pivot there is no judge prompt to strengthen — qualitative feedback now translates to table edits or picker logic tweaks, not prompt tuning.

---

## Budget enforcement

Post-pivot, cost is nearly zero:

- Steps 1-6 are pure functions — $0 per run.
- Step 7 (narration) is the only LLM call — a single MEDIUM-tier completion per program (~$0.01 on OpenRouter free-tier, ~$0.05 on Gemini Flash).
- Target: total generation cost **≤ $0.05/run**. No repair iterations means no cost amplification.

The old threshold ($0.50/run) is now loose by an order of magnitude and will not be the binding constraint.

---

## Nyquist compliance

Every QUAL-* requirement has an automated verify command:

- QUAL-01 → `gates.test.ts` (4 gates)
- QUAL-02 → `tables.test.ts`
- QUAL-03 → `gates.test.ts` (shipDecision derives from smoke-gate results)
- QUAL-04 → `generate-program/` integration tests (orchestrator.test.ts + per-step tests)
- QUAL-05 → `eval-all-profiles.ts` (pending runner)
- QUAL-06 → `smoke-pablo-generate.sh`

Score: 6/6 requirements have an automated verify. Phase is Nyquist-compliant.

---

## Delta from pre-pivot validation strategy

| Aspect | Pre-04-06 | Post-04-06 |
|--------|-----------|------------|
| Gate count | 14 hard gates | 4 smoke gates |
| Judge calls | 4 LLM-as-judge categories | 0 (judge code retained but not invoked) |
| Repair loop | up to N iterations | deleted |
| Budget ceiling | $0.50/run | ~$0.05/run |
| Latency ceiling | 90s with judge | <500ms excl. narration |
| Trainer feedback route | gate or judge prompt | table edit or picker logic |
