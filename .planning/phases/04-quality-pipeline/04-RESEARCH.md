---
phase: 04-quality-pipeline
type: research
status: retrofit-from-implementation
authored: 2026-04-14
---

# Phase 04 Research — Quality-First Program Generation

**Note:** This research doc is retrofitted from Stream A's shipped implementation + the decision log embedded in 04-CONTEXT.md. The original research artifacts (`QUALITY-FRAMEWORK.md`, `ULTRATHINK-FRAMEWORK.md`) live at `.planning/QUALITY-FRAMEWORK.md` / `.planning/ULTRATHINK-FRAMEWORK.md` and were the source input for this phase.

## Problem statement

Phase 02 shipped a monolithic n8n program generator: a single Sonnet-4 call with a ~36k-token prompt emitting an 8-week mesocycle as JSON. Post-ship audit revealed that approach is architecturally wrong, not prompt-tunable:

- A workout program is ~150 interdependent decisions (sessions × exercises × weeks × sets). Holding them all coherently in one LLM context window is the failure mode, not the input.
- Most "decisions" are not judgment — they are tabulated: TDEE, macros, rep ranges, rest bands, MEV/MAV/MRV volume landmarks, progression deltas, split selection by frequency, deload timing. Science, not opinion.
- Observed failure modes — silent volume math errors, equipment hallucinations, frequency collapse (5× user requests → 3× delivered), uniform progression, missing deload — are all structural. No prompt change fixes them.
- The current generator costs ~$0.18/run and takes ~2.5min per user. We need <$0.50 and <30s.

## Option space

### Option A — Prompt engineering the monolith

Harder prompts, more few-shot examples, stricter JSON schema.

**Rejected:** 30+ months of industry evidence says monolithic prompts don't improve past a plateau. The failure modes are about context capacity and determinism, neither of which prompt tuning addresses.

### Option B — Multi-agent LLM pipeline (autogen / langgraph style)

Split into N agents, each an LLM call, with a planning/critic agent.

**Rejected:** Swaps one hard-to-debug system for another. Every agent is still a stochastic call. Gating quality still requires an external rubric — so we'd be building the rubric *plus* the agent graph. Build the rubric alone.

### Option C — Deterministic-first pipeline with LLM only where judgment exists (CHOSEN)

Move every tabulated decision into TS tables. LLM has two roles:
- **Exercise picker** (step 3): choose concrete exercises from a pre-filtered whitelist of ≤30 candidates per session slot. Tight schema, narrow judgment.
- **Narrator** (step 7): write coaching notes + program summary from a fully-constructed program. Pure prose generation.

All other steps — profile normalization, structure selection, volume planning, load prescription, nutrition — are pure TS.

**Quality gate:** 14 deterministic hard gates + 4 categorical judge checks on top, with a repair loop that re-runs just the step named by each violation.

## Research inputs — sport science sources

| Domain | Source | Used for |
|--------|--------|----------|
| Volume landmarks (MEV/MAV/MRV) | Israetel RP (2017–2023); Schoenfeld meta-analyses (2017, 2019) | volume-landmarks.ts |
| Hypertrophy dose-response | Schoenfeld et al. 2017; 2019 | G03, G05 |
| Rep-range → outcome mapping | Helms, Morgan, Valdez "The Muscle & Strength Pyramids" | scaffold.ts, G08 |
| Rest periods by intensity | Grgic et al. 2018 meta | scaffold.ts, G12 |
| Progression models | Zourdos (RIR); Helms (block); Rhea (DUP) | progression.ts, G09 |
| Deload necessity | Israetel; Helms; general consensus ≥4wk mesos | G10 |
| Injury contraindications | McGill (spine); Cook (movement); Escamilla (joint biomech) | contraindications.ts, G07 |
| Exercise ordering (compound→iso) | Simão et al. 2012; NSCA guidelines | G11 |
| Session duration estimation | Schoenfeld rest tempo averages; 3.5s/rep working estimate | G06 |
| TDEE / macros | Mifflin-St Jeor (1990); ISSN protein position stand (2017) | step 6, G14 |

## Research inputs — LLM architecture

### Judge as categorical, not scalar

Prior practice (e.g. "GPTScore") uses scalar 1–10. **Rejected because:** scores drift across calls, are not comparable across prompts, and a ship/regenerate threshold on scalar requires calibration data we don't have.

**Chosen:** categorical {none, minor, major} per axis, with a hard rule `≥2 majors → refuse_and_ask, 1 major → regenerate, else ship`. Categorical is robust to LLM variance and requires no threshold tuning.

### Transport abstraction

Dev-time eval cycles will be frequent. OpenRouter + pay-per-call punishes iteration.

**Chosen:** dual-transport. `claude-code` transport uses `@anthropic-ai/claude-agent-sdk` (Claude Max subscription, flat-rate Opus 4.6) for dev iteration; `openrouter` transport for production with tier-routed model selection. Same `Transport` type signature, selectable by env var or CLI flag.

### JSON-pointer loci + suggested_step routing

Each violation carries `locus: '/weeks/0/sessions/1/exercises/2'` and `suggested_step: 2|3|4|5|7`. This lets the repair loop re-run the minimum affected step instead of regenerating the whole program. Novel design choice for this phase — directly addresses the cost/latency target (<$0.50, <30s).

## Key decisions locked

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | 14 hard gates | Closed set; covers every observed failure mode from Phase 02 generator + every sport-science invariant |
| 2 | 4 categorical judge checks | Covers the remaining judgment axes (exercise selection, progression coherence, narrative, injury ack) in a single LLM call |
| 3 | Periodization model selected deterministically by (experience × goal) | Beginners → linear, intermediate hypertrophy → DUP, advanced strength → block |
| 4 | Supabase Edge Function runtime | Deno, `deno test`-able, no n8n plumbing for the generator itself; n8n retained as thin wrapper for observability/retries only |
| 5 | Golden test profiles — system generated, trainer reviewed | Pablo has a trainer friend who can review profiles 1–4; profile 5 is Pablo himself |
| 6 | Dev vs prod LLM routing — Max SDK (dev) + OpenRouter (prod) | Dev iteration on flat-rate Opus 4.6 via Max; prod on cheap tier-routed models (Gemini Flash / Haiku 4.5) |

## Open questions resolved during Stream A

- **Should G09 detect differentiated progression (compound vs isolation)?** Deferred. Currently G09 only catches stagnant; differentiation needs real generated programs first.
- **Should G10 allow deload in week 7 or 8?** No — `weeks 4–6` is the standard; later deload indicates a volume planning error.
- **Should the judge receive the raw program or a summary?** Raw. Saves a summarization step and lets the judge see loci.
- **Should `shipDecision` consider minor concerns?** No — minor is "suboptimal but safe", not a regenerate trigger.

## Open questions for Stream D

- How aggressively should step 3 narrow the whitelist? Target ≤30 candidates per slot, but the SQL filter may need tuning for tiny equipment sets (e.g. bodyweight-only users may have <30 candidates total for some slots).
- What's the retry budget for LLM calls within step 3? Current thinking: 1 retry on JSON parse error, 0 retries on substring-miss (deterministic substitution instead).
- Does step 7 (narrate) need a separate structural JSON or can prose go into `program.summary` / `coaching_notes_by_exercise_id`? Current thinking: the latter — keep the program schema flat.

## Open questions for Stream E

- Keep n8n in the path as a thin wrapper, or call the Edge Function directly from the Telegram webhook? Current plan: keep n8n as the wrapper for observability, Error Trigger routing, and easy rollback.
- Soft-delete or hard-delete old programs when a new one is generated? Soft-delete (`ended_at = now()`) — preserves history for progress tracking.

## Exit criteria for this research doc

Research is "done enough" when Stream D has a clear input spec (7 steps, tables it consumes, LLM calls it makes, gate/judge it runs). That spec exists in 04-04-PLAN.md.

Any further research lives in per-stream PLANs or inline in gates.ts / tables/ comments.
