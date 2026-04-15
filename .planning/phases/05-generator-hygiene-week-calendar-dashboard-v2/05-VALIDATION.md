---
phase: 5
slug: generator-hygiene-week-calendar-dashboard-v2
status: draft
nyquist_compliant: true
created: 2026-04-16
---

# Phase 5 — Validation Strategy

> Per-phase validation contract. Aggregates the `<automated>` verify commands already embedded in `05-01-PLAN.md` through `05-05-PLAN.md`, plus a handful of SQL/grep one-liners and manual UI checks.

---

## Phase Goal (restated)

The dashboard becomes a real command centre: one glance tells the user what's happening this week, how hard they've been training, what they've PR'd, and how hard each muscle group has been worked. At the same time, the upstream program generator stops producing broken programs — every session has a `scheduled_date`, only one `active` program exists per user, and a DB-level guard prevents regressions.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Deno test (edge function `generate-program`) + Vitest (`mini-app`) + `psql` smoke scripts |
| **Quick run (backend)** | `cd supabase/functions/generate-program && deno test --allow-env` |
| **Quick run (mini-app)** | `cd mini-app && npm test -- --run` |
| **DB smoke (generator hygiene)** | `DATABASE_URL=$DATABASE_URL bash scripts/test-generator-hygiene.sh` |
| **DB smoke (dashboard RPCs)** | `DATABASE_URL=$DATABASE_URL bash scripts/test-dashboard-rpcs.sh` |
| **Estimated runtime** | deno suite ~5s; vitest suite <20s; DB smoke scripts <10s each |

---

## Success Criteria Validation

### Criterion 1 — Generator hygiene (scheduled_date + auto-archive + unique-active)

> Running the program generator produces sessions with `scheduled_date` populated on every row, and any previous active program is auto-archived — no more duplicate-active state.

| Check | How |
|-------|-----|
| Helpers unit tests green | `cd supabase/functions/generate-program && deno test --allow-env index.test.ts` (05-01 Task 2) |
| Full edge-function suite green | `cd supabase/functions/generate-program && deno test --allow-env` — must include archive-first + scheduled_date test (05-01 Task 3) |
| Status literal audit clean | `rg -n "status\s*[:=]\s*['\"]" supabase/functions n8n mini-app/src` returns only `generating | ready | active | archived | paused | completed` (05-01 Task 1) |
| Migration 012 applies | `bash scripts/test-generator-hygiene.sh` → 6/6 checks pass (05-01 Task 4) |
| Live DB contract | `DATABASE_URL=$DATABASE_URL bash scripts/test-generator-hygiene.sh` → 6/6 against real Supabase (05-01 Task 5) |
| Unique partial index exists | `psql "$DATABASE_URL" -c "\d workout_programs"` shows `... WHERE status = 'active'` unique index |
| No null scheduled_date in new programs | `psql "$DATABASE_URL" -c "SELECT COUNT(*) FROM workout_sessions WHERE scheduled_date IS NULL AND program_id IN (SELECT id FROM workout_programs WHERE created_at > now() - interval '1 day')"` → `0` |
| CHECK constraint rejects junk | `psql "$DATABASE_URL" -c "UPDATE workout_programs SET status='gibberish' WHERE id=(SELECT id FROM workout_programs LIMIT 1)"` → raises `check_violation` |

### Criterion 2 — Week calendar + reschedule UX

> Dashboard shows a Mon–Sun week calendar strip indicating each day's state and a session can be rescheduled via a "move to…" menu.

| Check | How |
|-------|-----|
| `fillDateRange` helper tests | `cd mini-app && npm test -- --run fillDateRange` (05-04 Task 1) |
| `useWeek` + reschedule mutation tests | `cd mini-app && npm test -- --run useWeek` (05-04 Task 2) |
| `WeekCalendar` component tests | `cd mini-app && npm test -- --run WeekCalendar` (05-04 Task 3) |
| Dashboard renders WeekCalendar | `cd mini-app && npm test -- --run Dashboard && npm run build` (05-04 Task 4) |
| `reschedule_session` RPC present | `psql "$DATABASE_URL" -c "SELECT proname, prosecdef FROM pg_proc WHERE proname='reschedule_session'"` → 1 row, `prosecdef=t` (05-02 Task 3) |
| Completed session cannot be rescheduled | calling `reschedule_session` on a `completed` session raises the documented error (05-02 Task 3 `<done>`) |
| Navigation target is `/session/:sessionId` | `rg -n "/session/" mini-app/src/components/WeekCalendar.tsx` matches the route used in `App.tsx:24` |

### Criterion 3 — Dashboard widgets from real data

> Dashboard widgets render from real data: stat strip, 7-day volume bars, 4-week consistency grid, PRs, Recent Workouts, Muscle Work bars.

| Check | How |
|-------|-----|
| `get_dashboard_summary` + `get_muscle_work_7d` present | `psql "$DATABASE_URL" -c "\df+ get_dashboard_summary" && psql "$DATABASE_URL" -c "\df+ get_muscle_work_7d"` — both SECURITY DEFINER (05-02 Task 1) |
| `get_weekly_streak` present + shape locked | `psql "$DATABASE_URL" -c "\df+ get_weekly_streak" && psql "$DATABASE_URL" -c "SELECT get_weekly_streak((SELECT user_id FROM user_profiles LIMIT 1))"` returns `{ weeks, current_week_progress, required }` (05-02 Task 2) |
| All dashboard RPCs live | `DATABASE_URL=$DATABASE_URL bash scripts/test-dashboard-rpcs.sh` → 6/6 checks pass (05-02 Task 4) |
| `useDashboardSummary` hook tests | `cd mini-app && npm test -- --run useDashboardSummary` (05-05 Task 1) |
| `useStreak` rewritten against `get_weekly_streak` | `cd mini-app && npm test -- --run useStreak` + `rg -n "consecutive" mini-app/src/features` returns no day-consecutive streak code (05-05 Task 2) |
| PR + recent-workout hooks tests | `cd mini-app && npm test -- --run usePersonalRecords` (05-05 Task 3) |
| Widget component tests | `cd mini-app && npm test -- --run StatStrip && npm test -- --run VolumeBars && npm test -- --run ConsistencyHeatmap` (05-05 Task 4) |
| Muscle + PR + Recent widget tests | `cd mini-app && npm test -- --run MuscleWorkBars && npm test -- --run PersonalRecordsList && npm test -- --run RecentWorkoutsList` (05-05 Task 5) |
| Dashboard integration green | `cd mini-app && npm test -- --run Dashboard && npm run build` (05-05 Task 6) |
| Muscle attribution weights correct | `rg -n "SECONDARY_WEIGHT\s*=\s*0\.5" supabase/migrations/013_*.sql` matches exactly once (from 05-02 Task 1 `<done>`) |

### Criterion 4 — Visual theme applied across Mini App

> Gym-notebook v2 palette + DM Sans/Bitter typography is applied consistently across Dashboard, Active Workout, Exercise Library, Workout History, and BottomTabs.

| Check | How |
|-------|-----|
| Tailwind config includes v2 tokens | `rg -n "bg.*#141517\|teal.*#5EEAD4" mini-app/tailwind.config.*` matches (from 05-03 Task 1/2) |
| DM Sans + Bitter loaded in `index.html` | `rg -n "DM\+Sans\|Bitter" mini-app/index.html` matches both (05-03 Task 1) |
| Build is clean under new tokens | `cd mini-app && npm run build 2>&1 \| grep -iE "error\|warning"` returns no rows (05-03 Task 1) |
| Zero raw hex literals on migrated pages | `rg -n "#[0-9A-Fa-f]{6}" mini-app/src/pages mini-app/src/components/BottomTabs.tsx` returns 0 matches (tokens only) |
| No neon purple / emoji chrome survives | `rg -n "purple-\|emoji\|neon\|gradient-to-" mini-app/src` returns 0 matches on touched files |
| tsc + vite build pass | `cd mini-app && npm run build` (05-03 Task 2) |
| Manual visual QA | checkpoint task in 05-03 (human-verify, gate=blocking) — Pablo opens Mini App and confirms DM Sans + palette live |

---

## Regression Checks

Existing behavior that must remain green after Phase 5 merges:

| Area | Verify command |
|------|----------------|
| Active Workout set logging (Phase 3) | `cd mini-app && npm test -- --run ActiveWorkout` |
| Workout History list loads | `cd mini-app && npm test -- --run WorkoutHistory` |
| Exercise Library hybrid search (Phase 1 EXDB-03) | `bash scripts/test-hybrid-search.sh` still passes |
| Generator 5-profile smoke (Phase 4 QUAL-05) | `cd supabase/functions && deno run --allow-all --allow-env ../../scripts/eval-all-profiles.ts` → 5/5 ship |
| Full generator Deno suite | `cd supabase/functions/generate-program && deno test --allow-env` — existing 135 + new Phase 5 tests all green (05-01 Task 3 `<done>`) |
| Pablo live generate smoke (Phase 4 QUAL-06) | `bash scripts/smoke-pablo-generate.sh` still green post-migration 012/013 |
| Existing Dashboard test file not deleted | `cd mini-app && npm test -- --run Dashboard` — count of passing tests ≥ pre-phase baseline |

---

## Manual Verification Checklist

Pablo opens the Mini App and confirms each of the following in sequence:

- [ ] Dashboard header shows "Training" title, "Week N · split" subtitle, streak number top-right (weekly-completion model, not day-consecutive)
- [ ] Start Workout button is flat teal (no neon glow, no floating + button)
- [ ] Week calendar strip (Mon–Sun) appears below the header; today's cell is visually distinct (teal accent)
- [ ] Each day cell shows state pill: `scheduled` / `rest` / `in-progress` / `completed` and session short name if any
- [ ] Tapping a scheduled day navigates to `/session/:sessionId`
- [ ] "⋯" menu on a scheduled (non-completed) day opens "Move to…" sheet with the other 6 weekdays; picking a day updates the calendar in-place
- [ ] Stat strip shows three bare numbers: sessions / volume kg / PRs for the current week
- [ ] 7-bar volume chart highlights today in teal; empty days are dim bars
- [ ] Muscle Work ranked bars show up to 6 muscles, top-worked muscle fills 100%, session count on the right
- [ ] 4×7 consistency dot grid shows current week in teal, prior weeks muted
- [ ] Personal Records list shows top 4 lifts; any PR hit this week has an orange "NEW" chip
- [ ] Recent Workouts list shows last 3 completed sessions; tapping one navigates to `/session/:sessionId`
- [ ] Typography: body in DM Sans, display numbers (weights, volumes, streak) in Bitter serif
- [ ] No emoji icons, no purple gradients, no neon glows anywhere on Dashboard, Active Workout, Exercise Library, Workout History, or BottomTabs
- [ ] Running `/workout` in Telegram after a new program generation shows the correct scheduled date (no "rest day / next: unknown" fallback)
- [ ] After triggering program re-generation, previous program status flips to `archived` and only one `active` program exists for the user

---

## Nyquist compliance

Every Phase 5 success criterion has at least one automated verify command:

- Criterion 1 (generator hygiene) → `deno test` + `scripts/test-generator-hygiene.sh` + SQL one-liners
- Criterion 2 (week calendar) → `npm test` (fillDateRange, useWeek, WeekCalendar, Dashboard) + `psql` RPC check
- Criterion 3 (dashboard widgets) → `npm test` (8 suites) + `scripts/test-dashboard-rpcs.sh`
- Criterion 4 (visual theme) → `npm run build` + `rg` zero-hex / zero-emoji greps + human checkpoint

Score: 4/4 criteria have ≥1 automated verify. Phase is Nyquist-compliant.

---

*Phase: 05-generator-hygiene-week-calendar-dashboard-v2*
*Validation strategy authored: 2026-04-16, aggregating `<automated>`/`<done>` signals from 05-01 through 05-05 plans*
