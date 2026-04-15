# Phase 04 — Quality-First Program Generation Pipeline

**Status:** Planning / Stream A+B partially implemented
**Target:** Replace the monolithic n8n generator (workflow `7kolITvyVvrTN9UO`) with a decomposed, deterministic-first pipeline in a Supabase Edge Function.

**Numbering:** This is the new Phase 4. Original "Phase 4: Nutrition" has been renumbered to Phase 5 (2026-04-14).

## Why this phase exists

The current generator is a single 36k-token Sonnet-4 prompt that emits an 8-week mesocycle as JSON. Audit (see `QUALITY-FRAMEWORK.md` + `ULTRATHINK-FRAMEWORK.md` — **to be re-authored**, original drafts lost in worktree) showed:

- A program is ~150 interdependent decisions; one LLM call can't hold them coherently.
- Most "decisions" (TDEE, macros, rep ranges, rest, volume targets, progression deltas, split selection, deload timing) are tabulated in sport-science literature — deterministic, not judgment.
- Current failure modes (silent volume math, equipment hallucinations, frequency collapse, uniform progression, no deload) are all architectural, not prompt-quality issues.
- Every webhook round-trip costs ~$0.18 and 2.5 min. The n8n visual DAG has been the source of every bug we've hit.

## Decisions locked

| # | Decision | Choice |
|---|---|---|
| 1 | Hard-gate rubric size | **14 deterministic gates** (G01–G14) |
| 2 | Judged checks (LLM-as-judge) | **4 structured, categorical** (exercise-selection, progression, narrative, injury-acknowledgment) |
| 3 | Periodization model selection | Deterministic table (beginner→linear, intermediate→DUP/block, advanced→block) |
| 4 | Runtime | Supabase Edge Function (Deno, `deno test`-able, no n8n plumbing) |
| 5 | Golden test profiles | System-generated, trainer-reviewed (Pablo will route to trainer friend) |
| 6 | Dev vs prod LLM routing | **Option B** — dev iteration via Claude Agent SDK on Max subscription (Opus 4.6, flat-rate); production via OpenRouter (Gemini Flash / Haiku 4.5). |

## Out of scope for this phase

- Daily coaching chat, RAG on KB for chat, weekly check-ins, progression from logged RPE → Phase 05+.
- Frontend changes (onboarding stays as-is; we just switch the webhook target).
- Nutrition beyond macro targets at program generation (meal planning is Phase 06).

## Success criteria

1. All 14 hard gates pass on all 5 golden profiles with a **free model tier** (Gemini Flash or GPT-4.1-mini) before any Sonnet/Opus usage.
2. End-to-end program generation under **$0.15/run** on the free-model tier; under **$0.50/run** with MEDIUM tier for final polish.
3. `scripts/eval-program.ts` runs the full rubric locally against any program JSON in <2s.
4. `deno test` for the Edge Function passes without hitting any live service (mocked LLM + DB).
5. New program generation for Pablo completes end-to-end and a sample session is playable in the existing workout-loop UI.

## Current status

**Stream A (Rubric & eval harness)** — COMPLETE 2026-04-14:
- ✅ A1 types — `supabase/functions/_shared/rubric/types.ts`
- ✅ A2 14 hard gates — `supabase/functions/_shared/rubric/gates.ts`
- ✅ A3 judge — `supabase/functions/_shared/rubric/judge.ts` (+ `shipDecision()`)
- ✅ A5 dual-transport LLM adapter — `scripts/lib/llm-transport.ts`
- ✅ A6 unit tests — `supabase/functions/_shared/rubric/gates.test.ts` (29/29 Deno tests pass)
- ✅ A7 eval runner CLI — `scripts/eval-program.ts` (14/14 green on fixture in 2ms)

**Stream B (Deterministic tables)** — partially implemented 2026-04-14:
- ✅ B1 volume-landmarks.ts (MEV/MAV/MRV, 51 rows)
- ✅ B2 scaffold.ts (rep/rest/RIR by goal × category)
- ✅ B4 contraindications.ts (11 injury tags, forbidden patterns + substrings)
- ⏳ B3 split-selection.ts
- ⏳ B5 progression.ts
- ⏳ B6 injury-tags.ts vocabulary file (closed set already in `types.ts::InjuryTag`)

**Streams C/D/E** — not started.

## Next

See `04-01-PLAN.md` for full task breakdown with dependencies.
