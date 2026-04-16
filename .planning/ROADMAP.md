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
- [x] **Phase 3: Mini App + Workout Loop** - React Mini App with full daily workout session experience (completed 2026-04-15; 5/5 automated success criteria verified; 5 human-device items accepted via live Phase 5/6 deployment)
- [x] **Phase 4: Quality-First Program Generation Pipeline** - Replace monolithic n8n generator with deterministic Edge Function pipeline (4-gate smoke test post-04-06 pivot; only step-7 narration uses LLM)
- [x] **Phase 5: Generator Hygiene + Week Calendar + Dashboard v2** - Fix scheduled_date + duplicate-active bugs, add week calendar, build dashboard widgets (stats, volume bars, heatmap, PRs, recent workouts, muscle recovery map) (completed 2026-04-16)
- [x] **Phase 6: In-Session AI Coach** - Streaming coach chat inside Active Workout with full context (current session, history, program, profile, KB RAG), quick-action chips, set-row redesign (completed 2026-04-16; all 8 UAT gaps closed in 06-05)
- [ ] **Phase 7: Social / XP / Leaderboard** - Friend invite via Telegram deep-link, XP event table + rubric, friends-scope leaderboard widget, streak/XP header chrome
- [ ] **Phase 8: Nutrition, Progress, and Intelligence** - Meal logging, progress tracking, weekly AI check-ins, and n8n automation (was Phase 5)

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
- [x] 03-02-PLAN.md — Server primitives (migrations 006-010: rest_timers, current_exercise_id, get_recommended_weight, finalize_workout_session, pg_cron dispatcher + telegram-notify Edge Function)
- [x] 03-03-PLAN.md — Mini App scaffold (React 18 + Vite 5 + Tailwind 3 + sdk-react 2.0.25, auth bootstrap, ThemeBridge, router shell, tests)
- [x] 03-04-PLAN.md — Dashboard page (TGMA-02, shadcn primitives, useToday/useStreak hooks, START flow)
- [x] 03-05-PLAN.md — Active Workout page (WKCO-01/03/04/05/06/07 + TGMA-04, optimistic set logging, rest timer sheet, auto-progression pre-fill, finish flow with PR detection, Realtime subscription for coach swaps)
- [x] 03-06-PLAN.md — Exercise Library + Workout History pages (TGMA-03, TGMA-05, hybrid search, detail sheet with sparkline, reverse-chron history with PR badges, session detail drill-down)
- [x] 03-07-PLAN.md — n8n workflows (WKCO-02/04: set-log handler with regex + LLM fallback, coach-swap handler with MEDIUM-tier reasoning, phase2-message-router patch)
- [x] 03-08-PLAN.md — E2E verification + deployment (Playwright against mocks, deploy-phase-3.sh, manual verification checklist, human sign-off checkpoint)

### Phase 4: Quality-First Program Generation Pipeline
**Goal**: Replace the monolithic n8n program generator with a fully deterministic Supabase Edge Function pipeline — 4-gate smoke test, single-pass, only step-7 narration uses an LLM
**Depends on**: Phase 3 (Mini App workout loop must exist to consume generated programs)
**Requirements**: QUAL-01..QUAL-06 — all satisfied per `04-VERIFICATION.md`
**Status**: COMPLETE (verified 2026-04-15, 6/6 must-haves passed)
**Success Criteria** (what is TRUE post-pivot):
  1. All 5 golden profiles ship on first pass against the 4-gate smoke test (G01/G02/G07/G20); no repair loop
  2. End-to-end generation cost <=\$0.05/run — only step-7 narration incurs LLM spend
  3. `scripts/eval-all-profiles.ts` runs the 4-gate rubric locally against all 5 profiles in ~20ms, no network
  4. `deno test` for the Edge Function passes (135 tests) without hitting any live service
  5. Pablo's onboarding webhook is flipped from n8n (`7kolITvyVvrTN9UO`) to the Edge Function, live cutover verified in 04-05
**Plans**: 6 (all complete; 04-06 was the deterministic rewrite pivot)

Plans:
- [x] 04-01-PLAN.md — Streams A (rubric/eval harness), B (deterministic tables), C (golden profiles), D (Edge Function pipeline), E (integration)
- [x] 04-02-PLAN.md — Rubric + eval harness (Stream A)
- [x] 04-03-PLAN.md — Golden profiles + trainer review cases (Stream C)
- [x] 04-04-PLAN.md — Edge Function pipeline with LLM picker + 22-gate rubric + repair loop (Stream D)
- [x] 04-05-PLAN.md — n8n router cutover to Edge Function (Stream E)
- [x] 04-06-PLAN.md — Deterministic rewrite: rip out LLM picker + clamp + repair, replace with lookup tables; shrink rubric to smoke test

### Phase 5: Generator Hygiene + Week Calendar + Dashboard v2
**Goal**: The dashboard is a real command center — user sees the whole training week at a glance, reviews strength and volume trends, tracks recovery per muscle, and the program generator stops shipping broken programs (undated sessions, duplicate active programs).
**Depends on**: Phase 3 (Mini App) and Phase 4 (deterministic generator)
**Requirements**: GEN-HYG-01, GEN-HYG-02, GEN-HYG-03, CAL-01, CAL-02, CAL-03, DASH-01, DASH-02, DASH-03, DASH-04, DASH-05, DASH-06, DASH-07, VIS-01, VIS-02, VIS-03
**Success Criteria** (what must be TRUE):
  1. Running the program generator produces sessions with `scheduled_date` populated on every row, and any previous active program for that user is auto-archived — no more duplicate-active state
  2. Dashboard shows a Mon-Sun week calendar strip indicating each day's state (scheduled / rest / in-progress / completed) and a session can be rescheduled to another weekday via a "move to..." menu
  3. Dashboard widgets render from real data: this-week stat strip, 7-day volume bars, 4-week consistency dot grid, Personal Records list, Recent Workouts cards, Muscle Work ranked bars (replaces v1 recovery silhouette)
  4. Visual theme (gym-notebook v2 palette + DM Sans/Bitter typography) is applied consistently across Dashboard, Active Workout, Exercise Library, Workout History, and BottomTabs
**Plans**: 5 plans

Plans:
- [x] 05-01-PLAN.md — Generator hygiene (scheduled_date + auto-archive + unique partial index + backfill)
- [x] 05-02-PLAN.md — Dashboard SQL surface (get_dashboard_summary, get_muscle_work_7d, reschedule_session; migration 013)
- [x] 05-03-PLAN.md — Theme tokens + DM Sans/Bitter font loading + migrate Phase 3 pages to v2 palette
- [x] 05-04-PLAN.md — Week Calendar component + RescheduleSheet wired to reschedule_session
- [x] 05-05-PLAN.md — Dashboard v2 widgets (StatStrip, VolumeBars, MuscleWorkBars, ConsistencyHeatmap, PersonalRecordsList, RecentWorkoutsList)

### Phase 6: In-Session AI Coach
**Goal**: During an active workout the user can ask the AI coach anything and get an answer grounded in full context — current session, last N sessions, program, profile, and the exercise knowledge base — streamed back in the Active Workout page.
**Depends on**: Phase 5 (dashboard + calendar exist; context shape is stable)
**Requirements**: COACH-01, COACH-02, COACH-03, COACH-04, COACH-05, COACH-06, AW-V2-01, AW-V2-02, AW-V2-03
**Success Criteria** (what must be TRUE):
  1. Active Workout page has a Log / Timer / Coach tab toggle; Coach tab opens a chat UI with quick-action chips
  2. A new `coach-chat` Edge Function streams MEDIUM-tier completions with a context bundle (current session state, last 5 sessions, program summary, user profile, KB RAG top-k)
  3. Chat messages persist to `conversation_history` with session and program FKs
  4. Quick-action chips are wired to concrete behaviors — "Adjust my weight" reads the active set, "Swap exercise" triggers the existing n8n coach-swap handler
  5. Set-row UI is redesigned (inline weight + reps inputs, clearer checked state) per v2 mockup
**Plans**: 5 plans

Plans:
- [x] 06-01-PLAN.md — Schema migration (conversation_history FKs) + coach-chat streaming Edge Function
- [x] 06-02-PLAN.md — Active Workout UI rebuild (Log/Timer/Coach tabs, set-row redesign, circular rest timer, RPE tooltip)
- [x] 06-03-PLAN.md — Coach tab wiring (streaming chat hook, zustand store, context bundle, quick-action chips, chat UI)
- [x] 06-04-PLAN.md — Tests + deployment + human verification
- [x] 06-05-PLAN.md — UAT gap closure (RPE blocker, set uncheck, inline rest countdown kill Timer tab, coach chip empty-messages fix, progress bar + Finish diagnosis, prefill fallback)

### Phase 7: Social / XP / Leaderboard
**Goal**: User can invite friends via a Telegram deep-link, earns XP for every workout action, and sees a weekly leaderboard scoped to their friend circle on the dashboard.
**Depends on**: Phase 5 (dashboard exists to hold the leaderboard widget)
**Requirements**: XP-01..XP-04, SOC-01..SOC-03 (to be added during planning)
**Success Criteria** (what must be TRUE):
  1. `user_xp_events` table captures every XP-earning action (set completed, session finished, new PR, streak milestone) with a deterministic rubric in a lookup table — no LLM involved in scoring
  2. User can send a friend-invite deep-link `t.me/FitCoachBot?start=invite_<token>`; accepting the link creates a bidirectional `friendships` row
  3. Dashboard leaderboard widget shows the user and their accepted friends ranked by weekly XP, with streak badges
  4. Header chrome displays current XP total and active streak, updated in real-time via Supabase Realtime subscription
**Plans**: TBD (expected 4 plans)

### Phase 8: Nutrition, Progress, and Intelligence
**Goal**: The daily feedback loop is complete — user can track meals, see macro progress, review weight and strength trends, receive weekly AI check-ins, and be reminded by automated n8n workflows
**Depends on**: Phase 7 (was previously Phase 5 before the 2026-04-15 reshuffle)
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
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 6/6 | Complete    | 2026-03-20 |
| 2. Bot + Program Generation | 5/5 | Complete   | 2026-03-21 |
| 3. Mini App + Workout Loop | 8/8 | Complete    | 2026-04-15 |
| 4. Quality-First Program Generation Pipeline | 6/6 | Complete (04-06 deterministic pivot) | 2026-04-15 |
| 5. Generator Hygiene + Week Calendar + Dashboard v2 | 5/5 | Complete | 2026-04-16 |
| 6. In-Session AI Coach | 5/5 | Complete | 2026-04-16 |
| 7. Social / XP / Leaderboard | 0/TBD | Not started | - |
| 8. Nutrition, Progress, and Intelligence | 0/TBD | Not started | - |
