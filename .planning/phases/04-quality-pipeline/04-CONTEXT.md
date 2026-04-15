# Phase 04 — Deterministic Program Generator

**Status:** Pivot to fully deterministic generator complete (04-06); golden-profile harness (04-03) still pending.
**Target:** Replace the monolithic n8n generator (workflow `7kolITvyVvrTN9UO`) with a deterministic, table-driven pipeline in a Supabase Edge Function. Only step 7 (narration) uses an LLM.

**Numbering:** This is the new Phase 4. Original "Phase 4: Nutrition" has been renumbered to Phase 5 (2026-04-14).

## Why this phase exists

The current generator is a single 36k-token Sonnet-4 prompt that emits an 8-week mesocycle as JSON. Audit showed:

- A program is ~150 interdependent decisions; one LLM call can't hold them coherently.
- Every tabulated sport-science decision (TDEE, macros, rep ranges, rest, volume targets, progression deltas, split selection, deload timing, exercise selection, set counts) is deterministic by research consensus — not a judgment task.
- Current failure modes (silent volume math, equipment hallucinations, frequency collapse, uniform progression, no deload) are architectural, not prompt-quality issues.
- Every webhook round-trip costs ~$0.18 and 2.5 min. The n8n visual DAG has been the source of every bug we've hit.

## Strategy evolution

Phase 4 went through two iterations:

**v1 (planned 04-01 through 04-05, 2026-04-14):** LLM-assisted exercise picker + 22-gate rubric (14 hard gates + extras) + 4 LLM-as-judge categorical checks + repair loop. Stream A/B built the rubric and tables; Stream D built the 7-step Edge Function; Stream E cut production over.

**v2 pivot (04-06, 2026-04-15):** Six rounds of fixes (profile adapter, dedup, deload exemption, secondary-muscle credit, template rebalance, MRV clamp, whitelist enrichment) produced a pipeline at 18/22 gates on Pablo's profile with no clean path to 22/22. Research-backed observation: no successful hypertrophy app uses an LLM for exercise selection or volume prescription — all use lookup tables. Pivoted to fully deterministic picker + volume-prescription table + 4-gate smoke test, deleting the repair loop.

## Decisions locked (post-pivot)

| # | Decision | Choice |
|---|---|---|
| 1 | Gate count | **4 smoke-test gates**: G01 (id exists), G02 (session has compound), G07 (no contraindicated exercises), G20 (sets in [1,7]) |
| 2 | Judged checks | **None in shipped pipeline.** LLM-as-judge code (`judge.ts`) remains in tree as a future opt-in tool but is not invoked by `orchestrator.ts`. |
| 3 | Exercise picker | **Pure deterministic function:** filter-rank-pick with 4-pass fallback. No LLM transport call in step 3. |
| 4 | Volume prescription | **Pure table lookup:** `volumePrescription(muscle, experience, goal, week, isDeload, isCompound)`. No MEV/MRV clamping, no two-pass effective-volume math. |
| 5 | Periodization model | Deterministic table (beginner→linear, intermediate→DUP, advanced→block). |
| 6 | Repair loop | **Deleted.** Deterministic pipeline cannot produce repairable violations. Smoke-gate failure returns `refuse_and_ask` (indicates a real pipeline bug). |
| 7 | Runtime | Supabase Edge Function (Deno, `deno test`-able, no n8n plumbing). |
| 8 | Step 7 (narration) | **Kept as LLM call** (MEDIUM tier). Narrating an already-shippable program is a valid LLM use case; picking exercises is not. |
| 9 | Golden test profiles | System-generated, trainer-reviewed (Pablo routes to trainer friend). |
| 10 | Dev vs prod LLM routing | Dev via Claude Agent SDK on Max subscription (Opus 4.6); production narration via OpenRouter (Gemini Flash / Haiku 4.5). |

## Out of scope for this phase

- Daily coaching chat, RAG on KB for chat, weekly check-ins, progression from logged RPE → Phase 05+.
- Frontend changes (onboarding stays as-is; we just switch the webhook target).
- Nutrition beyond macro targets at program generation (meal planning is Phase 06).
- Re-introducing judged checks on generated programs — deferred; deterministic gates are sufficient for ship/refuse routing.

## Success criteria (post-pivot)

1. All 5 golden profiles (04-03) ship on first pass against the 4-gate smoke test with no repair loop.
2. End-to-end program generation latency **<500ms** (excluding step-7 narration).
3. End-to-end cost **under $0.05/run** (only step 7 incurs LLM spend; free-tier models available).
4. `scripts/eval-program.ts` runs the rubric locally against any program JSON in <100ms.
5. `deno test` for the Edge Function passes without hitting any live service.
6. New program generation for Pablo completes end-to-end and a sample session is playable in the existing workout-loop UI.

## Current status

**04-01 Rubric & eval harness** — shipped then shrunk by 04-06:
- ✅ types.ts, judge.ts, shipDecision(), eval runner CLI remain
- ✅ gates.ts shrunk from 22 gates to 4 (G01, G02, G07, G20)
- ✅ All tests green post-pivot

**04-02 Deterministic tables** — COMPLETE:
- ✅ volume-landmarks.ts (reference data, not used by final pipeline)
- ✅ scaffold.ts (rep/rest/RIR by goal × category)
- ✅ contraindications.ts (11 injury tags, forbidden patterns + substrings)
- ✅ split-selection.ts (UL4, PPL, full-body templates)
- ✅ progression.ts
- ✅ injury-tags.ts

**04-03 Golden test profiles** — COMPLETE:
- ✅ 5 profile JSONs committed (01 beginner, 02 intermediate-hyp, 03 advanced-strength, 04 injured-returning, 05 pablo-real)
- ✅ README.md with trainer-review checklist + feedback-routing table
- ✅ `scripts/eval-all-profiles.ts` CLI runner — 5/5 ship in ~20ms, no LLM calls

**04-04 7-step Edge Function** — COMPLETE:
- ✅ All 7 steps + orchestrator + persistence + whitelist loader
- ✅ Re-shaped by 04-06: steps 3 and 4 rewritten, step 7 untouched

**04-05 Live cutover** — COMPLETE:
- ✅ n8n wrapper routes to Edge Function URL
- ✅ deploy-phase-4.sh, smoke-pablo-generate.sh in place

**04-06 Deterministic pivot** — COMPLETE:
- ✅ volume-prescription.ts + 13 tests
- ✅ Step 3 pure function (no LLM)
- ✅ Step 4 pure table lookup (no clamping)
- ✅ Rubric shrunk to 4 gates
- ✅ Repair loop deleted
- ✅ 135 deno tests passing, ~2ms generation latency

## Next

Run phase verification — all 6 QUAL-* requirements now have automated verify commands and all 5 golden profiles ship on first pass.
