# Roadmap: FitCoach AI

## Overview

FitCoach AI is built foundation-first: secure infrastructure and the exercise database must exist before any AI feature is meaningful. From there, the bot delivers the core coaching promise (onboarding + program generation), the Mini App makes it a daily habit (workout logging), and the final phase adds the full feedback loop (nutrition, progress tracking, weekly AI check-ins, and automation). The result is a complete AI fitness coach delivered through Telegram.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation** - Supabase schema, RLS, auth, and 2,500-exercise RAG database with HNSW-indexed embeddings (completed 2026-03-20)
- [x] **Phase 2: Bot + Program Generation** - Telegram bot with onboarding, AI workout program generation, and operational infrastructure (completed 2026-03-21)
- [ ] **Phase 3: Mini App + Workout Loop** - React Mini App with full daily workout session experience
- [ ] **Phase 4: Quality-First Program Generation Pipeline** - Replace monolithic n8n generator with deterministic-first Edge Function pipeline (14 hard gates + 4 judged checks, dev on Max/Opus, prod on free models)
- [ ] **Phase 5: Nutrition, Progress, and Intelligence** - Meal logging, progress tracking, weekly AI check-ins, and n8n automation

## Phase Details

### Phase 1: Foundation
**Goal**: The backend infrastructure is secure and the exercise database is searchable — every subsequent AI feature can be built on top without rework
**Depends on**: Nothing (first phase)
**Requirements**: FOUN-01, FOUN-02, FOUN-03, FOUN-04, EXDB-01, EXDB-02, EXDB-03, EXDB-04
**Success Criteria** (what must be TRUE):
  1. Supabase schema is deployed with all tables, pgvector, pg_trgm, and unaccent extensions active and HNSW index verified via EXPLAIN ANALYZE
  2. Attempting to read another user's data via the anon key returns an empty result (RLS enforced on every user-data table)
  3. Telegram initData sent to the telegram-auth Edge Function returns a valid Supabase JWT; tampered or expired initData is rejected
  4. Supabase Auth is configured for web app email/password login and user_telegram_accounts links Telegram identity to Supabase user
  5. Hybrid search query over the exercise database returns semantically relevant results with exact name matches ranked correctly (RRF fusion working)
**Plans**: 6 plans

Plans:
- [x] 01-01-PLAN.md — Test scaffold (6 validation bash scripts for all phase requirements)
- [x] 01-02-PLAN.md — Schema + RLS migrations (001_initial_schema.sql, 002_rls_policies.sql)
- [x] 01-03-PLAN.md — Telegram auth Edge Function (validate-telegram + Deno tests)
- [x] 01-04-PLAN.md — Exercise seed + database functions (exercises.json, 003_functions.sql, 004_seed_exercises.sql)
- [x] 01-05-PLAN.md — Knowledge base seed (knowledge_base.json, 005_seed_knowledge_base.sql)
- [x] 01-06-PLAN.md — Deployment + n8n embedding workflow + HNSW verification

### Phase 2: Bot + Program Generation
**Goal**: A new user can open the bot, complete onboarding, and receive a personalized multi-week workout program — the core product promise is delivered end-to-end
**Depends on**: Phase 1
**Requirements**: ONBR-01, ONBR-02, ONBR-03, TGBT-01, TGBT-02, TGBT-03, WKPR-01, WKPR-02, WKPR-03, WKPR-04, AUTO-04, AUTO-05, ERRH-01, ERRH-02, ERRH-03
**Success Criteria** (what must be TRUE):
  1. User can complete the full conversational onboarding (all 9 sections) and see their calculated BMR, TDEE, and macro targets in a profile summary before confirming
  2. After confirming the profile, a personalized multi-week workout program is generated with exercise-level detail and all exercise IDs resolve to real entries in the exercises table
  3. Generated programs respect the user's equipment, schedule, experience level, and injury limitations, with volume constrained within MEV-MRV bounds
  4. All bot commands (/start, /workout, /log, /weight, /progress, /program, /nutrition, /exercises, /recipes, /settings, /help) route correctly via the single webhook router
  5. AI API failures retry 3 times with exponential backoff, per-call costs are logged to conversation_history, and a user-facing error message is shown if all retries fail
**Plans**: 5 plans

Plans:
- [ ] 02-01-PLAN.md — Test scaffold + Error Trigger workflow (unit tests for TDEE/validation/volume + n8n error catcher)
- [ ] 02-02-PLAN.md — Message Router + Command Handler (Telegram webhook, intent classification, all 11 commands)
- [ ] 02-03-PLAN.md — Onboarding Agent (9-step conversational state machine with TDEE/macro calculation)
- [ ] 02-04-PLAN.md — Program Generator (exercise filtering, HARD-tier AI, validation, DB insertion, overview display)
- [ ] 02-05-PLAN.md — Wiring + integration tests + human verification (connect all workflows, end-to-end test)

### Phase 3: Mini App + Workout Loop
**Goal**: User can open the Telegram Mini App and conduct a full workout session — viewing exercises with demos, logging sets with RPE, tracking rest, and seeing auto-progression recommendations
**Depends on**: Phase 2
**Requirements**: WKCO-01, WKCO-02, WKCO-03, WKCO-04, WKCO-05, WKCO-06, WKCO-07, TGMA-01, TGMA-02, TGMA-03, TGMA-04, TGMA-05
**Success Criteria** (what must be TRUE):
  1. User can start today's workout from the Mini App dashboard and proceed through each exercise with form cues and video demos visible
  2. User can log a set via natural language in Telegram ("80kg x 8 rpe 8") and via the Mini App UI — both methods persist the set and update the session
  3. Rest timer is available between sets in the active workout session page
  4. After completing a session, estimated 1RM is calculated for logged lifts and stored as a strength benchmark
  5. Auto-progression recommends adjusted weight for the next session based on RPE trends from the last 3+ sessions
**Plans**: 8 plans

Plans:
- [x] 03-01-PLAN.md — Test infrastructure (pin guard, quick/full aggregators, regex parser tests, SQL harness stubs)
- [x] 03-02-PLAN.md — Server primitives (migrations 006–010: rest_timers, current_exercise_id, get_recommended_weight, finalize_workout_session, pg_cron dispatcher + telegram-notify Edge Function)
- [x] 03-03-PLAN.md — Mini App scaffold (React 18 + Vite 5 + Tailwind 3 + sdk-react 2.0.25, auth bootstrap, ThemeBridge, router shell, tests)
- [x] 03-04-PLAN.md — Dashboard page (TGMA-02, shadcn primitives, useToday/useStreak hooks, START flow)
- [x] 03-05-PLAN.md — Active Workout page (WKCO-01/03/04/05/06/07 + TGMA-04, optimistic set logging, rest timer sheet, auto-progression pre-fill, finish flow with PR detection, Realtime subscription for coach swaps)
- [x] 03-06-PLAN.md — Exercise Library + Workout History pages (TGMA-03, TGMA-05, hybrid search, detail sheet with sparkline, reverse-chron history with PR badges, session detail drill-down)
- [x] 03-07-PLAN.md — n8n workflows (WKCO-02/04: set-log handler with regex + LLM fallback, coach-swap handler with MEDIUM-tier reasoning, phase2-message-router patch)
- [ ] 03-08-PLAN.md — E2E verification + deployment (Playwright against mocks, deploy-phase-3.sh, manual verification checklist, human sign-off checkpoint)

### Phase 4: Quality-First Program Generation Pipeline
**Goal**: Replace the monolithic n8n program generator with a decomposed, deterministic-first Supabase Edge Function pipeline — enforceable by a 14-gate rubric + 4 categorical judged checks, runnable on free-tier LLMs by default
**Depends on**: Phase 3 (Mini App workout loop must exist to consume generated programs)
**Requirements**: (new — to be added to PROJECT.md) QUAL-01..QUAL-06 covering rubric coverage, golden-profile pass rate, cost ceiling, latency, refusal UX, trainer sign-off
**Success Criteria** (what must be TRUE):
  1. All 14 hard gates pass on all 5 golden profiles using a free-tier LLM (Gemini 2.5 Flash / GPT-4.1-mini)
  2. End-to-end program generation costs <$0.15/run on free tier, <$0.50/run with MEDIUM fallback
  3. `scripts/eval-program.ts` runs the full rubric locally against any program JSON in <2s, with dual transport (Claude Agent SDK for dev / OpenRouter for prod)
  4. `deno test` for the Edge Function passes without hitting any live service (mocked LLM + DB)
  5. Pablo's onboarding webhook is flipped from n8n (`7kolITvyVvrTN9UO`) to the Edge Function, generates a program end-to-end, and a session is playable in the existing workout-loop UI
**Plans**: 6 (streams A–E complete; 04-06 is the deterministic rewrite pivot)

Plans:
- [x] 04-01-PLAN.md — Streams A (rubric/eval harness), B (deterministic tables), C (golden profiles), D (Edge Function pipeline), E (integration)
- [x] 04-02-PLAN.md — Rubric + eval harness (Stream A)
- [x] 04-03-PLAN.md — Golden profiles + trainer review cases (Stream C)
- [x] 04-04-PLAN.md — Edge Function pipeline with LLM picker + 22-gate rubric + repair loop (Stream D)
- [x] 04-05-PLAN.md — n8n router cutover to Edge Function (Stream E)
- [ ] 04-06-PLAN.md — Deterministic rewrite: rip out LLM picker + clamp + repair, replace with lookup tables; shrink rubric to smoke test

### Phase 5: Nutrition, Progress, and Intelligence
**Goal**: The daily feedback loop is complete — user can track meals, see macro progress, review weight and strength trends, receive weekly AI check-ins, and be reminded by automated n8n workflows
**Depends on**: Phase 4
**Requirements**: NUTR-01, NUTR-02, NUTR-03, NUTR-04, RCPE-01, RCPE-02, RCPE-03, PROG-01, PROG-02, PROG-03, PROG-04, PROG-05, AINT-01, AINT-02, AINT-03, AUTO-01, AUTO-02, AUTO-03, TGMA-06, TGMA-07, TGMA-08, TGMA-09, TGMA-10
**Success Criteria** (what must be TRUE):
  1. User can log a meal via natural language in Telegram and macros are resolved against USDA FoodData Central API (not LLM estimation); daily macro summary shows consumed vs target
  2. User can browse and request AI-generated recipes matching their macro targets, save a recipe, and log it as a meal with one action
  3. User can log weight and body measurements, view a weight chart with 7-day moving average, and upload progress photos — all reflected in the Mini App progress page
  4. Weekly AI check-in message is sent every Sunday evening with analysis of weight trends, macro adherence, and RPE averages, including actionable recommendations
  5. Scheduled n8n workflows send workout day reminders, end-of-day nutrition summaries, and deload recommendations when rolling RPE exceeds threshold
**Plans**: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 6/6 | Complete    | 2026-03-20 |
| 2. Bot + Program Generation | 5/5 | Complete   | 2026-03-21 |
| 3. Mini App + Workout Loop | 7/8 | Executing   | - |
| 4. Quality-First Program Generation Pipeline | 5/6 | Executing (04-06 pivot: deterministic rewrite) | - |
| 5. Nutrition, Progress, and Intelligence | 0/TBD | Not started | - |
