---
phase: 4
slug: quality-pipeline
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-04-14
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Deno test (rubric, tables, Edge Function) + CLI eval harness (scripts/eval-program.ts, scripts/eval-all-profiles.ts) + bash smoke scripts |
| **Config file** | `deno.json` (implicit — project uses default) |
| **Quick run command** | `deno test --allow-read --no-check supabase/functions/_shared/rubric/gates.test.ts` |
| **Full suite command** | `bash scripts/verify-phase-4.sh` (to be created in 04-05) |
| **Estimated runtime** | rubric tests <1s; full eval across 5 profiles <30s (no LLM) or <90s (with judge) |

---

## Sampling Rate

- **After every task commit:** Run the relevant per-file `deno test` (e.g. gates, tables)
- **After every plan merge:** Run `scripts/eval-program.ts` against at least one golden profile
- **After Stream D merge:** Run `scripts/eval-all-profiles.ts --skip-judge` → must be 5/5 ship
- **Before phase verification:** Run `scripts/eval-all-profiles.ts` with judge → must be 5/5 ship with 0 majors
- **Max feedback latency:** 30 seconds for rubric tests; 90 seconds for full eval with judge

---

## Per-Plan Verification Map

| Plan | Wave | Requirement | Test Type | Automated Command | Status |
|------|------|-------------|-----------|-------------------|--------|
| 04-01 | 0 | QUAL-01 (14 gates + loci) | Unit (Deno) | `deno test --no-check _shared/rubric/gates.test.ts` | VERIFIED |
| 04-01 | 0 | QUAL-03 (judge + shipDecision) | Unit (inline asserts) | included in gates.test.ts suite | VERIFIED |
| 04-01 | 0 | eval CLI runs <2s on fixture | Smoke | `deno run … scripts/eval-program.ts --profile fix --program fix --skip-judge` | VERIFIED |
| 04-02 | 0 | QUAL-02 (tables cover all enums) | Unit (Deno, exhaustive) | `deno test --no-check _shared/tables/tables.test.ts` | PENDING |
| 04-03 | 1 | QUAL-05 (5 golden profiles valid) | Schema load + rubric | `deno run … scripts/eval-all-profiles.ts --skip-judge` | PENDING |
| 04-04 | 2 | QUAL-04 (7-step pipeline mock E2E) | Integration (Deno, mocked LLM) | `deno test supabase/functions/generate-program/` | PENDING |
| 04-04 | 2 | Pipeline passes rubric for all 5 profiles | Integration | `deno run … scripts/eval-all-profiles.ts` | PENDING |
| 04-05 | 3 | QUAL-06 (Pablo E2E) | Smoke (live) | `bash scripts/smoke-pablo-generate.sh` | PENDING |

---

## Golden profiles as validation harness

The 5 profiles in `scripts/fixtures/profiles/` (shipped by 04-03) serve as the acceptance fixtures for both Stream D (the pipeline can't merge until all 5 pass the rubric) and Stream E (production cutover smoke tests Pablo's profile + re-runs the 5-profile harness post-deploy).

Re-use is intentional: the same harness that grades Stream D locally grades the deployed Edge Function. No divergence between dev acceptance and production smoke.

---

## Non-automated validation (trainer review)

Profiles 1–4 are routed to Pablo's trainer friend during Stream C for qualitative review. Output feeds back as either:

- New gate if the issue is deterministic → added to 04-02-PLAN update or a follow-up plan
- Strengthened judge prompt if the issue is judgmental → 04-01 judge.ts update
- "Known gap" entry in 04-VERIFICATION.md if out-of-scope

This is the only manual validation in the phase. Everything else is automated.

---

## Budget enforcement

Cost and latency are first-class validation concerns:

- Every LLM call logs `costUsd` + `latencyMs` to the eval report
- `scripts/eval-all-profiles.ts` aggregates and asserts `total_cost ≤ $0.50 × N_profiles` and `p95_latency ≤ 30s`
- CI-style budget check: fail the eval run if either threshold blown

Budget thresholds codified in 04-CONTEXT.md success criteria; this file enforces them.

---

## Nyquist compliance

Every QUAL-* requirement has an automated verify command:

- QUAL-01 → gates.test.ts
- QUAL-02 → tables.test.ts
- QUAL-03 → judge parsing + shipDecision asserts in gates.test.ts
- QUAL-04 → generate-program integration tests
- QUAL-05 → eval-all-profiles.ts
- QUAL-06 → smoke-pablo-generate.sh

Score: 6/6 requirements have an automated verify. Phase is Nyquist-compliant.
