# Phase 3: Mini App + Workout Loop — Research

**Researched:** 2026-04-10
**Domain:** Telegram Mini App (React 18 + Vite) + workout-session loop (set logging, RPE, rest timer, e1RM, auto-progression) layered on existing Supabase schema and n8n message-router
**Confidence:** HIGH

## Summary

Phase 3 is primarily an **integration and frontend-wiring** phase, not a greenfield research problem. The database schema (`workout_sessions`, `workout_exercises`, `workout_sets`, `strength_benchmarks`), the Telegram auth path (`validate-telegram`), the exercise search function (`hybrid_exercise_search`), the e1RM function (`calculate_e1rm`, Epley), and the n8n message-router with intent classification all already exist and have been deployed in phases 1 and 2. The work is (1) scaffolding a React 18 + Vite Mini App that consumes those APIs, (2) building four pages per UI-SPEC, (3) adding a `log_set` sub-workflow and a `coach_swap` sub-workflow to the existing n8n message router, (4) introducing a server-side rest-timer record plus a scheduler that fires a Telegram push when it expires, and (5) adding an auto-progression helper computed lazily in SQL or client code from the last 3 sessions of RPE data.

Nearly every interesting design decision is already locked in `03-CONTEXT.md` (user). The UI is already locked in `03-UI-SPEC.md`. This research therefore focuses on **verifying assumptions**, **pinning versions against constraints**, and **surfacing the specific integration points, gaps, and pitfalls** the planner must wire into tasks — not on rediscovering alternatives.

**Primary recommendation:** Plan five work streams in parallel-capable waves — (A) Mini App scaffold + auth bootstrap + theme bridge, (B) server additions (rest-timer table + migration, auto-progression SQL function, session-current-exercise tracking), (C) n8n extension (set-log sub-workflow under existing message router + pg_cron rest-timer dispatcher), (D) Mini App pages (Dashboard, Exercise Library, Active Workout, History), (E) validation + seed + Nyquist tests. Lock `@telegram-apps/sdk-react@2.0.25`, `react@18.3.x`, `vite@5.4.x`, `tailwindcss@3.4.x` (NOT v4), `shadcn` via the backward-compat path, and Supabase Realtime for coach-swap propagation.

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

**Phase boundary:**
- Mini App pages in scope: Dashboard, Exercise library (browse + detail), Active workout session, Workout history. No nutrition, no recipes, no progress charts beyond workout history, no profile/settings page.
- Workout loop: Start today's session, exercise-by-exercise guidance with video + form cues, set logging (Mini App UI + Telegram natural language), RPE tracking, server-side rest timer, estimated 1RM on completion, auto-progression recommendations from RPE trends.
- Requirements covered: WKCO-01 through WKCO-07, TGMA-01 through TGMA-05.
- Out of scope: TGMA-06 through TGMA-10 (nutrition, meals, recipes, progress charts, profile), NUTR-*, RCPE-*, PROG-*, AINT-*, AUTO-01/02/03 — all Phase 4.

**Active Workout Page (TGMA-04 / WKCO-01):**
- Layout: One-exercise card at a time with swipe/tap to advance. Shows exercise name, position ("Exercise 3/7"), inline video thumbnail at top, all sets for the current exercise listed below, next-exercise button at bottom.
- Navigation: Auto-advance. Logging a set auto-highlights the next set. Logging the last set of an exercise auto-swipes to the next exercise. User can manually go back.
- Exercise deviation: Skip only, from the Mini App. No in-app swap, no reorder. Substitutions happen via the coach in Telegram.
- Previous performance: Inline ghost text under each set field: `Last: 80kg × 8 RPE 7`.
- Video demo: Thumbnail in card header, tap opens fullscreen `react-lite-youtube-embed`.

**Set Logging — Mini App UI (WKCO-03):**
- Weight: Number stepper pre-filled with **auto-progression recommendation** (not raw last-session weight). ±2.5kg buttons, Quick-buttons +5/+10, keypad on tap.
- Reps: Stepper pre-filled with prescribed target reps. ±1 buttons.
- RPE: Row of buttons 6-7-8-9-10. Long-press for half-steps (6.5, 7.5, 8.5, 9.5). **RPE required** per set (powers auto-progression).
- Log action: Single "Log set" button. Auto-starts rest timer and auto-advances.

**Set Logging — Telegram Natural Language (WKCO-02):**
- Happy path: Silent confirmation. One checkmark line: `✓ Bench Press: 80kg × 8 @ RPE 8 (set 3/4)`. No inline keyboard.
- Undo: User types "edit" or resends corrected line.
- Parse: Regex first (`80kg x 8 rpe 8`, `80 8 8`, `80kg 8 reps 8 rpe`). On regex failure, fall back to EASY-tier OpenRouter with structured-output prompt. Confirm silently on success.
- Ambiguous exercise: If session active, attach to **current exercise** (session state or derived from latest log). No naming required.
- Ad-hoc sets (no active session): Allowed. Bot creates ad-hoc session for today. Fully logged for history and e1RM but don't count against program completion.

**Rest Timer (WKCO-06):**
- Start: Auto on set log, using prescribed rest from the program.
- Notification: Hybrid — if Mini App is foreground, haptic + sound when rest ends; if backgrounded/closed, a Telegram push ("Rest over — next set ready").
- Controls: Two buttons during rest — **Skip** and **+30s**. No minus, no custom time.
- Persistence: **Server-side timer.** State (`session_id`, `exercise_id`, `set_number`, `expires_at`) in Supabase. Scheduler sends Telegram notification when `expires_at` passes. Reopening the Mini App reads the record and shows remaining time.

**Auto-Progression (WKCO-05):**
- Where: Inline on weight input field, pre-filled with recommended weight + helper text `+2.5kg · RPE trending down`.
- Reasoning depth: One-line helper by default; "Why?" link expands short block showing last 3 sessions' RPE + rule.
- Override UX: Silent. If user changes weight, it logs as-is — that override feeds the next recommendation.
- **Algorithm:** Rule-based, transparent, deterministic, over last 3 sessions of RPE data for the specific exercise:
  - Avg RPE ≤ 7 → recommend **+2.5kg**
  - Avg RPE 7 to 8.5 → recommend **same weight**
  - Avg RPE > 8.5 → recommend **−2.5kg**
  - Fewer than 3 sessions of history → use the program's prescribed weight (no recommendation yet)
- When: Computed lazily when the Active Workout page loads the current exercise's sets (pre-fill). No nightly batch.

**Dashboard (TGMA-02):**
- Canonical layout per CONTEXT ASCII (Today card, START CTA, last session line, streak, two pill buttons `Exercises`, `History`).
- Rest day state: `🛌 Rest day` banner, next session line, secondary "Log ad-hoc workout".
- Pre-program generating: "Building your program…" card with indeterminate progress.
- Pre-program ready: "Your program is ready — review" card.

**Exercise Library (TGMA-03):**
- **Reference only.** Browse, search, view detail. Does not write to active sessions. Never a swap source.
- Philosophy: The AI coach chooses the exercises, not the user.
- Filters: Muscle group, equipment, difficulty, movement pattern. AND-combined.
- Search: Existing `hybrid_exercise_search` from Phase 1 (RRF-fused vector + full-text). Filters applied on top as AND predicates.
- Detail page: Fullscreen video (tap to play), form cues, user's personal history (last 3 sessions, e1RM trend). No "add to session" button.

**Swap Flow:**
- Mechanism: User messages the bot — e.g. "can't do bench, rack taken". Bot routes to MEDIUM-tier AI coach prompt that suggests substitute (same movement pattern, similar equipment, matching program intent), then updates the active session in DB. Mini App reflects change on next render (Realtime or focus refetch).
- No swap UI in Mini App. No free-form swap-without-coach path. No "add ad-hoc exercise" from library.

**Workout History (TGMA-05):**
- Landing: Reverse-chronological list of completed sessions.
- Row summary: `Mar 28 · Day 3 Push · 52 min · 8.2t · 🏆 new bench PR`.
- Drill-down: Every exercise in order, every set, total volume per exercise, session duration, notes.
- PR tracking: Auto-detected on **estimated 1RM per exercise** (Epley via `calculate_e1rm` function). Session flagged with PR badge if today's max e1RM for an exercise exceeds the previous best. Silent if no PRs.

**Session State & Resumption:**
- Same-day resume: Auto-resume in-progress session. No prompt.
- Cross-day resume: Bot asks "Resume or discard?" Each set's logged timestamp reflects actual log time.
- Complete marker: **Explicit finish button.** Only on explicit finish: e1RM computation, auto-progression update, PR detection, session summary. No auto-complete.
- Early finish with skipped exercises: Allowed. Skipped rows marked `skipped` (workout_exercises). Summary shows "3/5 exercises completed". PR/e1RM/progression ignore skipped.

**e1RM Calculation (WKCO-07):**
- **Formula:** Epley: `weight × (1 + reps / 30)`. Already implemented as `calculate_e1rm(weight, reps)` in `003_functions.sql`.
- When: Computed per logged set during session finish. Per-exercise max e1RM stored in `strength_benchmarks`.
- Use: PR detection, history drill-down display, eventual strength benchmark chart (Phase 4).

### Claude's Discretion

- Exact Mini App file/folder structure and component decomposition.
- State management library (Zustand + TanStack Query already pinned by STACK.md).
- Exact haptics/sound API (Telegram Mini App SDK vs Web APIs).
- Scheduling mechanism for server-side rest-timer notifications (n8n Schedule Trigger node vs Supabase pg_cron vs Edge Function scheduled invocation — planner picks).
- CSS strategy for matching Telegram theme (Telegram SDK themeParams + Tailwind/CSS vars).
- Exact regex patterns for NL set parsing.
- Session "current exercise" tracking strategy (column on `workout_sessions` vs derived from latest logged set).
- How Mini App receives realtime updates when coach swap changes a session (Supabase Realtime subscription vs poll-on-focus).
- Streak calculation rules (what breaks a streak — missed training day vs rest day).

### Deferred Ideas (OUT OF SCOPE)

None explicitly raised. Adjacent capabilities **scoped out** of Phase 3 and belong to Phase 4:
- Nutrition dashboard, meal logging, recipes (NUTR-*, RCPE-*, TGMA-06/07/08)
- Weight logging, body measurements, progress photos, progress charts (PROG-*, TGMA-09)
- Weekly AI check-in, deload detection (AINT-01/03)
- Full RAG coaching answers beyond swap help (AINT-02)
- Scheduled workout reminders, nutrition summaries, weekly check-in prompt (AUTO-01/02/03)
- Profile/settings page in Mini App (TGMA-10)

</user_constraints>

<phase_requirements>

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| WKCO-01 | Start today's session with form cues + video demos | Dashboard "START" CTA writes to `workout_sessions` then navigates to Active Workout page; exercise card reads `exercises.form_cues`, `exercises.video_url` (already seeded in 004). React 18 + Vite scaffold, `@telegram-apps/sdk-react` 2.0.25, `react-lite-youtube-embed` 3.5.1 for the iframe. Section "Architecture Patterns" shows the bootstrap + routing. |
| WKCO-02 | Log sets via natural-language Telegram ("80kg x 8 rpe 8") with regex + EASY-tier AI fallback | New n8n sub-workflow `phase3-set-log-handler`, invoked from existing `phase2-message-router` when Classify Intent returns `log_set`. Message router already has the intent route plumbing (see `phase2-message-router.json` — Intent Route switch) — Phase 3 replaces the current "Coming Soon" branch for `log_set` with executeWorkflow. Section "Code Examples" has the regex set and EASY-tier fallback template. |
| WKCO-03 | Log sets via Mini App UI (weight, reps, RPE) | Active Workout page: stepper + RPE button row writes via `supabase-js` client with JWT from `validate-telegram`. Optimistic UI with TanStack Query mutation + rollback on failure. Section "Architecture Patterns" covers the `workout_sets` insert shape. |
| WKCO-04 | Track RPE per set and per session with rolling averages | `workout_sets.rpe` column already exists (`DECIMAL(3,1)`). Session-level rolling average computed on-demand via new SQL function `get_session_rpe(session_id)`. Historical rolling avg used by auto-progression lookup (see WKCO-05). |
| WKCO-05 | Auto-progression from RPE trends | New SQL function `get_recommended_weight(user_id, exercise_id, prescribed_weight)` — returns weight + reason + rule applied. Implements the 3-session avg-RPE rule from CONTEXT. Section "Code Examples" has the SQL. |
| WKCO-06 | Rest timer during workout sessions | **New table `rest_timers`** (ephemeral, one row per active timer per user). Client reads this row and renders a countdown. Server-side scheduler (recommendation: `pg_cron` + `pg_net` posting to an Edge Function that calls the Telegram `sendMessage` API) fires the push notification when `expires_at` passes. Section "Don't Hand-Roll" explains why pg_cron beats a new n8n schedule workflow here. |
| WKCO-07 | Estimated 1RM via Epley, stored as strength benchmarks | `calculate_e1rm(weight, reps)` function already exists in `003_functions.sql`. `strength_benchmarks` table already exists in `001_initial_schema.sql` with `one_rep_max_kg`, `estimated`, `source_weight_kg`, `source_reps`. Phase 3 adds a server-side "finalize session" procedure that loops logged sets, computes per-exercise max e1RM, writes to `strength_benchmarks`, and returns a PR flag. |
| TGMA-01 | React + Vite Mini App on Cloudflare Pages with Telegram initData auth | Scaffold the `mini-app/` workspace, wire `@telegram-apps/sdk-react` `retrieveLaunchParams`, POST `initDataRaw` to existing `validate-telegram` Edge Function (already deployed Phase 1), receive `{access_token, refresh_token}`, initialize `supabase-js` with `setSession`. Cloudflare Pages deployment via git integration. Section "Standard Stack" pins versions. |
| TGMA-02 | Dashboard page | Queries today's `workout_sessions` for user + joins `workout_exercises` + reads `workout_programs.current_week`. Section "Architecture Patterns" shows the query shape. |
| TGMA-03 | Exercise library with search, filters, video demos | Calls `hybrid_exercise_search` RPC (already exists). Filter predicates applied post-query as `.eq()` / `.overlaps()`. `react-lite-youtube-embed` plays `exercises.video_url`. |
| TGMA-04 | Active workout session page | Covered together with WKCO-01/03/06 above. |
| TGMA-05 | Workout history page with session logs and PRs | Query `workout_sessions` where `status='completed'` + join `workout_exercises` + aggregate `workout_sets`. PR badge joins `strength_benchmarks`. |

</phase_requirements>

## Standard Stack

### Core (verified npm versions 2026-04-10)

| Library | Version | Purpose | Why Standard | Source |
|---------|---------|---------|--------------|--------|
| `react` | **18.3.1** (NOT 19.x) | Mini App UI runtime | `@telegram-apps/sdk-react@2.x` has not been validated against React 19; STATE.md + CONTEXT lock React 18. `react@19.2.5` is the latest overall but out of scope. | HIGH — STATE.md decision, STACK.md pin, verified on npm |
| `react-dom` | **18.3.1** | Must match react | Paired with react 18.3.1 | HIGH |
| `vite` | **5.4.x** (NOT 6/7/8) | Dev server + bundler | STACK.md pins Vite 5.x; official TMA React template uses Vite 5.x. `vite@8.0.8` is latest but out of scope. | HIGH — STACK.md, verified npm latest is 8.0.8 but locked to 5 per context |
| `typescript` | 5.6.x | Type safety, strict mode | Already used in Edge Functions; project baseline | HIGH |
| `@telegram-apps/sdk-react` | **2.0.25** (pinned exact) | Telegram platform hooks | v2 is locked — v3 removed `useLaunchParams`; CONTEXT + STATE.md block v3. Latest v2 patch is 2.0.25 (verified npm 2026-04-10). | HIGH — npm verified, GitHub issue #667 documents the v3 breaking change |
| `@supabase/supabase-js` | **2.103.x** | DB + auth client | Already used in Edge Functions; stable v2 line | HIGH — npm latest 2.103.0 |
| `zustand` | **5.0.x** | Client UI state | STACK.md pinned v4 — **UPDATE:** v5 is latest and the API for simple stores is compatible. Planner may choose v4 or v5; v5 preferred for new code. | MEDIUM — npm latest 5.0.12, STACK.md says v4 |
| `@tanstack/react-query` | **5.97.x** | Server-state cache, optimistic mutations | Standard companion to Supabase in React; handles session resume, focus refetch, rollback. | HIGH — npm latest 5.97.0 |
| `react-router-dom` | **6.28.x** | Routing for 4 pages + deep links | Standard, tiny, no edge runtime dependency. Alternative `@tanstack/react-router` is powerful but overkill for 4 pages. | MEDIUM — standard choice |
| `react-lite-youtube-embed` | **2.x** (NOT 3.x) | YouTube iframe for video demos | STACK.md / UI-SPEC explicitly name this package. `react-lite-youtube-embed@3.5.1` is latest but v2 is the widely-referenced version and the v2 → v3 upgrade path should be verified before the planner pins. Recommendation: pin v2.5.x and only move to v3 if v2 fails. | MEDIUM — npm latest is 3.5.1, library is small enough the planner can choose |
| `tailwindcss` | **3.4.x** (NOT v4) | Styling | shadcn/ui Tailwind v4 path is bundled with React 19 by default. Since React 18 is locked, use the **Tailwind v3 + React 18 backward-compat path**. `tailwindcss@4.2.2` is latest but **do not use**. | HIGH — shadcn docs explicitly state "new projects start with Tailwind v4 and React 19; existing apps with v3 and React 18 will still work" |
| `shadcn` CLI | latest | Component generator | Initialize with `npx shadcn@latest init` but answer prompts for Tailwind v3 + React 18 path. | HIGH — shadcn docs |
| `lucide-react` | **1.8.x** | Icon library | Tree-shakeable, MIT. v1 GA (previously 0.x). Verified 2026-04-10. Use per-icon imports (`import { Play } from 'lucide-react'`) — the UI-SPEC requires this. | HIGH — npm latest 1.8.0 |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@tanstack/react-query-devtools` | 5.x | Query debugger | Dev only, strip in prod build |
| `zod` | 3.x (NOT v4) | Runtime schema validation for set-log parse result, auto-progression response, Edge Function payloads | STACK.md pins v3; `zod@4.3.6` is latest but v4 changed import paths. Stay on v3. |
| `date-fns` | 3.x | Date math for streaks, "Week 2/4" computation, cross-day session detection, session duration display | STACK.md pins v3. Current npm latest is 4.1.0 but v3 is still actively maintained. |
| `clsx` | 2.x | Conditional classNames | shadcn dependency |
| `tailwind-merge` | 2.x | Resolve Tailwind class conflicts | shadcn dependency |
| `@radix-ui/react-*` | latest | Primitives under shadcn | Installed implicitly via `npx shadcn add <component>` |
| `recharts` | 2.x | Sparkline on exercise detail page (last e1RM trend) | UI-SPEC requires Recharts; lazy-load only in detail sheet to stay under 200KB bundle budget |

### Server-side additions (no new packages — uses existing infra)

| Component | Tech | Notes |
|-----------|------|-------|
| `rest_timers` table | SQL migration | See "Architecture Patterns" for DDL |
| `get_recommended_weight` SQL function | PL/pgSQL | See "Code Examples" |
| `finalize_workout_session` SQL function or Edge Function | PL/pgSQL preferred | Atomic: loops logged sets, computes e1RM, writes benchmarks, returns PR list |
| `rest_timer_dispatcher` | pg_cron + pg_net + Edge Function (or new n8n workflow) | Fires Telegram push when `expires_at` < NOW(). Pg_cron + pg_net is simpler than adding an n8n workflow. |
| `phase3-set-log-handler` | n8n sub-workflow | New. Invoked from existing `phase2-message-router` Intent Route `log_set` branch (currently "Send Coming Soon"). |
| `phase3-coach-swap-handler` | n8n sub-workflow | New. MEDIUM-tier OpenRouter call + `workout_exercises` UPDATE. |

**Installation (Mini App workspace):**

```bash
# scaffold
npm create vite@5 mini-app -- --template react-ts
cd mini-app

# core (exact-ish pins)
npm install react@18.3.1 react-dom@18.3.1
npm install @telegram-apps/sdk-react@2.0.25
npm install @supabase/supabase-js@^2.103.0
npm install @tanstack/react-query@^5.97.0
npm install zustand@^5.0.12
npm install react-router-dom@^6.28.0
npm install react-lite-youtube-embed@^2.5.0
npm install recharts@^2.15.0
npm install zod@^3.24.0 date-fns@^3.6.0
npm install lucide-react@^1.8.0
npm install clsx tailwind-merge

# styling
npm install -D tailwindcss@^3.4.14 postcss autoprefixer
npx tailwindcss init -p

# shadcn — answer prompts: neutral base, CSS variables YES, React Server Components NO
npx shadcn@latest init
# then add required components per UI-SPEC
npx shadcn@latest add button card input slider sheet dialog tabs toast tooltip progress badge skeleton separator
```

**Version verification run on 2026-04-10:** `npm view @telegram-apps/sdk-react version` → 3.3.9 (latest); `npm view @telegram-apps/sdk-react@2 version` → 2.0.25 (latest v2); `npm view react version` → 19.2.5 (latest); `npm view lucide-react version` → 1.8.0; `npm view tailwindcss version` → 4.2.2; `npm view recharts version` → 3.8.1. The Phase 3 pins intentionally stay on older-major lines where CONTEXT/STATE.md locks dictate.

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `@telegram-apps/sdk-react@2` | `@telegram-apps/sdk-react@3.3.9` | v3 removed `useLaunchParams` hook and changed init flow. CONTEXT + STATE.md explicitly block v3. Do not use. |
| `tailwindcss@3.4` | `tailwindcss@4` | v4 requires React 19 per shadcn official init. Breaks locked React 18 constraint. Do not use. |
| `react-router-dom` | `@tanstack/react-router` | TanStack Router has better type-safety but heavier bundle and more setup for 4 pages. RRD is plenty. |
| `zustand@5` | Context + hooks only | Zustand is already in STACK.md; saves rewriting session state across routes. |
| `pg_cron` rest timer | New n8n Schedule Trigger workflow | Both work. pg_cron + pg_net is simpler (no new workflow file, no new n8n import), lives next to the data, and has zero extra infra. n8n Schedule Trigger is the choice if Pablo prefers all async work in n8n for monitoring parity with Phase 2 workflows. **Recommendation: pg_cron** for tighter coupling; planner can flip if ops prefers n8n. |
| Supabase Realtime for coach-swap | Poll-on-focus | Realtime is strictly better UX (immediate propagation when bot coach updates the session). Poll-on-focus is the fallback. Plan both — Realtime as primary, focus refetch as resilience. |
| Current-exercise tracking via a new column on `workout_sessions` | Derive from `workout_sets.logged_at` | Adding `current_exercise_id UUID NULLABLE` to `workout_sessions` is cheap and eliminates a race ("I logged a set but the page hasn't re-derived"). **Recommendation: add the column.** |

## Architecture Patterns

### Recommended workspace structure

Phase 3 introduces the first frontend in the repo. Create a new workspace at `mini-app/`:

```
ai-coach/
├── mini-app/                          # NEW Phase 3 workspace
│   ├── src/
│   │   ├── main.tsx                   # Vite entry
│   │   ├── App.tsx                    # Router + providers
│   │   ├── lib/
│   │   │   ├── supabase.ts            # anon-client singleton, setSession on boot
│   │   │   ├── telegram.ts            # retrieveLaunchParams wrapper, haptics, showConfirm
│   │   │   ├── auth.ts                # validate-telegram POST + token persistence
│   │   │   └── queryClient.ts         # TanStack Query default options
│   │   ├── components/
│   │   │   ├── ThemeBridge.tsx        # themeParams → CSS vars, .dark toggle
│   │   │   ├── BottomTabs.tsx         # shared shell
│   │   │   └── ui/                    # shadcn-generated components
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── ExerciseLibrary.tsx
│   │   │   ├── ExerciseDetailSheet.tsx
│   │   │   ├── ActiveWorkout.tsx
│   │   │   ├── SessionSummary.tsx
│   │   │   └── WorkoutHistory.tsx
│   │   ├── features/
│   │   │   ├── session/
│   │   │   │   ├── useSession.ts      # TanStack Query: fetch session, mutations
│   │   │   │   ├── useLogSet.ts       # optimistic insert to workout_sets
│   │   │   │   ├── useRestTimer.ts    # reads rest_timers row + countdown
│   │   │   │   ├── useAutoProgression.ts  # calls get_recommended_weight RPC
│   │   │   │   └── sessionStore.ts    # Zustand: current exercise index, UI-only
│   │   │   ├── exercises/
│   │   │   │   ├── useExerciseSearch.ts  # hybrid_exercise_search RPC
│   │   │   │   └── useExerciseHistory.ts  # last 3 sessions per exercise
│   │   │   └── history/
│   │   │       └── useSessionHistory.ts
│   │   ├── types/                     # zod schemas for all DTOs
│   │   └── styles/globals.css         # shadcn CSS vars + Telegram bridge
│   ├── index.html
│   ├── vite.config.ts                 # with disableVerticalSwipes injection
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   └── package.json
├── supabase/
│   └── migrations/
│       ├── 006_phase3_rest_timers.sql           # NEW
│       ├── 007_phase3_session_current_exercise.sql  # NEW (current_exercise_id)
│       ├── 008_phase3_auto_progression_fn.sql   # NEW (get_recommended_weight)
│       ├── 009_phase3_finalize_session_fn.sql   # NEW (finalize_workout_session)
│       └── 010_phase3_rest_timer_cron.sql       # NEW (pg_cron + pg_net dispatcher)
├── supabase/functions/
│   └── telegram-notify/              # NEW Edge Function — posts sendMessage via bot token
└── n8n/workflows/
    ├── phase3-set-log-handler.json              # NEW
    └── phase3-coach-swap-handler.json           # NEW
```

### Pattern 1: Mini App bootstrap and auth

**What:** Single `main.tsx` entry retrieves Telegram initData, exchanges it at `validate-telegram` for a Supabase JWT, then mounts the app with Supabase session set.

**When:** Every Mini App cold start.

**Example:**
```typescript
// mini-app/src/main.tsx
// Source: composite of @telegram-apps/sdk-react 2.x API
// (https://docs.telegram-mini-apps.com/packages/telegram-apps-sdk-react/2-x)
// and existing validate-telegram Edge Function.
import { retrieveLaunchParams, postEvent } from '@telegram-apps/sdk-react';
import { createClient } from '@supabase/supabase-js';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import App from './App';

async function bootstrap() {
  const { initDataRaw } = retrieveLaunchParams();
  if (!initDataRaw) throw new Error('No initData — not inside Telegram');

  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/validate-telegram`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initDataRaw }),
  });
  if (!res.ok) throw new Error('Auth failed');
  const { access_token, refresh_token } = await res.json();

  const supabase = createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_ANON_KEY, // NEVER service_role
  );
  await supabase.auth.setSession({ access_token, refresh_token });

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <QueryClientProvider client={queryClient}>
      <App supabase={supabase} />
    </QueryClientProvider>,
  );
}

bootstrap().catch(e => {
  document.body.innerText = 'Auth failed. Reopen from Telegram.';
  console.error(e);
});
```

### Pattern 2: ThemeBridge — Telegram theme → CSS variables

**What:** Subscribe to `themeParams`, write 7 Telegram colors to `document.documentElement.style`, toggle `.dark` on `<html>` based on luminance.

**When:** On app mount and whenever `themeParams` changes.

**Example:** see `03-UI-SPEC.md` §Color (`isDarkBackground` function is already spelled out verbatim). Planner should lift that function directly into `src/components/ThemeBridge.tsx`.

### Pattern 3: Optimistic set logging with TanStack Query + Zustand

**What:** UI state (current exercise index, stepper values, selected RPE) lives in Zustand. Server state (the session and its sets) lives in TanStack Query cache. Logging a set is a mutation with `onMutate` → optimistic insert, `onError` → rollback + toast, `onSuccess` → invalidate.

**When:** Every tap of "Log set" in the Active Workout page.

**Example:**
```typescript
// features/session/useLogSet.ts
// Source: TanStack Query v5 optimistic update pattern (https://tanstack.com/query/v5/docs/react/guides/optimistic-updates)
export function useLogSet(sessionId: string) {
  const supabase = useSupabase();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { workout_exercise_id: string; set_number: number; weight_kg: number; reps: number; rpe: number; }) => {
      const { data, error } = await supabase.from('workout_sets').insert({
        workout_exercise_id: payload.workout_exercise_id,
        user_id: (await supabase.auth.getUser()).data.user!.id,
        set_number: payload.set_number,
        weight_kg: payload.weight_kg,
        reps: payload.reps,
        rpe: payload.rpe,
        completed: true,
        logged_at: new Date().toISOString(),
      }).select().single();
      if (error) throw error;
      return data;
    },
    onMutate: async (payload) => {
      await qc.cancelQueries({ queryKey: ['session', sessionId] });
      const prev = qc.getQueryData(['session', sessionId]);
      qc.setQueryData(['session', sessionId], (old: any) => addSetOptimistic(old, payload));
      return { prev };
    },
    onError: (_err, _payload, ctx) => {
      qc.setQueryData(['session', sessionId], ctx?.prev);
      hapticFeedback.notificationOccurred('error');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['session', sessionId] });
    },
  });
}
```

### Pattern 4: Rest timer as a single-row Supabase record

**What:** A dedicated `rest_timers` table holds at most one active row per user. Mini App reads it on focus/mount and renders a client-side countdown from `expires_at - now()`. A pg_cron job runs every 10 seconds, selects rows where `expires_at < now() AND notified_at IS NULL`, calls `telegram-notify` via `pg_net.http_post`, marks `notified_at`.

**When to use:** Whenever the Mini App is closed mid-rest OR a rest interval exists. Centralized record-as-source-of-truth eliminates client drift and cross-device sync.

### Pattern 5: Server-side auto-progression via SQL function

**What:** `get_recommended_weight(p_user_id, p_exercise_id, p_prescribed_weight_kg)` — reads last 3 completed sessions' avg RPE for that (user, exercise) pair, applies the CONTEXT rule, returns `{recommended_kg, rule_applied, last_3_rpes, source}`. Called once per exercise load in the Active Workout page.

**When:** Computed lazily when the Active Workout page loads the current exercise's sets.

### Pattern 6: n8n set-log sub-workflow

**What:** A new n8n workflow `phase3-set-log-handler` that is triggered by an `executeWorkflow` node in `phase2-message-router`'s Intent Route `log_set` branch. Steps: (1) regex parse, (2) on regex miss, OpenRouter EASY-tier call with structured-output prompt, (3) zod validation, (4) find active `workout_sessions` row for user, (5) find current `workout_exercises` row via `workout_sessions.current_exercise_id`, (6) `workout_sets` INSERT, (7) Telegram `sendMessage` with silent confirmation line.

**When:** Every Telegram message classified as `log_set` by the existing `phase2-message-router` Classify Intent node.

### Pattern 7: n8n coach-swap sub-workflow

**What:** New workflow `phase3-coach-swap-handler` triggered from `phase2-message-router` Intent Route `swap_exercise` branch (add the branch). Steps: (1) extract reason from user message, (2) look up current exercise + program context, (3) MEDIUM-tier OpenRouter call with constrained prompt (same movement pattern, equipment compatibility, injury respect), (4) RAG lookup against `hybrid_exercise_search` to validate the suggested alternative exists, (5) UPDATE `workout_exercises.exercise_id`, (6) Telegram reply with the swap explanation.

**When:** User messages the bot mid-workout asking for a substitute.

### Anti-Patterns to Avoid

- **Do NOT derive "current exercise" from `workout_sets.logged_at` alone.** Race condition when the UI opens before the first set is logged, and when the bot NL logger runs in parallel. Add a `current_exercise_id` column to `workout_sessions` and update it atomically when the user advances.
- **Do NOT write the rest timer to client-only state (localStorage, sessionStorage, in-memory).** CONTEXT locks "server-side persistence, Telegram push on expire."
- **Do NOT attempt to stream program generation or set-log parsing through the Mini App.** Set parsing is via the bot (Telegram). Program generation happens in Phase 2 and is async.
- **Do NOT bundle `service_role` key anywhere in `mini-app/`.** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` may exist as `VITE_`-prefixed env vars. Add a bundle scan to CI (Pitfall 3 in PITFALLS.md).
- **Do NOT call OpenRouter directly from the Mini App.** All AI routing is server-side (n8n or Edge Functions) so the three-tier routing logic and cost logging stay consistent.
- **Do NOT use `100vh` for full-height layouts.** Telegram's bottom bar expands and collapses; use `var(--tg-viewport-stable-height)` or the SDK's `viewport` signal (already specified in UI-SPEC).
- **Do NOT use `@tma.js/sdk` directly.** Always use `@telegram-apps/sdk-react` 2.x so React hooks work out of the box and the v3 migration discussion is avoided.
- **Do NOT add a swap button to the Mini App.** CONTEXT + UI-SPEC both forbid this (load-bearing "coach chooses the exercises" principle).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Telegram initData HMAC validation | Custom crypto code | Existing `validate-telegram` Edge Function | Already deployed, tested, and handles all edge cases including the deterministic-password JWT pattern. |
| e1RM calculation | Inline math | Existing `calculate_e1rm(weight, reps)` SQL function in `003_functions.sql` | Already deployed. IMMUTABLE. Safe to use in generated columns or views. |
| Hybrid exercise search | Custom vector + FTS code | Existing `hybrid_exercise_search` RPC in `003_functions.sql` | Already handles NULL embedding fallback. Called via `supabase.rpc(...)`. |
| Telegram send-message from Edge Function | Raw fetch + token handling | Small `telegram-notify` helper Edge Function that wraps the Bot API | Keeps the bot token server-side only and centralizes retry/error handling per AUTO-04 error trigger pattern. |
| Rest timer scheduler | JavaScript setInterval on client | `pg_cron` + `pg_net` + `telegram-notify` Edge Function | Client-side timers die on app close. Server-side scheduling is the contract. pg_cron beats adding a new n8n workflow because it lives next to the data. |
| Scheduled-task plumbing | New n8n workflow for rest-timer polling | `pg_cron` | See above. If planner prefers n8n for observability, it's the alternative — both are valid. |
| Supabase Realtime setup | Custom WebSocket polling | `supabase.channel(...).on('postgres_changes', ...)` for the active session row | First-class feature; handles reconnection and RLS. |
| Optimistic UI rollback | Custom state tracking | TanStack Query `onMutate`/`onError` | Battle-tested; pairs directly with Supabase responses. |
| Set-log regex parser | Custom tokenizer | Three anchored regexes + EASY-tier fallback | See "Code Examples" — the set of formats is small and enumerable. |
| Auto-progression logic | Anywhere client-side | SQL function `get_recommended_weight` | Deterministic rule, lives next to the data, returns a structured row the client uses directly. |
| PR detection | Client loop | A `finalize_workout_session` SQL function | Atomic. Runs when user hits "Finish workout". Returns the list of new PRs the UI displays in the summary. |
| YouTube inline `<video>` | Native `<video>` tag | `react-lite-youtube-embed` (iframe) | UI-SPEC and STACK.md both confirm inline video is unreliable across Telegram WebView iOS/Android. Iframe is the only reliable path. |
| Date/time math | Raw Date arithmetic | `date-fns` | Streaks, cross-day resume detection, week-of-program math all need reliable timezone handling. |
| Telegram haptics | `navigator.vibrate` | `hapticFeedback` from `@telegram-apps/sdk-react` | Native Telegram pattern that works across iOS/Android. |
| Form state | Custom refs | Zustand transient store | Already in stack; zero boilerplate for the weight/reps/rpe pending values. |

**Key insight:** Phase 3 is mostly about **wiring**. Every significant "primitive" (Epley formula, HMAC auth, exercise search, RLS policies, error triggers, cost logging) already exists as a result of Phases 1 and 2. The research risk is low; the integration surface is high.

## Common Pitfalls

### Pitfall 1: React 19 / Tailwind v4 / shadcn defaults pull the stack off the locked React 18 + Vite 5 path

**What goes wrong:** Running `npm create vite@latest` in 2026 picks Vite 8 + React 19. Running `npx shadcn@latest init` with defaults picks Tailwind v4 + React 19. The Mini App then fails to work with `@telegram-apps/sdk-react@2.x`, or quietly pulls in v3 and breaks `useLaunchParams`.

**Why it happens:** All three tools aggressively default to their latest majors. STACK.md + STATE.md + CONTEXT explicitly pin older majors for TMA SDK compatibility, but the pins are documentation, not enforcement.

**How to avoid:**
- Use `npm create vite@5 mini-app -- --template react-ts` (pinned).
- After scaffold, immediately overwrite `package.json` dependencies with exact pins listed in Standard Stack above.
- When running `npx shadcn@latest init`, choose the "use Tailwind v3" path (the init prompt offers this for existing React 18 projects).
- Add a CI check (`scripts/test-phase3-pins.sh`) that parses `mini-app/package.json` and fails if `react` starts with `19`, `tailwindcss` starts with `4`, `vite` starts with `6+`, or `@telegram-apps/sdk-react` starts with `3`.
- Install `@telegram-apps/sdk-react@2.0.25` with an exact pin (not caret).

**Warning signs:**
- `package.json` contains `"react": "^19.x"` after scaffold.
- `useLaunchParams` not found at runtime.
- Tailwind v4 `@theme` syntax appears in `globals.css` (v4 only).

### Pitfall 2: RLS blocks the Mini App's cross-table reads

**What goes wrong:** The Mini App queries `workout_sessions` → `workout_exercises` → `workout_sets` via a joined select. `workout_exercises` has an EXISTS-subquery RLS policy joining back to `workout_sessions`. If the policy doesn't use the user's JWT or the query skips the join, the client gets empty results silently.

**Why it happens:** Supabase silently returns empty arrays when RLS denies — no error. Test data inserted as `postgres` in SQL Editor passes RLS checks that fail via the anon client.

**How to avoid:**
- Always test Mini App DB queries with the real JWT from `validate-telegram`, never from SQL Editor.
- Write a Nyquist test that inserts a session as User A and verifies User B cannot read it via the anon client with User B's JWT. This already exists partly as `test-rls.sh` from Phase 1 — Phase 3 extends it to cover `workout_sets` and the new `rest_timers` table.
- For nested queries, use `supabase.from('workout_sessions').select('*, workout_exercises(*, workout_sets(*))').eq('id', sessionId).single()` — RLS will filter the children correctly.
- New tables (`rest_timers`) MUST get RLS policies in the same migration that creates them. Don't defer.

**Warning signs:**
- Active Workout page shows "no sets" for a session that clearly has them.
- Logs show 200 OK from `rest`/`v1`/`workout_exercises` but `data === []`.
- `EXPLAIN ANALYZE` on the active-session query shows Seq Scan instead of using `idx_sessions_user_date`.

### Pitfall 3: Telegram initData expires after 1 hour; long workouts exceed this

**What goes wrong:** User opens the Mini App, starts a 75-minute workout, logs set 1 at minute 0 (JWT OK), logs set 14 at minute 72. Meanwhile the original `initData` freshness window has elapsed, but the JWT itself is still valid because Supabase refresh tokens don't expire based on initData age.

**Why it happens:** `validate-telegram` rejects initData older than 3600 seconds (code inspection at `index.ts:63-68`). The JWT issued from it has its own independent lifetime (~1h access token, refreshable via refresh token). In practice Supabase will auto-refresh. But if the access token expires mid-session and refresh fails (network blip), the user loses the session.

**How to avoid:**
- Enable `autoRefreshToken: true` (default) on the Supabase client.
- Handle `onAuthStateChange` event `TOKEN_REFRESHED` gracefully.
- If refresh fails, fall back to calling `validate-telegram` again with fresh `retrieveLaunchParams()` (which regenerates initData).
- Do NOT treat the 3600s initData freshness check as the session lifetime — it's only the bootstrap freshness window.

**Warning signs:**
- User reports that the middle of a long workout "froze" or started returning 401s.
- Supabase logs show JWT expired but no refresh attempt.

### Pitfall 4: Closing the Mini App loses unsaved stepper state

**What goes wrong:** User adjusts the weight stepper, selects RPE, taps home button on phone (backgrounding the Mini App), comes back 2 minutes later — the stepper value is reset to the auto-progression default because Zustand state is in-memory only.

**Why it happens:** Zustand stores aren't persisted by default. Telegram WebView may kill the JS context on backgrounding (iOS especially).

**How to avoid:**
- Persist ONLY the transient stepper state to `sessionStorage` via Zustand's `persist` middleware. Clear on set logged.
- Rest timer state is already server-side (rest_timers row), so it survives.
- The current exercise index is server-side (`workout_sessions.current_exercise_id`), so it survives.
- Do NOT persist the entire session to client storage — rely on the server.

**Warning signs:**
- User reports losing their pending weight value after switching apps.
- Zustand devtools shows the store reset after WebView relaunch.

### Pitfall 5: NL set parser attaches a log to the wrong exercise when user is between exercises

**What goes wrong:** User finishes set 3/3 of Bench Press, auto-advances to Overhead Press, Mini App sets `current_exercise_id = OHP`. In parallel, user types "80 x 8 rpe 8" in Telegram intending it for OHP, but the client advance and the server write race — the NL logger reads `current_exercise_id` as Bench and attaches the set wrong.

**Why it happens:** The Mini App and the Telegram bot are two independent clients writing to the same session.

**How to avoid:**
- Only advance `current_exercise_id` on the server after the set insert succeeds. The Mini App's mutation is: (1) INSERT workout_set, (2) if set_number == target_sets, UPDATE workout_sessions.current_exercise_id = next exercise — both in a single transaction (use an RPC).
- The NL logger reads `current_exercise_id` inside its own transaction after an advisory lock on the session row.
- Worst case: surface ambiguity to the user ("Logged to Bench Press — not what you meant?") but only if NL timestamp is within 10s of a Mini App advance.

**Warning signs:**
- Sets showing up under the wrong exercise in history.
- Users reporting they "logged to the wrong thing".

### Pitfall 6: Rest timer pg_cron + pg_net not enabled by default on Supabase

**What goes wrong:** Migration 010 tries `CREATE EXTENSION pg_cron` and it's not enabled on the project. Rest timer dispatcher never fires.

**Why it happens:** pg_cron and pg_net are extensions that must be enabled per-project via the Supabase Dashboard (Database → Extensions).

**How to avoid:**
- Verify both extensions are enabled on the target project BEFORE writing migration 010.
- Migration 010 starts with `CREATE EXTENSION IF NOT EXISTS pg_cron; CREATE EXTENSION IF NOT EXISTS pg_net;` — if these fail, the migration itself fails early instead of silently running without the dispatcher.
- Nyquist test `test-phase3-rest-timer.sh`: insert a row with `expires_at = now() - 1 second`, wait 20 seconds, verify `notified_at` is populated.

**Warning signs:**
- Rest timer expires, no Telegram push arrives.
- `SELECT * FROM cron.job;` shows no scheduled job.

### Pitfall 7: Supabase Realtime subscription leaks if component unmounts during navigation

**What goes wrong:** User opens Active Workout, the component subscribes to Realtime changes on the session. User navigates to History. The subscription is still alive because cleanup wasn't registered in `useEffect`. Multiple navigations compound, each adding a subscription. Supabase's channel quota hits eventually.

**Why it happens:** Realtime subscriptions need explicit `removeChannel` on unmount.

**How to avoid:**
```typescript
useEffect(() => {
  const channel = supabase.channel(`session:${sessionId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'workout_exercises', filter: `session_id=eq.${sessionId}` }, handleChange)
    .subscribe();
  return () => { supabase.removeChannel(channel); };
}, [sessionId]);
```

### Pitfall 8: PR detection false positives from warmup sets

**What goes wrong:** User logs a warmup set of Bench at 60kg × 5, which Epley estimates as 70kg e1RM. If the previous best was 65kg e1RM, a spurious PR fires on a warmup.

**Why it happens:** `workout_sets.set_type` column exists (`warmup`, `working`, `drop`, `backoff`, `amrap`) but nothing forces the Mini App to use it.

**How to avoid:**
- Default `set_type = 'working'` in the Mini App stepper.
- `finalize_workout_session` SQL function filters to `set_type = 'working' AND completed = TRUE AND skipped = FALSE` when computing per-exercise max e1RM.
- Optionally: Mini App shows a "Warmup" toggle above the stepper for flexibility, but Phase 3 can defer that to Phase 4.

**Warning signs:**
- PR badges firing on every session.
- History drill-down shows a low-weight "PR" row.

### Pitfall 9: Cross-day resume prompt shown to the user before Mini App auth completes

**What goes wrong:** App mounts, tries to read the in-progress session, and shows the cross-day resume dialog while auth is still in-flight — so the session query returns empty (RLS blocks), and the prompt flashes the "no session" state incorrectly.

**Why it happens:** Race between auth bootstrap and the first data fetch.

**How to avoid:**
- Show a full-screen `Skeleton` until auth + initial session query both resolve. Only render pages after that.
- TanStack Query's `enabled: !!session` guard on the session query.
- Bootstrap function in Pattern 1 awaits both `setSession` and a first `supabase.auth.getUser()` before mounting React.

## Code Examples

### Example 1: Auto-progression SQL function (server-side, deterministic)

```sql
-- Source: derived from 03-CONTEXT.md <decisions> Auto-Progression rule
-- Target: new migration 008_phase3_auto_progression_fn.sql
CREATE OR REPLACE FUNCTION public.get_recommended_weight(
    p_user_id        UUID,
    p_exercise_id    UUID,
    p_prescribed_kg  DECIMAL
)
RETURNS TABLE (
    recommended_kg  DECIMAL,
    rule_applied    TEXT,
    last_3_rpes     DECIMAL[],
    source          TEXT           -- 'progression' | 'prescribed'
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER   -- so RLS doesn't block the aggregate
SET search_path = public
AS $$
DECLARE
    v_rpes DECIMAL[];
    v_avg  DECIMAL;
    v_last_weight DECIMAL;
BEGIN
    -- Gather avg RPE per session (last 3 completed sessions for this user+exercise)
    SELECT array_agg(s.avg_rpe ORDER BY s.completed_at DESC)
    INTO v_rpes
    FROM (
        SELECT ws.completed_at, AVG(s.rpe) AS avg_rpe, MAX(s.weight_kg) AS top_weight
        FROM public.workout_sessions ws
        JOIN public.workout_exercises we ON we.session_id = ws.id
        JOIN public.workout_sets       s  ON s.workout_exercise_id = we.id
        WHERE ws.user_id = p_user_id
          AND we.exercise_id = p_exercise_id
          AND ws.status = 'completed'
          AND s.completed = TRUE
          AND s.skipped = FALSE
          AND s.set_type = 'working'
          AND s.rpe IS NOT NULL
        GROUP BY ws.id, ws.completed_at
        ORDER BY ws.completed_at DESC
        LIMIT 3
    ) s;

    IF v_rpes IS NULL OR array_length(v_rpes, 1) < 3 THEN
        RETURN QUERY SELECT p_prescribed_kg, 'insufficient_history'::TEXT, v_rpes, 'prescribed'::TEXT;
        RETURN;
    END IF;

    -- Most recent top working weight for this exercise
    SELECT MAX(s.weight_kg)
    INTO v_last_weight
    FROM public.workout_sessions ws
    JOIN public.workout_exercises we ON we.session_id = ws.id
    JOIN public.workout_sets       s  ON s.workout_exercise_id = we.id
    WHERE ws.user_id = p_user_id
      AND we.exercise_id = p_exercise_id
      AND ws.status = 'completed'
      AND s.set_type = 'working'
    ORDER BY ws.completed_at DESC
    LIMIT 1;

    v_avg := (v_rpes[1] + v_rpes[2] + v_rpes[3]) / 3.0;

    IF v_avg <= 7 THEN
        RETURN QUERY SELECT (v_last_weight + 2.5)::DECIMAL, 'avg_rpe_le_7_plus_2_5'::TEXT, v_rpes, 'progression'::TEXT;
    ELSIF v_avg > 8.5 THEN
        RETURN QUERY SELECT GREATEST(v_last_weight - 2.5, 0)::DECIMAL, 'avg_rpe_gt_8_5_minus_2_5'::TEXT, v_rpes, 'progression'::TEXT;
    ELSE
        RETURN QUERY SELECT v_last_weight::DECIMAL, 'avg_rpe_in_band_hold'::TEXT, v_rpes, 'progression'::TEXT;
    END IF;
END;
$$;

-- Client call:
-- const { data } = await supabase.rpc('get_recommended_weight', {
--   p_user_id: userId, p_exercise_id: exerciseId, p_prescribed_kg: prescribedKg,
-- });
```

### Example 2: Rest timer table + pg_cron dispatcher

```sql
-- Source: composite of CONTEXT rest timer decisions + Supabase pg_cron docs
-- https://supabase.com/docs/guides/cron
-- Target: new migrations 006 + 010

-- 006_phase3_rest_timers.sql
CREATE TABLE public.rest_timers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
    workout_exercise_id UUID NOT NULL REFERENCES public.workout_exercises(id) ON DELETE CASCADE,
    set_number INTEGER NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    notified_at TIMESTAMPTZ,
    skipped_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_rest_timers_active_per_user
  ON public.rest_timers(user_id)
  WHERE skipped_at IS NULL AND notified_at IS NULL;

CREATE INDEX idx_rest_timers_due
  ON public.rest_timers(expires_at)
  WHERE notified_at IS NULL AND skipped_at IS NULL;

ALTER TABLE public.rest_timers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rest_timers_select_own" ON public.rest_timers
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "rest_timers_insert_own" ON public.rest_timers
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "rest_timers_update_own" ON public.rest_timers
  FOR UPDATE USING (auth.uid() = user_id);

-- 010_phase3_rest_timer_cron.sql
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Every 10 seconds, post due timers to the telegram-notify Edge Function
SELECT cron.schedule(
  'rest_timer_dispatcher',
  '*/10 * * * * *',   -- requires pg_cron built with sub-minute support on Supabase
  $$
    SELECT net.http_post(
      url := current_setting('app.telegram_notify_url'),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', concat('Bearer ', current_setting('app.service_role_key'))
      ),
      body := jsonb_build_object(
        'timer_id', rt.id,
        'user_id', rt.user_id,
        'session_id', rt.session_id
      )
    )
    FROM public.rest_timers rt
    WHERE rt.expires_at <= NOW()
      AND rt.notified_at IS NULL
      AND rt.skipped_at IS NULL
    LIMIT 50;
  $$
);
```

Note: Supabase pg_cron supports minute-resolution by default. For sub-minute resolution, use cron syntax with seconds (`*/10 * * * * *`) if the Supabase instance supports it. **If not**, fall back to minute-resolution and accept up to 60s of rest-over notification delay — probably acceptable. **Alternative**: use an n8n Schedule Trigger workflow running every 15 seconds.

### Example 3: NL set-log regex (for n8n Code node)

```javascript
// Source: CONTEXT Set Logging — Telegram Natural Language section.
// Target: n8n Code node inside phase3-set-log-handler.json (before the AI fallback path).

const input = (items[0].json.text || '').trim().toLowerCase();

// Format 1: "80kg x 8 rpe 8", "80 kg x 8 rpe 8.5", "82.5kg x 6 rpe 9"
const RE_KG_X_REPS_RPE = /^(\d+(?:\.\d+)?)\s*kg\s*[x*×]\s*(\d+)\s*(?:reps?\s*)?(?:rpe|@)\s*(\d+(?:\.\d+)?)$/i;
// Format 2: "80 8 8" (whitespace-separated shorthand)
const RE_SPACE = /^(\d+(?:\.\d+)?)\s+(\d+)\s+(\d+(?:\.\d+)?)$/;
// Format 3: "80kg 8 reps 8 rpe"
const RE_VERBOSE = /^(\d+(?:\.\d+)?)\s*kg\s*(\d+)\s*reps?\s*(\d+(?:\.\d+)?)\s*rpe$/i;

let parsed = null;
for (const re of [RE_KG_X_REPS_RPE, RE_VERBOSE, RE_SPACE]) {
  const m = re.exec(input);
  if (m) {
    parsed = {
      weight_kg: parseFloat(m[1]),
      reps: parseInt(m[2], 10),
      rpe: parseFloat(m[3]),
      _source: 'regex',
    };
    break;
  }
}

// Bounds check per ERRH-03 — delegate to validation node if out of range
if (parsed && (parsed.weight_kg < 0 || parsed.weight_kg > 500 || parsed.reps < 1 || parsed.reps > 100 || parsed.rpe < 1 || parsed.rpe > 10)) {
  parsed = null;
}

return [{ json: { parsed, needs_ai_fallback: parsed === null, raw: input } }];
```

### Example 4: Active session query with nested select (Mini App)

```typescript
// Source: Supabase JS client v2 nested select pattern
// (https://supabase.com/docs/reference/javascript/select#query-foreign-tables)
export async function fetchActiveSession(supabase: SupabaseClient, userId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('workout_sessions')
    .select(`
      id, day_name, day_number, week_number, status,
      started_at, completed_at, current_exercise_id,
      workout_exercises (
        id, exercise_id, order_in_session, target_sets, target_reps_min, target_reps_max,
        target_rpe, target_weight_kg, rest_seconds, is_completed,
        exercise:exercises (id, name, video_url, form_cues, muscle_group_primary),
        workout_sets (id, set_number, weight_kg, reps, rpe, completed, skipped, logged_at)
      )
    `)
    .eq('user_id', userId)
    .eq('scheduled_date', today)
    .in('status', ['scheduled', 'in_progress'])
    .order('order_in_session', { referencedTable: 'workout_exercises' })
    .maybeSingle();

  if (error) throw error;
  return data;
}
```

### Example 5: ThemeBridge luminance-based dark mode toggle

See `03-UI-SPEC.md` §Color (`isDarkBackground` function — already specified verbatim in the UI spec). The planner should lift it directly into `mini-app/src/components/ThemeBridge.tsx`.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `@vkruglikov/react-telegram-web-app` (unofficial) | `@telegram-apps/sdk-react@2.x` (official) | 2024 | Official SDK has first-class hooks, is maintained by Telegram, and pairs with the `docs.telegram-mini-apps.com` documentation site. Use the official package. |
| `@telegram-apps/sdk-react@2` | `@telegram-apps/sdk-react@3` | Late 2024 / 2025 | v3 removed `useLaunchParams` hook, changed the `init()` shape, and adjusted scoped signals. CONTEXT + STATE.md **block v3** for Phase 3 due to compatibility unknowns. Phase 3 stays on v2.0.25. |
| Tailwind CSS v3 | Tailwind CSS v4 | 2025 | v4 uses CSS-first config, the `@theme` directive, and is only the shadcn default path alongside React 19. Phase 3 uses **v3** because it pairs with React 18. |
| shadcn CLI defaults (Tailwind v3) | shadcn CLI defaults (Tailwind v4 + React 19) | 2025 | Phase 3 must explicitly use the backward-compat path. |
| Recharts 2.x | Recharts 3.x | 2025 | 3.x rewrote the internal render pipeline. `recharts@3.8.1` is latest; Phase 3 can use 2.x for lowest risk (sparkline only). Planner's call. |
| PHP-style server-render rest timer | Client countdown + server-authoritative expires_at | — | The CONTEXT decision (server-authoritative timer + Telegram push on expiry) is the modern pattern for cross-device workout apps. |
| LangChain.js for set parsing fallback | Direct OpenRouter structured-output call | 2024 | LangChain is overkill for a 50-token parse prompt. Use OpenRouter's JSON mode (EASY tier). |

**Deprecated/outdated:**
- `@tma.js/sdk` and `@tma.js/sdk-react` — renamed to `@telegram-apps/sdk` and `@telegram-apps/sdk-react`. Old packages still on npm but should not be used for new work.
- `useLaunchParams` React hook — present in sdk-react v2, removed in v3. Phase 3 uses it directly because v2 is locked.
- Inline `<video>` for workout demos — unreliable in Telegram WebView on iOS/Android. Use `react-lite-youtube-embed` iframe.
- React 19's `use()` data-fetching hook — not usable with locked React 18.

## Open Questions

1. **Does Supabase's pg_cron build support sub-minute schedules?**
   - What we know: Standard pg_cron uses minute resolution. Some Supabase regions have a pg_cron build with sub-minute (`*/10 * * * * *`) support.
   - What's unclear: Whether this is enabled on Pablo's project.
   - Recommendation: Planner verifies at migration-plan time. Fallback is minute-resolution (60s worst-case rest-over notification delay) — likely acceptable. If not, use an n8n Schedule Trigger set to 15s instead. Either works with the same `rest_timers` table shape.

2. **Where does the rest-timer notification send the Telegram message?**
   - What we know: `telegram-notify` Edge Function reads the `users.telegram_id` for the timer's `user_id` and posts to `https://api.telegram.org/bot<TOKEN>/sendMessage`.
   - What's unclear: Whether the bot token should be read from Edge Function env (separate from n8n env) or proxied through an existing n8n webhook.
   - Recommendation: New Edge Function with `TELEGRAM_BOT_TOKEN` env var (already set for `validate-telegram`). Keeps the bot token in one place.

3. **Does the exercise library detail sheet need to lazy-load Recharts or can it load eagerly?**
   - What we know: UI-SPEC bundle budget is 200KB gzipped. Recharts is ~90KB gzipped. Lazy-loading via `React.lazy` is straightforward.
   - What's unclear: Whether the planner wants to ship Recharts eagerly for smoother first-detail-open or keep it lazy.
   - Recommendation: Lazy-load. The exercise detail sheet is a secondary surface and users tolerate a brief spinner.

4. **Streak calculation rule** (marked as Claude's discretion in CONTEXT):
   - What we know: CONTEXT says "streak 5" appears on the dashboard; the user left the exact rule to Claude.
   - Recommendation: "Training-day streak = consecutive prescribed training days where the user completed at least one set. Rest days do not count either way. Missing a prescribed training day resets the streak to 0." Compute on the client from the last 14 days of `workout_sessions`. Document the rule in the Dashboard plan.

5. **Does the existing `phase2-message-router` Classify Intent prompt already recognize `log_set` and `swap_exercise`?**
   - What we know: The workflow has a "Classify Intent" HTTP node calling OpenRouter, and an "Intent Route" switch handling `onboarding`, `view_program`. The default branch is "Send Coming Soon".
   - What's unclear: Whether the classification prompt lists `log_set` and `swap_exercise` as valid outputs. Needs inspection.
   - Recommendation: Planner reads the Classify Intent prompt during planning and either confirms both intents are already allowed or adds them. Low-risk edit.

6. **Should `finalize_workout_session` be a SQL function or an Edge Function?**
   - What we know: It runs on explicit "Finish workout" tap, computes per-exercise max e1RM, writes `strength_benchmarks`, detects PRs, updates program `current_week` if needed, returns a summary.
   - Tradeoff: SQL function is atomic, fast, stays next to the data. Edge Function is easier to test with TypeScript but requires a round-trip and a service-role client.
   - Recommendation: **SQL function** (migration 009) — matches the existing pattern in 003_functions.sql.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Mixed — (1) Bash + psql for SQL/RLS tests, (2) Node standalone scripts for pure logic (regex, rule evaluation), (3) Deno test for Edge Functions (already used in `validate-telegram`), (4) Vitest for Mini App component/unit tests |
| Config file | `mini-app/vitest.config.ts` (NEW — part of Wave 0), existing `scripts/*.sh` patterns |
| Quick run command | `cd mini-app && npm run test -- --run` (Vitest) + `bash scripts/test-phase3-quick.sh` (Bash unit tests) |
| Full suite command | `bash scripts/test-phase3-full.sh` — runs all bash tests + `cd mini-app && npm run test -- --run --coverage` |
| Phase gate | Full suite green before `/gsd:verify-work` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| WKCO-01 | Start today's session; navigate exercises | integration | `cd mini-app && vitest run src/pages/ActiveWorkout.test.tsx` | Wave 0 |
| WKCO-02a | Regex parser handles 3 canonical formats | unit | `node scripts/test-set-log-parser.js` | Wave 0 |
| WKCO-02b | AI fallback called when regex misses | integration | `bash scripts/test-phase3-nl-log-fallback.sh` (mocks OpenRouter) | Wave 0 |
| WKCO-02c | Silent success reply format | integration | `bash scripts/test-phase3-nl-log-reply.sh` (mocks Telegram) | Wave 0 |
| WKCO-03 | Mini App UI inserts `workout_sets` with RLS | integration | `cd mini-app && vitest run src/features/session/useLogSet.test.ts` | Wave 0 |
| WKCO-04 | RPE rolling avg computed correctly | unit | `node scripts/test-rpe-rolling-avg.js` | Wave 0 |
| WKCO-05a | `get_recommended_weight` rule evaluation | unit (SQL) | `bash scripts/test-auto-progression.sh` | Wave 0 |
| WKCO-05b | Insufficient history falls back to prescribed | unit (SQL) | `bash scripts/test-auto-progression.sh` (same) | Wave 0 |
| WKCO-06a | `rest_timers` insert + RLS | unit (SQL) | `bash scripts/test-rest-timer-rls.sh` | Wave 0 |
| WKCO-06b | pg_cron dispatcher fires for due timers | integration | `bash scripts/test-rest-timer-dispatcher.sh` | Wave 0 |
| WKCO-06c | Client countdown reads server expires_at | unit | `cd mini-app && vitest run src/features/session/useRestTimer.test.ts` | Wave 0 |
| WKCO-07 | `finalize_workout_session` writes e1RM benchmark | unit (SQL) | `bash scripts/test-finalize-session.sh` | Wave 0 |
| TGMA-01 | Auth bootstrap + token refresh | integration | `cd mini-app && vitest run src/lib/auth.test.ts` | Wave 0 |
| TGMA-02 | Dashboard renders Today card from live session | integration | `cd mini-app && vitest run src/pages/Dashboard.test.tsx` | Wave 0 |
| TGMA-03a | `hybrid_exercise_search` returns results | unit (SQL, already exists) | `bash scripts/test-hybrid-search.sh` | Exists |
| TGMA-03b | Library UI applies filter predicates | integration | `cd mini-app && vitest run src/pages/ExerciseLibrary.test.tsx` | Wave 0 |
| TGMA-04 | Active Workout rendering + state | integration | covered by WKCO-01 | — |
| TGMA-05 | History page shows completed sessions with PRs | integration | `cd mini-app && vitest run src/pages/WorkoutHistory.test.tsx` | Wave 0 |
| RLS | Cross-user read denied on all new tables | unit (SQL) | `bash scripts/test-phase3-rls.sh` — extends Phase 1 `test-rls.sh` with `rest_timers` | Wave 0 |
| Pitfall 1 | Version pins enforced | unit | `bash scripts/test-phase3-pins.sh` — parses `mini-app/package.json` | Wave 0 |
| E2E | Full workout loop happy path | e2e (manual + optional Playwright) | Manual walkthrough documented in `03-VERIFICATION.md`; Playwright optional | Wave 0 (manual) |

### Sampling Rate

- **Per task commit:** `cd mini-app && npm run test -- --run --changed` (Vitest's changed-files mode) + whatever bash test matches the touched area.
- **Per wave merge:** `bash scripts/test-phase3-quick.sh` — runs all unit tests (no integration/DB tests).
- **Phase gate:** `bash scripts/test-phase3-full.sh` — runs quick + DB tests + Mini App component tests + Pitfall-1 pin check. Must be green before `/gsd:verify-work`.

### Non-deterministic outputs

- **`get_recommended_weight`:** Deterministic given the same input rows. Tests insert fixture sessions with known RPE values and assert exact recommended_kg output per rule branch.
- **Set-log AI fallback:** Non-deterministic. Test uses a mocked OpenRouter HTTP node returning a fixed JSON — does not call the real API.
- **Realtime propagation:** Eventually-consistent. Test uses a 2-second polling window to wait for the event, not a tight assertion.

### Wave 0 Gaps

- [ ] `mini-app/` workspace scaffold (Vite + React 18 + shadcn with locked versions)
- [ ] `mini-app/vitest.config.ts` — Vitest + jsdom + @testing-library/react
- [ ] `mini-app/src/test/setup.ts` — Telegram SDK mock, Supabase mock factory
- [ ] `scripts/test-phase3-quick.sh` — aggregator for unit tests
- [ ] `scripts/test-phase3-full.sh` — aggregator for all Phase 3 tests
- [ ] `scripts/test-phase3-pins.sh` — version pin enforcement
- [ ] `scripts/test-phase3-rls.sh` — RLS tests for `rest_timers` + cross-table
- [ ] `scripts/test-set-log-parser.js` — regex unit test
- [ ] `scripts/test-auto-progression.sh` — SQL function test with fixture data
- [ ] `scripts/test-rest-timer-rls.sh`, `scripts/test-rest-timer-dispatcher.sh`
- [ ] `scripts/test-finalize-session.sh`
- [ ] `scripts/test-phase3-nl-log-fallback.sh`, `scripts/test-phase3-nl-log-reply.sh`
- [ ] Mini App component test fixtures for Dashboard / ExerciseLibrary / ActiveWorkout / WorkoutHistory
- [ ] Extension of `scripts/test-phase2-integration.sh` to exercise the new `log_set` intent route

## Sources

### Primary (HIGH confidence)

- `C:\Users\Administrator\projects\ai-coach\.planning\phases\03-mini-app-workout-loop\03-CONTEXT.md` — user decisions, load-bearing for this phase
- `C:\Users\Administrator\projects\ai-coach\.planning\phases\03-mini-app-workout-loop\03-UI-SPEC.md` — approved UI design contract
- `C:\Users\Administrator\projects\ai-coach\.planning\research\STACK.md` — project-wide stack pins (locked)
- `C:\Users\Administrator\projects\ai-coach\.planning\research\PITFALLS.md` — project-wide pitfalls (service_role, RLS, initData, n8n errors, pgvector index)
- `C:\Users\Administrator\projects\ai-coach\.planning\STATE.md` — "React 18 + Vite 5.x for Mini App (do not upgrade to React 19 — TMA SDK compatibility unverified)"
- `C:\Users\Administrator\projects\ai-coach\supabase\migrations\001_initial_schema.sql` — `workout_sessions`, `workout_exercises`, `workout_sets`, `strength_benchmarks`, `exercises` table definitions
- `C:\Users\Administrator\projects\ai-coach\supabase\migrations\002_rls_policies.sql` — existing RLS policies, including the `workout_exercises` EXISTS subquery pattern
- `C:\Users\Administrator\projects\ai-coach\supabase\migrations\003_functions.sql` — `hybrid_exercise_search`, `calculate_e1rm` (Epley, already deployed)
- `C:\Users\Administrator\projects\ai-coach\supabase\functions\validate-telegram\index.ts` — existing Telegram initData → Supabase JWT handoff, reused unchanged
- `C:\Users\Administrator\projects\ai-coach\n8n\workflows\phase2-message-router.json` — existing intent classification + route switch that Phase 3 extends
- npm registry live query 2026-04-10: confirmed `@telegram-apps/sdk-react@2.0.25`, `@telegram-apps/sdk-react@3.3.9` (latest), `react@19.2.5`, `vite@8.0.8`, `tailwindcss@4.2.2`, `lucide-react@1.8.0`, `zustand@5.0.12`, `@tanstack/react-query@5.97.0`, `react-lite-youtube-embed@3.5.1`, `recharts@3.8.1`, `@supabase/supabase-js@2.103.0`

### Secondary (MEDIUM confidence, verified via multiple sources)

- [Telegram Mini Apps docs — Launch Parameters](https://docs.telegram-mini-apps.com/packages/telegram-apps-bridge/2-x/launch-parameters) — `retrieveLaunchParams` behavior for v2
- [Telegram Mini Apps — Haptic Feedback](https://docs.telegram-mini-apps.com/platform/haptic-feedback) — `hapticFeedback` methods
- [shadcn/ui — Tailwind v4](https://ui.shadcn.com/docs/tailwind-v4) — "new projects start with Tailwind v4 and React 19; existing apps with Tailwind v3 and React 18 will still work"
- [Supabase — Scheduling Edge Functions (Supabase Cron)](https://supabase.com/docs/guides/functions/schedule-functions) — pg_cron + pg_net pattern for scheduled Edge Function invocation
- [Supabase — Realtime Authorization](https://supabase.com/docs/guides/realtime/authorization) — RLS-integrated Realtime subscriptions
- [Supabase — User sessions](https://supabase.com/docs/guides/auth/sessions) — JWT refresh semantics
- [pgvector / Supabase hybrid search pattern](https://supabase.com/docs/guides/ai/hybrid-search) — already in use via `hybrid_exercise_search`
- [Epley and Brzycki 1RM formula validation — OpenSIUC](https://opensiuc.lib.siu.edu/cgi/viewcontent.cgi?article=1744&context=gs_rp) — academic validation of Epley's accuracy
- [Wikipedia: One-repetition maximum](https://en.wikipedia.org/wiki/One-repetition_maximum) — formula family overview
- [Stronger By Science — Autoregulation](https://www.strongerbyscience.com/autoregulation/) — RPE-based autoregulation evidence base
- [Autoregulated resistance training systematic review (ScienceDirect 2025)](https://www.sciencedirect.com/science/article/pii/S1728869X25000590) — RPE autoregulation has HIGH effect-size ranking

### Tertiary (LOW confidence, flagged for validation during planning)

- GitHub issue confirming `useLaunchParams` removal in `@telegram-apps/sdk-react` v3 — [issue #667](https://github.com/Telegram-Mini-Apps/telegram-apps/issues/667). The existence of the issue is HIGH confidence; the exact migration path is LOW confidence and doesn't matter because v2 is locked.
- pg_cron sub-minute support on Supabase — LOW confidence as it depends on the specific instance. Verify at migration time.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all versions verified against npm registry on 2026-04-10 and cross-checked against STACK.md pins and CONTEXT locks.
- Architecture: HIGH — mostly wiring of existing components (auth, schema, functions, n8n router). The new components (rest_timers, auto-progression SQL function, finalize_workout_session, set-log sub-workflow) follow patterns already established in earlier phases.
- Pitfalls: HIGH — project already has a mature PITFALLS.md and STATE.md accumulating phase-specific decisions. New pitfalls in this document (React 19/Tailwind v4 drift, rest-timer pg_cron extension availability, PR warmup-set false positives, Realtime subscription leaks) are cross-verified against vendor docs and the existing code.
- Validation architecture: HIGH — follows the established `scripts/test-*.sh` + Deno test + n8n integration pattern from Phases 1 and 2; adds Vitest for the new frontend.

**Research date:** 2026-04-10
**Valid until:** 2026-05-10 (30 days — stable stack, but @telegram-apps/sdk-react and shadcn move fast enough that the pins should be re-verified if planning is deferred beyond this window)
