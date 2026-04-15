# Phase 5: Generator Hygiene + Week Calendar + Dashboard v2 — Context

**Gathered:** 2026-04-15
**Status:** Ready for research
**Source:** In-conversation scope with Pablo + mockup review (2 Claude-generated mockups)

<domain>
## Phase Boundary

The dashboard becomes a real command centre: one glance tells the user what's happening this week, how hard they've been training, what they've PR'd, and how recovered each muscle group is. At the same time, the upstream program generator stops producing broken programs (undated sessions, duplicate active programs) that the dashboard would have to paper over.

**In scope:**
- Program generator hygiene (scheduled_date population, auto-archive of previous active program, unique-active guard)
- Week calendar strip on dashboard with reschedule-a-day UX
- Dashboard widgets derivable from existing data: this-week stat tiles, 7-day volume bars, 4-week consistency heatmap, Personal Records list, Recent Workouts cards
- Muscle Map recovery viz backed by a server-side function (real 48h decay, not fake)
- Visual theme pass across all existing Mini App pages using the mockup's palette (dark navy + accent green + purple accent)

**Out of scope (belongs to later phases):**
- In-session AI Coach chat → Phase 6
- XP / streak / leaderboard gamification → Phase 7
- Meal logging, weekly AI check-ins → Phase 8
- Active Workout page rebuild (Log/Timer/Coach tab toggle) → Phase 6
- Drag-to-reschedule calendar interaction (v1 uses a "move to…" menu)

</domain>

<decisions>
## Implementation Decisions

### Generator hygiene (GEN-HYG-*)
- **Every generated session MUST have a `scheduled_date`.** The current edge function (`supabase/functions/generate-program/`) inserts sessions with `scheduled_date=null`, which makes `useToday` fall back to "rest day / next: unknown". Fix at the source, not the UI.
- **Weekday layout is user-controlled.** Default for 4-day frequency = Mon/Tue/Thu/Fri. Store on `user_profiles.available_days` as a `jsonb` array of weekday numbers (0=Sun .. 6=Sat) if it's not already there; default written at onboarding, editable later.
- **Auto-archive previous active program on new generation.** When the generator inserts a new `workout_programs` row with `status='active'`, any prior active program for the same `user_id` must transition to `archived` in the same transaction.
- **DB-level guard against duplicates:** add a unique partial index `CREATE UNIQUE INDEX ... ON workout_programs(user_id) WHERE status='active'`. Violation = generator bug, fail loud.

### Week Calendar (CAL-*)
- Mon–Sun horizontal strip at the top of the dashboard (below the START button).
- Each day cell shows: weekday label, date, state pill (scheduled / rest / in-progress / completed) and session short name if any.
- Today is visually distinct.
- Tapping a day navigates to the session detail (reusing existing `/sessions/:id` route) or opens an empty rest-day sheet.
- **Reschedule UX v1:** long-press or "⋯" menu on a scheduled day → "Move to…" sheet listing the 6 other weekdays within the current week. Picks just update `workout_sessions.scheduled_date`.
- **Do NOT** allow rescheduling a completed session.
- **Do NOT** build drag-to-reschedule in v1 — Telegram Mini App gesture conflicts.

### Dashboard widgets (DASH-*)
- **Stat tiles row** (3 tiles): this-week workouts completed, this-week total volume (kg), this-week new PRs. Values from SQL aggregates over `workout_sessions` + `workout_sets` joined on user + date range.
- **Weekly volume bars** (7 bars, Mon–Sun): sum of `weight_kg * reps` per completed session. Empty day = dim bar. Today's bar highlighted.
- **Consistency heatmap**: 4-week grid (28 cells), 1 cell per day, filled if any completed session that day. Streak count derived from the tail of this grid.
- **Personal Records list**: top 4 lifts by estimated 1RM, sorted by recency. "New!" badge for PRs hit in the current week.
- **Recent Workouts cards**: last 3 completed sessions, each showing name, duration, volume, muscle tags, PR badge if any set was a PR.
- **No leaderboard widget in this phase** — deferred to Phase 7.
- **No XP / streak header chrome** in this phase — streak count is already shown elsewhere; gamified XP is Phase 7.

### Muscle work distribution (DASH-06) — simplified per v2 mockup
- **Replaces the v1 "body silhouette + decay dots" idea.** The v2 mockup shows a ranked list of muscle groups with horizontal progress bars proportional to how hard each was worked in the last 7 days, and a session-count number on the right.
- Server-side function `get_muscle_work_7d(p_user_id uuid) returns jsonb` — returns `[{ muscle, volume_kg, sessions, rank }]` for the last 7 days, sorted volume desc, top 6.
- Computation: sum `weight_kg * reps` from `workout_sets` joined via `workout_exercises → exercises.muscle_group_primary`, grouped by muscle, rolling 7-day window ending today.
- `pct` for the bar = `volume_kg / max(volume_kg across muscles)` so the top-worked muscle fills 100%.
- **The 48h soreness-decay model is deferred** — not needed for this simpler viz. Keep the idea in RESEARCH.md for potential Phase 7/8 use.

### Visual theme — gym-notebook aesthetic (v2 mockups, locked 2026-04-15)
- **Palette**: warm neutral dark, single restrained accent. `bg=#141517, raised=#1C1D21, elevated=#232428, stroke=#2E2F34, strokeLight=#3A3B41, teal=#5EEAD4, tealMuted=rgba(94,234,212,0.08), tealSoft=rgba(94,234,212,0.18), orange=#FB923C, orangeMuted=rgba(251,146,60,0.1), red=#F87171, redMuted=rgba(248,113,113,0.1), t1=#EDEDEF, t2=#A1A1A8, t3=#65656D, t4=#45454C`.
- **Typography**: **DM Sans** for all UI (wght 400/500/600/700). **Bitter** (serif, 600/700/800) for display numbers only — weights, volumes, timers, streak counts. Load via Google Fonts in `index.html`.
- **No emoji icons, no neon glows, no purple gradients, no floating + button**. SVG outline icons (1.8px stroke, round caps). The v1 neon mockups are superseded.
- **Widget inventory** (from v2 Dashboard mockup):
  - Header: "Training" title + "Week N · split" subtitle, streak number top-right, settings icon
  - Start Workout: flat teal button, no animation
  - Stats strip: three bare numbers (sessions / volume kg / PRs) — no card chrome, no icons
  - Volume: 7-bar chart, Today highlighted in teal, others muted dim
  - Muscle work: horizontal progress bars per muscle with session count on the right (replaces the body-silhouette-with-dots idea from v1)
  - Consistency: 4×7 dot grid, current week = teal, prior weeks = tealSoft at reduced opacity, rest days = elevated surface
  - Recent PRs: table rows with NEW chip for this-week PRs (orange chip)
  - History: list of cards showing name + PR chip + date + duration + exercise count + volume + top set
- **Bottom nav** (restrained): Log / Programs / Analytics / Coach — stroked SVG icons, no center-plus.
- Apply the palette via CSS custom properties in `index.css` + `tailwind.config.ts` `extend.colors`. Existing components migrate by replacing hardcoded colors with tokens.
- **Mockups are reference, not pixel-perfect spec** — Pablo explicitly flagged v1 as "too AI-generated" and approved v2 as "more like it". Planner treats v2 as the authoritative palette/widget/typography spec; layout can be adapted where it conflicts with Telegram Mini App constraints.

### Streak model (rewrite)
- **Current `useStreak` counts consecutive training days — deprecate.**
- **New model: weekly-completion streak.** A week counts toward the streak if the user hit ≥ `user_profiles.training_frequency` completed sessions in that ISO week (Mon–Sun). Streak = consecutive weeks meeting the threshold, ending at the current week (current week's partial progress counts as "in progress", doesn't break the streak).
- Rationale: user can reshuffle weekdays freely without losing streak — matches the "Move to…" reschedule UX in plan 05-04.
- Implementation: new SQL function `get_weekly_streak(p_user_id)` in plan 05-02; `useStreak.ts` rewritten in plan 05-05.

### Volume attribution for Muscle Work bars (resolved)
- **Primary muscle: weight = 1.0; secondary muscles: weight = 0.5.** This matches Schoenfeld-era hypertrophy convention and is the default in MacroFactor/Hevy.
- RPE/proximity-to-failure weighting is deferred to a future "intelligence layer" phase — not worth the v1 complexity.
- Main-muscle weighting stays at 1.0 (not scaled by weight-vs-PB or RPE) — `volume_kg = weight × reps` already captures load and effort at reasonable fidelity for a dashboard.

### Status enum CHECK constraint (locked)
- Migration 012 adds a CHECK constraint on `workout_programs.status`: `status IN ('generating','ready','active','archived','paused','completed')`. Plan 05-01 must audit all status literals used in code (edge function, n8n, mini-app) before enabling the CHECK to avoid prod breakage.

### Bottom nav (deferred)
- v2 mockup shows a Log/Programs/Analytics/Coach tab set. Phase 5 does NOT restructure tabs — Programs and Analytics pages don't exist yet. Phase 5 only restyles existing tabs (Dashboard, Exercises, History) with v2 palette + outline SVG icons, no center-plus button.
- Full tab restructure deferred to the phase that introduces the Programs page (likely a split-off from Phase 4 concerns later) and the Analytics page (Phase 7 candidate).

### Session detail route (confirmed)
- Recent Workouts cards and Week Calendar day taps navigate to `/session/:sessionId` (matches `mini-app/src/App.tsx:24`). Plan 05-05's widget must use this path.

### Claude's Discretion
- Exact Tailwind token names and shadcn primitive usage (stay consistent with Phase 3 components).
- Whether to cache `get_muscle_recovery` results per-request (probably yes, per `useQuery` key).
- Whether the week calendar uses `date-fns` `startOfWeek` with `weekStartsOn: 1` (Mon) — yes, matches training-schedule convention.
- Internal structure of new edge function endpoints for backfill (one-shot migration script vs. SQL migration vs. edge fn).
- Whether to replace `Dashboard.tsx` piecemeal or rewrite — planner's call, but should reuse the existing `useToday` query shape where possible.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase docs
- `.planning/ROADMAP.md` — Phase 5 success criteria
- `.planning/REQUIREMENTS.md` — will be extended with DASH-*, CAL-*, GEN-HYG-* during planning
- `.planning/phases/03-mini-app-workout-loop/03-CONTEXT.md` — Mini App stack and conventions (React 18 + Vite 5 + Tailwind 3 + sdk-react 2.0.25)
- `.planning/phases/03-mini-app-workout-loop/03-07-SUMMARY.md` (if exists) — set-log regex + coach-swap handler pattern to mirror for any new edge fns
- `.planning/phases/04-quality-pipeline/04-CONTEXT.md` — deterministic generator architecture (post-04-06 pivot); we're modifying this generator in 5.1
- `.planning/phases/04-quality-pipeline/04-VERIFICATION.md` — current generator behaviour baseline

### Code to read
- `mini-app/src/pages/Dashboard.tsx` — page being extended
- `mini-app/src/features/dashboard/useToday.ts` — existing data query pattern; new widget hooks should mirror this shape
- `mini-app/src/lib/supabase.ts` — client setup
- `supabase/functions/generate-program/orchestrator.ts` — step-6 persistence is where scheduled_date + archive-previous must be wired
- `supabase/functions/generate-program/steps/` — step 6 specifically (persistence)
- `supabase/migrations/001_initial_schema.sql` — workout_sessions, workout_programs, exercises schema
- `supabase/migrations/003_functions.sql` — existing DB functions (hybrid_search, etc.) as pattern for `get_muscle_recovery`

### External references
- Mockups from user: 2 React components pasted in conversation (2026-04-15) — palette + widget inventory reference only
- `CLAUDE.md` (project root) — architecture split: Supabase is source of truth, Edge Functions handle latency-sensitive work, n8n for async

</canonical_refs>

<specifics>
## Specific Ideas

- Stat-tile computation can reuse a single SQL function `get_dashboard_summary(user_id, week_start)` returning a jsonb payload — keeps the round-trip to one request.
- Week calendar component should be its own file `components/WeekCalendar.tsx` so Phase 7 can drop a streak/XP badge into each day cell later without a rewrite.
- Volume bars and consistency heatmap both need a contiguous-date array including zeros — share a helper `fillDateRange(startDate, endDate, sessionRows)`.
- The muscle-recovery p90 normalization needs 30 days of history; new users with <7 days of data should fall through to unnormalized values so the display still works.
- Write a single **one-shot backfill** for existing programs with null `scheduled_date` — Pablo's is already fixed manually (2026-04-15), but any future regression should be catchable by a `scripts/backfill-scheduled-dates.ts` that's idempotent.

</specifics>

<deferred>
## Deferred Ideas

- Leaderboard widget + XP/streak chrome → Phase 7
- In-session Coach chat tab + set-row redesign → Phase 6
- Drag-to-reschedule calendar → post-Phase-7 polish (if anyone asks)
- Global (non-friends) leaderboard → out of scope permanently
- Nutrition macro tiles on dashboard → Phase 8
- Weight chart / progress photos → Phase 8

</deferred>

---

*Phase: 05-generator-hygiene-week-calendar-dashboard-v2*
*Context gathered: 2026-04-15 from in-conversation scope + 2 mockup references*
