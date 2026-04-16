# Requirements: FitCoach AI

**Defined:** 2026-03-20
**Core Value:** Users get a personalized, science-based workout program that adapts weekly based on their logged performance, RPE feedback, and recovery signals

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Foundation

- [x] **FOUN-01**: Supabase database schema deployed with all tables, extensions (pgvector, pg_trgm, unaccent), and indexes
- [x] **FOUN-02**: Row Level Security policies enforced on every user-data table with two-client Supabase pattern (anon key client-side, service_role server-side only)
- [x] **FOUN-03**: Telegram initData HMAC-SHA256 validation via Edge Function issuing custom Supabase JWT
- [x] **FOUN-04**: Supabase Auth configured for web app (email/password) with account linking to Telegram identity

### Exercise Database

- [x] **EXDB-01**: 2,500+ exercises seeded with full metadata (muscle groups, equipment, form cues, video URLs, difficulty)
- [x] **EXDB-02**: Embeddings generated for all exercises using text-embedding-3-small (1536 dimensions) with HNSW index
- [x] **EXDB-03**: Hybrid search function combining pgvector similarity + full-text tsvector search with RRF scoring
- [x] **EXDB-04**: Knowledge base seeded with training science content (exercise science, programming, nutrition, recovery, injury) with embeddings

### Onboarding

- [x] **ONBR-01**: User can complete conversational onboarding via Telegram bot collecting personal data, goals, experience, schedule, equipment, nutrition preferences, lifestyle, and limitations
- [x] **ONBR-02**: System calculates BMR (Mifflin-St Jeor), TDEE, and macro targets upon onboarding completion
- [x] **ONBR-03**: User can review and confirm profile summary before program generation begins

### Workout Programming

- [x] **WKPR-01**: AI generates personalized multi-week workout program using flagship model with exercise-level detail (sets, reps, RPE targets, rest periods, tempo)
- [x] **WKPR-02**: Generated programs validate all exercise IDs against exercises table (no phantom references)
- [x] **WKPR-03**: Generated programs respect user's available equipment, schedule, experience level, and injuries/limitations
- [x] **WKPR-04**: Sets per muscle per week constrained within MEV-MRV bounds for user's experience level

### Workout Coaching

- [ ] **WKCO-01**: User can start today's workout session and receive exercise-by-exercise guidance with form cues and video demos
- [ ] **WKCO-02**: User can log sets via natural language in Telegram ("80kg x 8 rpe 8") with regex parsing and AI fallback
- [ ] **WKCO-03**: User can log sets via Mini App UI with weight, reps, and RPE fields
- [x] **WKCO-04**: System tracks RPE per set and per session with rolling averages
- [x] **WKCO-05**: Auto-progression logic adjusts weight recommendations based on RPE trends and performance
- [x] **WKCO-06**: Rest timer available during workout sessions in Mini App
- [x] **WKCO-07**: Estimated 1RM auto-calculated from logged sets using Epley formula and stored as strength benchmarks

### Telegram Bot

- [x] **TGBT-01**: Single webhook router with intent classification routing messages to appropriate workflows
- [x] **TGBT-02**: Bot responds to all defined commands (/start, /workout, /log, /weight, /progress, /program, /nutrition, /exercises, /recipes, /settings, /help)
- [x] **TGBT-03**: Three-tier AI model routing via OpenRouter (HARD/MEDIUM/EASY) with TRIVIAL tier for non-AI operations

### Telegram Mini App

- [ ] **TGMA-01**: React + Vite Mini App hosted on Cloudflare Pages with Telegram initData auth
- [ ] **TGMA-02**: Dashboard page showing today's workout, macro summary, and quick actions
- [ ] **TGMA-03**: Exercise library with search, filters (muscle group, equipment, difficulty), and video demos
- [ ] **TGMA-04**: Active workout session page with set logging, RPE input, and rest timer
- [ ] **TGMA-05**: Workout history page with session logs and personal records
- [ ] **TGMA-06**: Nutrition dashboard showing daily macros vs targets
- [ ] **TGMA-07**: Meal logging form for manual entry
- [ ] **TGMA-08**: Recipe browser with filters (dietary tags, meal type, prep time, calories)
- [ ] **TGMA-09**: Progress page with weight chart, strength benchmark charts, and body measurement trends
- [ ] **TGMA-10**: Profile and settings page

### Nutrition

- [ ] **NUTR-01**: User can log meals via natural language in Telegram with AI parsing food items and quantities
- [ ] **NUTR-02**: Macros resolved against USDA FoodData Central API with local caching in food_items table
- [ ] **NUTR-03**: Daily nutrition summary showing consumed vs target calories, protein, carbs, fat, and fiber
- [ ] **NUTR-04**: AI suggests meals to help user hit remaining macro targets

### Recipes

- [ ] **RCPE-01**: User can browse system recipes filtered by dietary tags, meal type, prep time, and difficulty
- [ ] **RCPE-02**: User can request AI-generated recipes matching their macro targets and dietary restrictions
- [ ] **RCPE-03**: User can save recipes and log a recipe as a meal with one action (auto-fills macros)

### Progress Tracking

- [ ] **PROG-01**: User can log weight via Telegram (/weight 82.5) or Mini App form
- [ ] **PROG-02**: Weight chart displays trend with 7-day moving average
- [ ] **PROG-03**: User can log body measurements (monthly prompted via reminder)
- [ ] **PROG-04**: User can upload progress photos via Telegram or Mini App with categorization (front, back, side)
- [ ] **PROG-05**: Strength benchmark charts track estimated 1RM per key lift over time

### AI Intelligence

- [ ] **AINT-01**: Weekly AI-powered check-in analyzing weight trends, macro adherence, training volume, RPE averages, and providing actionable recommendations
- [ ] **AINT-02**: RAG-powered answers to fitness questions using hybrid search over exercise database and knowledge base
- [ ] **AINT-03**: Deload detection from RPE trend analysis with automatic recommendation when rolling average RPE exceeds threshold

### Automation

- [ ] **AUTO-01**: Scheduled workout reminder on training day mornings
- [ ] **AUTO-02**: End-of-day nutrition summary if user has logged meals
- [ ] **AUTO-03**: Weekly check-in prompt (Sunday evening)
- [x] **AUTO-04**: n8n Error Trigger workflow with retry logic on all external service calls (OpenRouter, USDA, Telegram)
- [x] **AUTO-05**: Per-call AI cost logging to conversation_history with per-user daily cost circuit breaker

### Error Handling

- [x] **ERRH-01**: All AI API calls have 3 retries with exponential backoff and model-tier fallback
- [x] **ERRH-02**: User-facing error messages for common failures (AI timeout, database error, invalid input)
- [x] **ERRH-03**: Input validation on all user data (weight 0-500kg, reps 0-100, RPE 1-10, calories 0-10000)

### Quality-First Program Generation (Phase 04)

- [x] **QUAL-01**: 4-gate smoke test rubric (G01 id exists, G02 session has compound, G07 no contraindicated exercises, G20 sets in [1,7]) implemented as pure TS, producing structured violations with JSON-pointer loci. Post-04-06 pivot: original 22-gate rubric shrunk to smoke-test set — remaining 18 gates deleted as they policed LLM output that no longer exists.
- [x] **QUAL-02**: Deterministic tables (volume-prescription, scaffold, contraindications, split-selection, progression, injury-tags, volume-landmarks) encapsulate every tabulated sport-science decision. volume-prescription is the authoritative source for sets/reps/RIR by (muscle, experience, goal, week).
- [x] **QUAL-03**: Deterministic ship/refuse_and_ask router from smoke-gate results. Post-04-06 pivot: LLM-as-judge removed from shipped pipeline; `judge.ts` retained as future opt-in but not invoked by orchestrator. Rationale: deterministic pipeline cannot produce the kind of violations a judge would catch.
- [x] **QUAL-04**: Program generation decomposed into 7 named steps; only step 7 (narrative) uses an LLM. Steps 1-6 are pure functions. Post-04-06 pivot: step 3 (exercise pick) became deterministic — no LLM call there anymore.
- [x] **QUAL-05**: Five golden test profiles covering experience x goal x injury space committed to `scripts/fixtures/profiles/`; `scripts/eval-all-profiles.ts` CLI reports 5/5 ship against the 4-gate smoke test on first pass, no repair.
- [x] **QUAL-06**: Production cutover — Supabase Edge Function `generate-program` replaces monolithic n8n program-generator workflow, Pablo running new-pipeline program end-to-end via the rewired n8n wrapper.

### Phase 5 — Generator Hygiene + Week Calendar + Dashboard v2

- [x] **GEN-HYG-01**: Every generated workout_sessions row ships with a non-null scheduled_date computed from program.start_date + user_profiles.available_days (default Mon/Tue/Thu/Fri for freq=4 if null) + week_number + session_number. [Plan 05-01]
- [x] **GEN-HYG-02**: Generating a new active program auto-archives any prior active program for that user in the same persistProgram call. [Plan 05-01]
- [x] **GEN-HYG-03**: DB-level unique partial index on workout_programs(user_id) WHERE status=active blocks duplicate-active state; migration 012 dedups existing history. [Plan 05-01]
- [x] **CAL-01**: Dashboard shows a Mon-Sun week calendar strip with state pills (scheduled / rest / in-progress / completed) and today visually distinct. [Plan 05-04]
- [x] **CAL-02**: Tapping a calendar cell navigates to /session/:sessionId on scheduled days and opens an empty rest-day sheet on rest days. [Plan 05-04]
- [x] **CAL-03**: A kebab menu on non-completed scheduled cells opens a Move-to sheet listing the 6 other weekdays; selection calls reschedule_session RPC which rejects completed sessions at DB layer. [Plans 05-02 + 05-04]
- [x] **DASH-01**: Dashboard stat strip shows this-week workouts completed, total volume kg, and new PR count (from get_dashboard_summary). [Plans 05-02 + 05-05]
- [x] **DASH-02**: 7 volume bars Mon-Sun with today highlighted; zero days dim; max-normalized heights. [Plans 05-02 + 05-05]
- [x] **DASH-03**: 4-week by 7-day consistency dot grid; current week teal, prior weeks teal-soft, rest days on elevated surface. [Plans 05-02 + 05-05]
- [x] **DASH-04**: Personal Records list shows top-4 lifts by estimated 1RM with NEW chip for this-week PRs (deduped client-side from strength_benchmarks). [Plan 05-05]
- [x] **DASH-05**: Recent Workouts list shows the last 3 completed sessions with name, date, duration, exercise count, volume, and PR chip; tapping a card navigates to /session/:sessionId. [Plan 05-05]
- [x] **DASH-06**: Muscle Work widget renders a ranked horizontal bar list for the top-6 muscles worked in the last 7 days with session counts, backed by get_muscle_work_7d RPC using fixed volume attribution (primary muscle = 1.0, secondary muscles = 0.5 — inline, not tunable). Replaces the v1 recovery/silhouette idea. [Plans 05-02 + 05-05]
- [x] **DASH-07**: Finishing a workout invalidates all [dashboard] / [week] / [today] query keys so widgets refresh within one render cycle. [Plan 05-05]
- [x] **VIS-01**: Gym-notebook v2 palette applied via :root CSS custom properties + Tailwind extend.colors; no hardcoded hex/rgb in migrated source. [Plan 05-03]
- [x] **VIS-02**: DM Sans (UI) and Bitter (display/numeric) fonts load from Google Fonts on app boot; body uses DM Sans; .font-display utility targets numerics. [Plan 05-03]
- [x] **VIS-03**: Dashboard, Active Workout, Exercise Library, Workout History, and BottomTabs render under the v2 palette without layout or behavior changes. BottomTabs is restyle-only: keep existing tab set (no rename to Log/Programs/Analytics/Coach), swap emoji for outline SVG icons, apply teal active accent. [Plan 05-03]
- [x] **GEN-HYG-04**: Migration 012 adds a CHECK constraint on workout_programs.status restricting it to ('generating','ready','active','archived','paused','completed'). Plan 05-01 audits all existing status literals across supabase/, n8n/, mini-app/ before enabling the CHECK to avoid prod breakage. [Plan 05-01]
- [x] **STREAK-01**: Streak is computed as consecutive ISO weeks (Mon-Sun) where completed-session count >= user_profiles.training_frequency. Surfaced via get_weekly_streak RPC returning { weeks, current_week_progress, required }. useStreak.ts is rewritten to consume the RPC; all day-consecutive logic removed. [Plans 05-02 + 05-05]

### Phase 6 — In-Session AI Coach

- [ ] **COACH-01**: Coach chat UI with streaming responses in the Coach tab of the Active Workout page. Message bubbles (coach = left/raised surface, user = right/teal-muted), typing indicator during streaming, "Coach" label on coach messages. [Plan 06-03]
- [ ] **COACH-02**: Context bundle sent with every coach message: current session state (exercises, sets, RPE), last 5 completed sessions (summary), active program summary (split, week, frequency), user profile (experience, goals, injuries, equipment), KB RAG top-k results for the user's question. [Plans 06-01 + 06-03]
- [ ] **COACH-03**: Quick-action chips wired to concrete behaviors: "Adjust my weight" reads active set context, "Form check tip" injects current exercise, "Swap this exercise" triggers existing n8n coach-swap handler, "Am I recovered enough?" checks recent RPE/volume. [Plan 06-03]
- [ ] **COACH-04**: Chat persistence to `conversation_history` with `workout_session_id UUID` and `program_id UUID` FK columns (new migration). Existing `session_id VARCHAR(100)` remains untouched for Telegram bot usage. [Plan 06-01]
- [ ] **COACH-05**: MEDIUM-tier streaming via OpenRouter (google/gemini-2.5-flash) in the `coach-chat` Supabase Edge Function using SSE passthrough (fetch + ReadableStream on client, not EventSource). [Plan 06-01]
- [ ] **COACH-06**: Cost control at ~$0.002/message via context truncation: system prompt ~500 tokens, session summary ~300, historical ~250, profile ~150, KB ~500, user message ~50. Max 2000 input tokens. Conversation window capped at last 10 messages. [Plans 06-01 + 06-03]
- [ ] **AW-V2-01**: Set-row redesign: single row per set with inline inputs (# | weight kg | reps | check checkbox). Weight step 2.5, reps step 1. Checked state: teal checkbox, row opacity 0.5, line-through on exercise name. Next uncompleted set has left teal border. "+ Add set" button with dashed border below each exercise. Auto-progression pre-fill preserved. [Plan 06-02]
- [ ] **AW-V2-02**: Science-based rest timer with exercise classification lookup: compound heavy (barbell + squat/hinge/push + heavy muscle) = 180s, compound medium = 120s, isolation = 75s. Timer auto-starts after completing a set. Circular SVG countdown with color transition teal -> orange (<=30s) -> red (<=10s). Preset buttons: 1m/1.5m/2m/2.5m/3m. Next set preview below timer. [Plan 06-02]
- [ ] **AW-V2-03**: Active Workout page tab toggle (Log / Timer / Coach) with sticky tab bar below header, teal bottom border on active tab. Tab state persists within session (switching tabs preserves Coach chat scroll and Timer countdown). [Plan 06-02]

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Web App

- **WAPP-01**: Standalone Next.js 15 web app with streaming AI chat via Vercel AI SDK
- **WAPP-02**: Full feature parity with Telegram Mini App
- **WAPP-03**: PWA configuration with offline support and home screen install
- **WAPP-04**: Telegram-to-web account linking via one-time token flow
- **WAPP-05**: SEO-optimized exercise library pages

### Enhanced Features

- **ENHF-01**: Household meal coordination mode (shared meals, aggregate nutrition)
- **ENHF-02**: Strength milestone badges (2x bodyweight deadlift, etc.)
- **ENHF-03**: Progress photo side-by-side comparison slider
- **ENHF-04**: Agentic RAG (AI decides when and how to search, iterative retrieval)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Video form analysis | Requires separate computer vision stack (MediaPipe/ARKit); accuracy poor for complex lifts; wrong-side complexity for backend-first product |
| Wearable/fitness tracker integration | API dependency hell (each platform has different OAuth, webhooks, permissions); blocks MVP |
| Payment processing / subscriptions | Unnecessary for personal-use-first product; PCI compliance adds 2-3 weeks |
| Social features (leaderboards, sharing) | Shifts focus from coaching to social platform; moderation burden; dilutes core value |
| Native iOS/Android apps | PWA via Telegram Mini App covers 95% of mobile UX; native adds 3-6 months |
| Full meal planning with shopping lists | Enormous scope (recipe scaling, store inventory, weekly variety); produces second product inside first |
| Gamification with punishing streak resets | Causes guilt and churn; "accomplishments" based on PRs preferred |
| Real-time WebSockets for everything | Most workout events don't need server round-trips; optimistic UI sufficient |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| FOUN-01 | Phase 1 | Complete |
| FOUN-02 | Phase 1 | Complete |
| FOUN-03 | Phase 1 | Complete |
| FOUN-04 | Phase 1 | Complete |
| EXDB-01 | Phase 1 | Complete |
| EXDB-02 | Phase 1 | Complete |
| EXDB-03 | Phase 1 | Complete |
| EXDB-04 | Phase 1 | Complete |
| ONBR-01 | Phase 2 | Complete |
| ONBR-02 | Phase 2 | Complete |
| ONBR-03 | Phase 2 | Complete |
| TGBT-01 | Phase 2 | Complete |
| TGBT-02 | Phase 2 | Complete |
| TGBT-03 | Phase 2 | Complete |
| WKPR-01 | Phase 2 | Complete |
| WKPR-02 | Phase 2 | Complete |
| WKPR-03 | Phase 2 | Complete |
| WKPR-04 | Phase 2 | Complete |
| AUTO-04 | Phase 2 | Complete |
| AUTO-05 | Phase 2 | Complete |
| ERRH-01 | Phase 2 | Complete |
| ERRH-02 | Phase 2 | Complete |
| ERRH-03 | Phase 2 | Complete |
| WKCO-01 | Phase 3 | Pending |
| WKCO-02 | Phase 3 | Pending |
| WKCO-03 | Phase 3 | Pending |
| WKCO-04 | Phase 3 | Complete |
| WKCO-05 | Phase 3 | Complete |
| WKCO-06 | Phase 3 | Complete |
| WKCO-07 | Phase 3 | Complete |
| TGMA-01 | Phase 3 | Pending |
| TGMA-02 | Phase 3 | Pending |
| TGMA-03 | Phase 3 | Pending |
| TGMA-04 | Phase 3 | Pending |
| TGMA-05 | Phase 3 | Pending |
| NUTR-01 | Phase 5 | Pending |
| NUTR-02 | Phase 5 | Pending |
| NUTR-03 | Phase 5 | Pending |
| NUTR-04 | Phase 5 | Pending |
| RCPE-01 | Phase 5 | Pending |
| RCPE-02 | Phase 5 | Pending |
| RCPE-03 | Phase 5 | Pending |
| PROG-01 | Phase 5 | Pending |
| PROG-02 | Phase 5 | Pending |
| PROG-03 | Phase 5 | Pending |
| PROG-04 | Phase 5 | Pending |
| PROG-05 | Phase 5 | Pending |
| AINT-01 | Phase 5 | Pending |
| AINT-02 | Phase 5 | Pending |
| AINT-03 | Phase 5 | Pending |
| TGMA-06 | Phase 5 | Pending |
| TGMA-07 | Phase 5 | Pending |
| TGMA-08 | Phase 5 | Pending |
| TGMA-09 | Phase 5 | Pending |
| TGMA-10 | Phase 5 | Pending |
| AUTO-01 | Phase 5 | Pending |
| AUTO-02 | Phase 5 | Pending |
| AUTO-03 | Phase 5 | Pending |
| QUAL-01 | Phase 4 | Complete |
| QUAL-02 | Phase 4 | Complete |
| QUAL-03 | Phase 4 | Complete |
| QUAL-04 | Phase 4 | Complete |
| QUAL-05 | Phase 4 | Complete |
| QUAL-06 | Phase 4 | Complete |
| GEN-HYG-01 | Phase 5 | Complete |
| GEN-HYG-02 | Phase 5 | Complete |
| GEN-HYG-03 | Phase 5 | Complete |
| CAL-01 | Phase 5 | Complete |
| CAL-02 | Phase 5 | Complete |
| CAL-03 | Phase 5 | Complete |
| DASH-01 | Phase 5 | Complete |
| DASH-02 | Phase 5 | Complete |
| DASH-03 | Phase 5 | Complete |
| DASH-04 | Phase 5 | Complete |
| DASH-05 | Phase 5 | Complete |
| DASH-06 | Phase 5 | Complete |
| DASH-07 | Phase 5 | Complete |
| VIS-01 | Phase 5 | Complete |
| VIS-02 | Phase 5 | Complete |
| VIS-03 | Phase 5 | Complete |
| GEN-HYG-04 | Phase 5 | Complete |
| STREAK-01 | Phase 5 | Complete |
| COACH-01 | Phase 6 | Pending |
| COACH-02 | Phase 6 | Pending |
| COACH-03 | Phase 6 | Pending |
| COACH-04 | Phase 6 | Pending |
| COACH-05 | Phase 6 | Pending |
| COACH-06 | Phase 6 | Pending |
| AW-V2-01 | Phase 6 | Pending |
| AW-V2-02 | Phase 6 | Pending |
| AW-V2-03 | Phase 6 | Pending |

**Coverage:**
- v1 requirements: 58 total (+ 18 Phase 5 + 9 Phase 6 additions: COACH, AW-V2)
- Mapped to phases: 85
- Unmapped: 0

---
*Requirements defined: 2026-03-20*
*Last updated: 2026-04-16 — Phase 6 requirements added: COACH-01..06 (in-session AI coach), AW-V2-01..03 (Active Workout redesign)*
