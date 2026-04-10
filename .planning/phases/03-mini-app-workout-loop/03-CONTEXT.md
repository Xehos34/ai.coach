# Phase 3: Mini App + Workout Loop - Context

**Gathered:** 2026-04-10
**Status:** Ready for planning

<domain>
## Phase Boundary

Ship the Telegram Mini App (React 19 + Vite on Cloudflare Pages) and the complete workout execution loop. Scope:

- **Mini App pages in scope:** Dashboard, Exercise library (browse + detail), Active workout session, Workout history. No nutrition, no recipes, no progress charts beyond workout history, no profile/settings page.
- **Workout loop:** Start today's session, exercise-by-exercise guidance with video + form cues, set logging (Mini App UI + Telegram natural language), RPE tracking, server-side rest timer, estimated 1RM on completion, auto-progression recommendations from RPE trends.
- **Requirements covered:** WKCO-01 through WKCO-07, TGMA-01 through TGMA-05.
- **Out of scope:** TGMA-06 through TGMA-10 (nutrition, meals, recipes, progress charts, profile), NUTR-*, RCPE-*, PROG-*, AINT-*, AUTO-01/02/03 — all Phase 4.

</domain>

<decisions>
## Implementation Decisions

### Active Workout Page (TGMA-04 / WKCO-01)
- **Layout:** One-exercise card at a time with swipe/tap to advance. Shows exercise name, position (e.g. "Exercise 3/7"), inline video thumbnail at top, all sets for the current exercise listed below, next-exercise button at bottom.
- **Navigation:** Auto-advance. Logging a set auto-highlights the next set. Logging the last set of an exercise auto-swipes to the next exercise. User can manually go back at any time.
- **Exercise deviation:** Skip only, from the Mini App. No in-app swap, no reorder. If user needs a substitute, they ask the coach via Telegram (see Swap Flow below).
- **Previous performance context:** Inline ghost text under each set field showing last session's corresponding set: "Last: 80kg × 8 RPE 7". No tap needed.
- **Video demo:** Small thumbnail in the card header. Tap to open fullscreen in-WebView player (`react-lite-youtube-embed`). Out of the way until requested.

### Set Logging — Mini App UI (WKCO-03)
- **Weight input:** Number stepper pre-filled with the **auto-progression recommendation** (not raw last-session weight). Big −/+ buttons stepping 2.5kg. Quick-buttons for +5 and +10. Keypad available for direct entry on tap.
- **Reps input:** Stepper pre-filled with the prescribed target reps for that set. −/+ adjust.
- **RPE input:** Row of buttons 6-7-8-9-10. Long-press a button to select half-steps (6.5, 7.5, 8.5, 9.5). RPE is **required** per set — it powers auto-progression.
- **Log action:** Single "Log set" button at the bottom of the form. Auto-starts the rest timer and auto-advances to the next set.

### Set Logging — Telegram Natural Language (WKCO-02)
- **Happy path confirmation:** Silent success. Bot replies with one checkmark line: `✓ Bench Press: 80kg × 8 @ RPE 8 (set 3/4)`. No inline keyboard, no extra tap.
- **Undo:** If the user wants to correct a log, they reply "edit" or resend a corrected line. No undo button in the happy-path confirmation.
- **Parse strategy:** Regex first (covers common formats like `80kg x 8 rpe 8`, `80 8 8`, `80kg 8 reps 8 rpe`). On regex failure, fall back to EASY-tier OpenRouter model with structured-output prompt to extract weight/reps/rpe. Then confirm parsed result silently on success.
- **Exercise attachment when ambiguous:** If a workout session is currently active, the logged set attaches to the **current exercise** (the one the Mini App or session state has marked as in-progress). No need for the user to name the exercise.
- **Ad-hoc sets (no active session):** Allowed. The bot creates an ad-hoc session for today and attaches sets to it. Ad-hoc sessions do not count against the prescribed program's completion but are fully logged for history and e1RM.

### Rest Timer (WKCO-06)
- **Start:** Auto-starts on set log, using the prescribed rest period from the program for that exercise.
- **Notification:** Hybrid — if the Mini App is in the foreground, short haptic buzz + sound when rest ends. If the app is backgrounded or closed, a Telegram message is delivered (native Telegram push): "Rest over — next set ready".
- **Controls:** Two buttons during rest — **Skip** (jump straight to next-set ready) and **+30s** (extend by 30 seconds). No minus, no custom time picker.
- **Persistence:** **Server-side timer.** State (session_id, exercise_id, set_number, `expires_at`) stored in Supabase. An n8n scheduled workflow (or equivalent scheduling mechanism) sends the Telegram notification when `expires_at` passes. Reopening the Mini App reads the record and shows remaining time. Robust across app close/reopen.

### Auto-Progression (WKCO-05)
- **Where it shows:** Inline on the weight input field in the active workout page. The weight field is pre-filled with the recommended weight, with small helper text: `+2.5kg · RPE trending down`.
- **Reasoning depth:** One-line helper by default. "Why?" link expands a short block showing the last 3 sessions' RPE and the rule that was applied.
- **Override UX:** Silent acceptance. If the user dials the weight up or down, it logs as-is. No confirmation dialog, no judgment message from the bot. The override itself becomes input to the next recommendation.
- **Algorithm:** Rule-based, transparent, deterministic. Uses the last 3 sessions of RPE data for the specific exercise:
  - Avg RPE ≤ 7 → recommend **+2.5kg**
  - Avg RPE 7 to 8.5 → recommend **same weight**
  - Avg RPE > 8.5 → recommend **−2.5kg**
  - Fewer than 3 sessions of history → use the program's prescribed weight (no recommendation yet)
- **When it runs:** Computed lazily when the Active Workout page loads the current exercise's sets (so the stepper can pre-fill). Does **not** require a nightly batch job.

### Dashboard (TGMA-02)
- **Canonical layout (active program, training day):**
  ```
  ┌────────────────────┐
  │ Hi Pablo           │
  │                    │
  │ ┌─ Today ────────┐ │
  │ │ Day 3: Push    │ │
  │ │ 5 exercises    │ │
  │ │ ~55 min        │ │
  │ │ [ START ▶ ]    │ │
  │ └────────────────┘ │
  │                    │
  │ Last: Day 2 Pull   │
  │ Week 2/4 · streak 5│
  │                    │
  │ [Exercises] [Hist] │
  └────────────────────┘
  ```
- **Anchor:** Today's workout card above the fold with the biggest, most prominent "Start workout" button. Everything else is secondary.
- **Secondary content:** Short metadata line below the card — last session name, current program week (e.g. "Week 2/4"), current training-day streak count.
- **Quick actions:** Two pill buttons only — `[Exercises]` (opens library) and `[History]` (opens workout history). Matches Phase 3 scope exactly. Anything else is accessed through the Telegram bot menu, not through the dashboard.
- **Rest day state:** `🛌 Rest day` banner. Below: "Next: tomorrow — Day 4 Legs". Secondary option "Log ad-hoc workout" for users who want to train anyway.
- **Pre-program state (onboarding done, no program yet):** Generation status card. Shows "Building your program…" with estimated time during generation, and "Your program is ready — review" once the Phase 2 program generator has completed but the user hasn't acknowledged.

### Exercise Library (TGMA-03)
- **Role:** **Reference only.** Browse, search, and view detail of any exercise in the database. The library **does not** write to active sessions. It is never a swap source.
  > **Philosophy:** The AI coach chooses the exercises, not the user. The library is for looking things up — form review, learning, personal history — not for picking what to train.
- **Filters:** Muscle group, equipment, difficulty, movement pattern. AND-combined.
- **Search:** Uses the existing `hybrid_exercise_search` function from Phase 1 (RRF-fused vector + full-text). Filters are applied on top of search results as AND predicates.
- **Detail page:** Fullscreen video (tap-to-play), form cues from the exercise record, AND the user's personal history for this exercise — last 3 sessions (sets, RPE, volume) and e1RM trend line if there's enough history. No "add to session" button.

### Swap Flow (exercise substitution mid-workout)
- **Mechanism:** User messages the bot in Telegram — e.g. "can't do bench, rack taken, what else?". The bot routes this to a MEDIUM-tier AI coach prompt that suggests an appropriate substitute (same movement pattern, similar equipment profile, matching the user's program intent), then updates the active session in the database to swap the exercise. The Mini App reflects the update on next render.
- **Why:** Matches the project principle that the coach chooses the exercises. Users request help; the coach decides.
- **Out of scope for Phase 3:** No swap UI in the Mini App. No free-form swap-without-coach path. No "add ad-hoc exercise" from the library.

### Workout History (TGMA-05)
- **Landing view:** Reverse-chronological list of completed sessions. One row per session.
- **Row summary:** `Mar 28 · Day 3 Push · 52 min · 8.2t · 🏆 new bench PR`. Fields: date, day name, duration, total volume, PR badge if any PR was set in that session.
- **Drill-down:** Tapping a row opens full session detail — every exercise in order, every set with weight/reps/RPE, total volume per exercise, session duration, any session notes. This is the complete record of that workout.
- **PR tracking:** Auto-detected on **estimated 1RM per exercise** (Epley formula from WKCO-07). After a session finishes, for each exercise, if today's max e1RM exceeds the previous best, the session is flagged with a PR badge and the specific exercise line is highlighted in the drill-down. Silent if no PRs.

### Session State & Resumption
- **Same-day resume:** Reopening the Mini App on the same calendar day auto-resumes the in-progress session. Exercise position and all logged sets are intact. No prompt.
- **Cross-day resume:** If reopened on a later calendar day with an unfinished session, the bot asks: "You have an unfinished session from yesterday — resume or discard?". Cross-day sessions are allowed when the user chooses resume; each set's logged timestamp reflects the actual log time.
- **Complete marker:** **Explicit finish button.** User taps "Finish workout" from the active session. Only on explicit finish do the following fire: e1RM computation, auto-progression data update for the next session, PR detection, session summary shown. No auto-complete from "all sets logged", no idle timeout.
- **Early finish with skipped exercises:** Allowed and counts as a completed session. Skipped exercises are stored as `skipped` on their workout_exercise rows. Session summary shows "3/5 exercises completed". PR detection, e1RM, and auto-progression ignore the skipped exercises entirely (they do not contribute data and do not penalize the lifter).

### e1RM Calculation (WKCO-07)
- **Formula:** Epley: `weight × (1 + reps / 30)`. Standard, widely used in training science.
- **When:** Computed per logged set during session finish. Per-exercise max e1RM for that session is stored as a strength benchmark record, linked to the session.
- **Use:** Drives PR detection, history drill-down display, and the eventual strength benchmark chart (Phase 4 scope, but the data model must support it from Phase 3).

### Claude's Discretion
- Exact Mini App file/folder structure and component decomposition
- State management library (Zustand, TanStack Query, context, or raw hooks — planner decides based on complexity)
- Exact haptics/sound API (Telegram Mini App SDK vs Web APIs)
- Scheduling mechanism for server-side rest timer notifications (n8n Schedule Trigger node vs Supabase pg_cron vs Edge Function scheduled invocation — planner picks what's simplest to deploy)
- CSS strategy for matching Telegram theme (Telegram SDK themeParams + Tailwind/CSS vars)
- Exact regex patterns for NL set parsing
- Session "current exercise" tracking strategy (column on workout_sessions vs derived from latest logged set)
- How Mini App receives realtime updates when coach swap changes a session (Supabase Realtime subscription vs poll-on-focus)
- Streak calculation rules (e.g. what breaks a streak — missed training day vs rest day)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Plan — Mini App & Bot
- `FitCoach-AI-v3-Project-Plan.md` §7 — Telegram bot commands, Mini App pages list, Mini App ↔ bot communication, Mini App auth flow, Mini App WebView considerations (`WebApp.disableVerticalSwipes`, themeParams, YouTube embedding, Recharts).

### Project Plan — Workout Loop
- `FitCoach-AI-v3-Project-Plan.md` §11 — Program generation output format (already implemented), set logging format, RPE handling conventions.

### Project Plan — AI Model Strategy (for NL set parsing fallback + swap coach)
- `FitCoach-AI-v3-Project-Plan.md` §5 — Three-tier OpenRouter routing. NL set parse fallback uses EASY tier. Coach-mediated swap uses MEDIUM tier.

### Project Plan — Database Schema
- `FitCoach-AI-v3-Project-Plan.md` §4 — `workout_programs`, `workout_sessions`, `workout_exercises`, and `strength_benchmarks` table definitions.
- `supabase/migrations/001_initial_schema.sql` — Deployed schema with exact column types and constraints.
- `supabase/migrations/003_functions.sql` — Includes `hybrid_exercise_search` (needed by exercise library) and `calculate_e1rm` if present.

### Project Plan — Auth & Hosting
- `FitCoach-AI-v3-Project-Plan.md` §7 — Telegram Mini App auth flow (initData → Edge Function → Supabase JWT), `@telegram-apps/sdk-react` usage.
- `supabase/functions/validate-telegram/index.ts` — Existing Edge Function that mints the JWT the Mini App will use.

### Stack & Pitfalls
- `.planning/research/STACK.md` — React 19 + Vite, `@telegram-apps/sdk-react`, `react-lite-youtube-embed`, Recharts, Cloudflare Pages. Locked versions.
- `.planning/research/PITFALLS.md` — Mini App WebView pitfalls, RLS silent failures, service_role exposure.
- `.planning/research/ARCHITECTURE.md` — Component boundaries, data flow, build order.

### Prior Phase Context
- `.planning/phases/01-foundation/01-CONTEXT.md` — Exercise DB, hybrid search, HNSW, auth flow decisions.
- `.planning/phases/02-bot-program-generation/02-CONTEXT.md` — Bot tone, emoji policy, n8n vs Edge Functions split, program generator output.

### Existing n8n Workflows (reference patterns)
- `n8n/workflows/phase2-message-router.json` — Message routing pattern to follow for NL set logging intent + coach-swap intent.
- `n8n/workflows/phase2-program-generator.json` — Async workflow pattern to reference for server-side rest timer notifications.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **`supabase/functions/validate-telegram/index.ts`** — Existing Telegram initData → Supabase JWT Edge Function. The Mini App consumes this on first load; no changes needed.
- **`supabase/functions/_shared/supabase-client.ts`** — Two-client pattern (service_role + anon). Mini App uses anon + user JWT; Edge Functions or n8n use service_role.
- **`supabase/migrations/001_initial_schema.sql`** — All relevant tables already deployed: `users`, `user_profiles`, `workout_programs`, `workout_sessions`, `workout_exercises`, `conversation_history`, `exercises`, and RLS policies.
- **`supabase/migrations/003_functions.sql`** — `hybrid_exercise_search` function (Phase 1) for the Exercise Library. e1RM calc function may or may not exist; verify during research.
- **`n8n/workflows/phase2-*`** — Phase 2 workflows are the pattern to follow for any n8n work in Phase 3 (message router fork for set-log and swap intents, scheduled workflow pattern for rest timer).

### Established Patterns
- **Auth:** Telegram initData → `validate-telegram` Edge Function → Supabase JWT → supabase-js client with RLS. No custom Mini App auth logic.
- **Two-client Supabase:** anon key client-side only; service_role server-side only. CI bundle scan enforces.
- **n8n vs Edge Functions split:** n8n for async, scheduled, and message-routing work. Edge Functions for latency-sensitive request/response. Phase 3's rest timer uses n8n scheduling; Mini App CRUD uses supabase-js directly.
- **Bot tone:** Knowledgeable coach, direct, functional emoji only, English only. Applies to NL set-log confirmations and swap responses.
- **Inline keyboards for structured choices, free text for open-ended.** Applies to swap coaching flow.

### Integration Points
- **Mini App bootstrap:** Telegram WebView opens `https://<cloudflare-pages-url>`, Mini App calls `retrieveLaunchParams()`, posts `initDataRaw` to `validate-telegram`, receives JWT, initializes `supabase-js` with it.
- **n8n → Mini App session state:** Coach-mediated swaps in n8n update `workout_exercises` directly. Mini App sees the change on next fetch or via Supabase Realtime subscription (planner's call).
- **Bot NL set log → active session:** `phase2-message-router` routes messages to a new "set log" sub-workflow that parses, identifies the active session, inserts into `workout_exercises`/sets table, and replies silently.
- **Rest timer notification → Telegram:** Server-side timer record → scheduler fires → n8n sends Telegram message via existing bot webhook infrastructure.
- **Video demos:** Exercise rows have `video_url` pointing to YouTube. `react-lite-youtube-embed` component used in both Exercise Library detail and Active Workout card thumbnail.
- **Deep links from bot to Mini App:** `https://t.me/FitCoachBot/app?startapp=workout_<session_id>` opens the Mini App directly to the active workout.

</code_context>

<specifics>
## Specific Ideas

- **"The coach chooses the exercises, not the client."** This is the load-bearing principle for Phase 3. It constrains the Exercise Library to reference-only and routes all substitution through the bot/coach, not a swap button in the UI. Downstream agents must preserve this — any temptation to add a "quick swap" button in the Active Workout page should be rejected.
- The Active Workout card with inline "last: 80×8 RPE 7" ghost text is the motivation engine — users beat last time. Don't hide it behind a tap.
- Silent success on Telegram NL set logging is important for flow — lifters don't want to tap a confirm button between sets. One checkmark line, move on.
- Auto-progression as a **pre-fill**, not a notification, is the key UX trick — the recommendation shows up exactly where the user is about to act on it (the weight input), not in a separate card or message.
- The rest timer has to survive the user closing the Mini App. Server-side state + Telegram fallback notification is non-negotiable — a timer that dies when you context-switch to check a message is useless in a real gym.
- PR badges in history are the celebration surface. They should feel earned — e1RM-based, auto-detected, no false positives from warmup sets.

</specifics>

<deferred>
## Deferred Ideas

None explicitly raised during discussion. Adjacent capabilities that were explicitly **scoped out** of Phase 3 and belong to Phase 4:

- Nutrition dashboard, meal logging, recipes (NUTR-*, RCPE-*, TGMA-06/07/08)
- Weight logging, body measurements, progress photos, progress charts (PROG-*, TGMA-09)
- Weekly AI check-in, deload detection (AINT-01/03)
- Full RAG coaching answers beyond swap help (AINT-02)
- Scheduled workout reminders, nutrition summaries, weekly check-in prompt (AUTO-01/02/03)
- Profile/settings page in Mini App (TGMA-10)

</deferred>

---

*Phase: 03-mini-app-workout-loop*
*Context gathered: 2026-04-10*
