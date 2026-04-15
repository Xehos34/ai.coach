---
phase: 04-quality-pipeline
plan: 01
subsystem: rubric-eval
tags: [deno, typescript, llm-judge, openrouter, claude-agent-sdk, gates, rubric]

# Dependency graph
requires: []
provides:
  - "supabase/functions/_shared/rubric/types.ts — shared types (GeneratedProgram, NormalizedProfile, Violation, Gate, JudgeResult, EvalReport)"
  - "supabase/functions/_shared/rubric/gates.ts — 14 deterministic hard gates G01–G14 + runAllGates(program, profile, whitelist) entry point"
  - "supabase/functions/_shared/rubric/judge.ts — runJudge() single MEDIUM-tier call + shipDecision() router"
  - "supabase/functions/_shared/rubric/fixtures.ts — builders for clean minimal program satisfying every gate"
  - "supabase/functions/_shared/rubric/gates.test.ts — 29 Deno tests, 1 pass + 1 fail per gate (3 for G14)"
  - "scripts/lib/llm-transport.ts — dual transport: claudeCodeTransport (Agent SDK / Opus via Max) + openRouterTransport (tier-routed) + extractJson helper"
  - "scripts/eval-program.ts — CLI with --profile --program [--llm] [--skip-judge] [--whitelist] and pass/fail table + ship recommendation"
affects: [04-02, 04-03, 04-04, 04-05]

# Tech tracking
tech-stack:
  added: [deno, npm:@anthropic-ai/claude-agent-sdk@0.1.0]
  patterns:
    - "JSON-pointer loci on every violation ('/weeks/0/sessions/1/exercises/2') — lets repair loop target minimum scope"
    - "suggested_step (2|3|4|5|7) on every violation — repair loop is table-driven"
    - "Categorical judge output (none|minor|major), never scalar — prevents score drift"
    - "Transport is a function type, not a class — no lifecycle, trivial test mocking"
    - "G03 only enforces MEV for muscles appearing as muscle_primary that week — secondary exposure does not count against MEV"

key-files:
  created:
    - supabase/functions/_shared/rubric/types.ts
    - supabase/functions/_shared/rubric/gates.ts
    - supabase/functions/_shared/rubric/judge.ts
    - supabase/functions/_shared/rubric/fixtures.ts
    - supabase/functions/_shared/rubric/gates.test.ts
    - scripts/lib/llm-transport.ts
    - scripts/eval-program.ts
  modified: []

key-decisions:
  - "14 hard gates + 4 judge checks — closed set, covers every observed Phase 02 generator failure mode + every sport-science invariant"
  - "Dual transport: Claude Agent SDK (dev, Max flat-rate Opus 4.6) + OpenRouter (prod, tier-routed Gemini Flash / Haiku 4.5)"
  - "JSON-pointer loci + suggested_step for table-driven repair loop — novel design choice addressing <$0.50 <30s target"
  - "shipDecision deterministic router: BLOCK → regenerate, ≥2 majors → refuse_and_ask, 1 major → regenerate, else ship"
  - "Categorical judge (none/minor/major), not scalar — robust to LLM variance, no threshold tuning"

verification:
  - command: "deno test --allow-read --no-check supabase/functions/_shared/rubric/gates.test.ts"
    expected: "ok | 29 passed | 0 failed"
    actual: "ok | 29 passed | 0 failed (13ms)"
  - command: "deno run --allow-read --allow-env --no-check scripts/eval-program.ts --profile <fixture> --program <fixture> --skip-judge"
    expected: "14/14 gates PASS, ship recommendation"
    actual: "14/14 PASS in 2ms, recommendation: ship"
---

# 04-01 Summary — Rubric & Eval Harness (Stream A)

**Completed:** 2026-04-14

## Outcome

Programmatic grader that scores any program JSON against 14 hard gates + 4 judged checks. Deterministic part runs in <2s with no external calls. Judged-checks transport supports both Claude Agent SDK (dev, Max subscription) and OpenRouter (prod).

The entire rubric stack is now importable by Stream D's Edge Function orchestrator — gates and judge are runtime-agnostic.

## Hard gates shipped (14)

| ID  | Gate                                      | Severity | Table consumed     |
|-----|-------------------------------------------|----------|--------------------|
| G01 | Exercise IDs in whitelist                 | BLOCK    | runtime whitelist  |
| G02 | Equipment subset of user's                | BLOCK    | —                  |
| G03 | Weekly sets per primary-trained muscle in MEV–MRV | BLOCK | volume-landmarks.ts |
| G04 | Sessions/week matches user frequency      | BLOCK    | —                  |
| G05 | ≥2×/wk per muscle for hypertrophy         | BLOCK    | —                  |
| G06 | Session duration ≤ user × 1.15            | BLOCK    | estimate inline    |
| G07 | No injury-contraindicated exercises       | BLOCK    | contraindications.ts |
| G08 | Rep ranges match goal ≥60% of sets        | BLOCK    | scaffold.ts        |
| G09 | Progression present (stagnant ≤50%)       | BLOCK    | —                  |
| G10 | Deload in weeks 4–6 with ≥20% volume dip  | FLAG     | —                  |
| G11 | Compounds before isolation within session | FLAG     | —                  |
| G12 | Rest matches (reps × category) band       | FLAG     | scaffold.ts        |
| G13 | Schema invariants hold                    | BLOCK    | —                  |
| G14 | Nutrition macros align with goal          | BLOCK    | Mifflin + goal adj |

## Judge shipped (4 categorical checks)

- **J1** exercise_selection — goal/equipment/experience appropriateness
- **J2** progression_coherence — uniform or chaotic progressions are concerns
- **J3** narrative_quality — specific/actionable vs generic filler (skipped pre-step-7)
- **J4** injury_acknowledgment — volume modulation, cue emphasis, substitutions

Plus `overall_concerns[]` and `specific_edits[]` with `step_to_rerun ∈ {2,3,4,5,7}`.

## Decisions and their consequences

- **JSON-pointer loci** → repair loop has minimum scope; Stream D can re-run just the affected step
- **`suggested_step` on every violation** → repair function is a switch statement, not an LLM call
- **Categorical judge** → `shipDecision()` is 5 lines, no calibration needed
- **G03 primary-only enforcement** → secondary-muscle exposure from plank/pull-up/etc. doesn't spuriously trigger MEV-floor violations
- **Transport as function type** → Stream D's unit tests pass a mock lambda, no DI framework

## Known gaps (deferred)

- Live LLM smoke test — requires `OPENROUTER_API_KEY` or `claude login`; deferred until Stream D needs real calls
- G09 differentiated progression (compound vs isolation) — currently only catches stagnant; differentiation waits for real generated programs from Stream D
- Transport retry policy — neither transport retries yet; Stream D will wrap with retry when making many step-3 calls

## What unblocks

- 04-02 (Stream B tables) can now lean on these types; B's helpers are consumed by G03/G07/G08/G12
- 04-03 (Stream C golden profiles) can use `eval-program.ts` as its acceptance harness
- 04-04 (Stream D Edge Function) can `import { runAllGates, runJudge, shipDecision }` directly — all three are Deno-native
