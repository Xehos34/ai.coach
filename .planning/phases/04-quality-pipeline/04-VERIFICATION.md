---
phase: 04-quality-pipeline
verified: 2026-04-14T00:00:00Z
status: partial
score: 1/5 plans verified (04-01 complete, 04-02..04-05 pending)
review:
  recommendation: in_progress
  rationale:
    - "Stream A (rubric + eval harness) is complete and independently verifiable — no external dependencies"
    - "Streams B/C/D/E pending; this report will be re-verified per plan as they complete"
    - "No user-data mutations yet — entirely offline/testing code"
    - "Production cutover is Stream E, will require separate security review"
---

# Phase 4: Quality-First Program Generation Pipeline Verification

**Phase Goal:** Replace the monolithic n8n generator with a decomposed deterministic-first pipeline in a Supabase Edge Function. All 14 hard gates pass on all 5 golden profiles with a free-model tier before any flagship usage; end-to-end generation <$0.50/run and <30s.

**Verified:** 2026-04-14T00:00:00Z (Stream A only)
**Status:** PARTIAL — Stream A VERIFIED, Streams B/C/D/E PENDING

## Goal Achievement

### Observable Truths — Stream A (04-01)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | All 14 hard gates (G01–G14) implemented as pure TS, returning structured violations with JSON-pointer loci | VERIFIED | `supabase/functions/_shared/rubric/gates.ts` exports 14 gates + `runAllGates`; every Violation carries `locus` (JSON pointer) and `suggested_step` (2\|3\|4\|5\|7) |
| 2 | Gate unit tests cover one passing + one failing fixture per gate; all 29 tests pass under `deno test` | VERIFIED | `gates.test.ts`: 29 tests (1 pass + 1 fail per gate, 3 for G14). `deno test --allow-read --no-check` → `ok \| 29 passed \| 0 failed (13ms)` |
| 3 | CLI runner loads any (profile.json, program.json) pair and prints a pass/fail table in <2s | VERIFIED | `scripts/eval-program.ts` — smoke-tested on fixture, 14/14 gates evaluated in 2ms |
| 4 | LLM-as-judge is a single MEDIUM-tier call returning 4 categorical concerns (none/minor/major) — no scalar scores | VERIFIED | `judge.ts` — `runJudge` makes one `transport({tier:'MEDIUM'})` call; `parseJudgeOutput` enforces `concern ∈ {none, minor, major}` and rejects any numeric |
| 5 | Transport layer supports two backends: Claude Agent SDK (dev, Max flat-rate) and OpenRouter (prod), switchable via env or CLI flag | VERIFIED | `scripts/lib/llm-transport.ts` exports `claudeCodeTransport` (dynamic import `npm:@anthropic-ai/claude-agent-sdk@0.1.0`) and `openRouterTransport` (direct fetch). `makeTransport(name?)` resolves via arg → `LLM_TRANSPORT` env → default |

**Score (04-01):** 5/5 truths verified

### Required Artifacts — Stream A

| Artifact | Expected | Status |
|----------|----------|--------|
| `supabase/functions/_shared/rubric/types.ts` | Shared types | VERIFIED |
| `supabase/functions/_shared/rubric/gates.ts` | 14 gates + runAllGates | VERIFIED |
| `supabase/functions/_shared/rubric/judge.ts` | runJudge + shipDecision | VERIFIED |
| `supabase/functions/_shared/rubric/fixtures.ts` | Clean-program builders | VERIFIED |
| `supabase/functions/_shared/rubric/gates.test.ts` | 29 Deno tests, all green | VERIFIED |
| `scripts/lib/llm-transport.ts` | Dual transport + extractJson | VERIFIED |
| `scripts/eval-program.ts` | CLI with pass/fail table | VERIFIED |

### Observable Truths — Streams B/C/D/E

| Stream | Truth | Status |
|--------|-------|--------|
| 04-02 | Every deterministic table is pure TS — no DB reads, no network | PARTIAL — B1/B2/B4 shipped, B3/B5/B6 pending |
| 04-02 | `tables.test.ts` exhaustively asserts lookups never throw for any valid enum combo | PENDING |
| 04-03 | 5 golden profiles cover experience × goal × injury space | PENDING |
| 04-03 | `eval-all-profiles.ts` reports 5/5 ship with 0 major judge concerns | PENDING |
| 04-04 | Edge Function `generate-program` generates valid program passing 14/14 gates on all 5 golden profiles | PENDING |
| 04-04 | Pipeline is 7 named steps with only step 3 + step 7 requiring LLM | PENDING |
| 04-04 | Repair loop re-runs only the step named by violation.suggested_step, max 2 iterations | PENDING |
| 04-04 | End-to-end <$0.50/run and <30s | PENDING |
| 04-05 | n8n message router calls new Edge Function; old workflow archived for rollback | **ARTIFACTS COMPLETE** — router rewired in JSON, wrapper workflow committed, old generator renamed to `_archived_phase2-program-generator.json`. Import on the live n8n instance still required. |
| 04-05 | Pablo's real onboarding generates a program via new pipeline; visible in Mini App | **PENDING** — blocked on manual Edge Fn deploy + n8n import; `scripts/smoke-pablo-generate.sh` is the automated gate. |

## Requirements Coverage

| Requirement | Phase assignment | Status |
|-------------|------------------|--------|
| QUAL-01 (14 gates + loci + suggested_step) | 04-01 | **VERIFIED** |
| QUAL-02 (deterministic tables) | 04-02 | IN PROGRESS (3/6) |
| QUAL-03 (categorical judge + ship router) | 04-01 | **VERIFIED** |
| QUAL-04 (7-step pipeline, LLM only steps 3+7) | 04-04 | PENDING |
| QUAL-05 (5 golden profiles, 5/5 ship) | 04-03 | PENDING |
| QUAL-06 (production cutover) | 04-05 | **ARTIFACTS COMPLETE / DEPLOYMENT PENDING** — wrapper workflow, router rewire, archive, deploy script, and smoke test all committed. Edge Function deploy + n8n import must be executed from a shell with Supabase CLI + env vars (see 04-05-SUMMARY.md "What still requires manual action"). |

## Acceptance Criteria (from 04-CONTEXT.md)

| # | Criterion | Status |
|---|-----------|--------|
| 1 | All 14 hard gates pass on all 5 golden profiles with a free-model tier | PENDING (needs Stream C + D) |
| 2 | End-to-end <$0.15/run on free-model tier, <$0.50 with MEDIUM polish | PENDING (needs Stream D deployment) |
| 3 | `scripts/eval-program.ts` runs full rubric in <2s | **VERIFIED** (measured 2ms on fixture) |
| 4 | `deno test` for Edge Function passes without live services | PENDING (needs Stream D) |
| 5 | New program generation for Pablo completes end-to-end | PENDING (needs Stream E) |

## Re-verification schedule

- **After 04-02 merge:** re-run tables.test.ts exhaustive coverage, mark QUAL-02 VERIFIED
- **After 04-03 merge:** add 5 golden profiles to fixtures, mark QUAL-05 scaffolded
- **After 04-04 merge:** full `eval-all-profiles.ts` run, mark QUAL-04 VERIFIED
- **After 04-05 merge:** smoke-test Pablo end-to-end, mark QUAL-06 VERIFIED → phase complete

## Gaps flagged for follow-up

- Live LLM smoke test deferred — Stream D's first real call will exercise both transports end-to-end
- G09 differentiation (compound vs isolation) deferred — Stream D emits real programs, will decide then
- Trainer review of golden profiles — parallel track during Stream C, not blocking

## Security / safety review

- No user-data mutations in Stream A; entirely offline testing code
- `claudeCodeTransport` uses `permissionMode: 'bypassPermissions'` — acceptable because it only runs in Pablo's dev environment via Max subscription, never deployed
- `openRouterTransport` reads `OPENROUTER_API_KEY` from env — same pattern as Phase 02
- Full security review will be required at Stream E (production cutover); deferred until then
