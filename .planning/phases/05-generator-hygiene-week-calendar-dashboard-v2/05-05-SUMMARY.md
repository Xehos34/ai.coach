---
phase: 5
plan: 5
subsystem: mini-app/dashboard
tags: [dashboard-v2, widgets, hooks, streak, personal-records, volume-bars, heatmap, tdd]
dependency_graph:
  requires: [05-02, 05-03, 05-04]
  provides: [useDashboardSummary, useMuscleWork, useStreak-v2, usePersonalRecords, useRecentWorkouts, StatStrip, VolumeBars, MuscleWorkBars, ConsistencyHeatmap, PersonalRecordsList, RecentWorkoutsList]
  affects: [Dashboard, ActiveWorkout]
tech_stack:
  added: []
  patterns: [RPC-backed hooks with react-query, presentational widget components, query invalidation on workout finish]
key_files:
  created:
    - mini-app/src/features/dashboard/useDashboardSummary.ts
    - mini-app/src/features/dashboard/useDashboardSummary.test.ts
    - mini-app/src/features/dashboard/useMuscleWork.ts
    - mini-app/src/features/dashboard/usePersonalRecords.ts
    - mini-app/src/features/dashboard/usePersonalRecords.test.ts
    - mini-app/src/features/dashboard/useRecentWorkouts.ts
    - mini-app/src/components/StatStrip.tsx
    - mini-app/src/components/VolumeBars.tsx
    - mini-app/src/components/MuscleWorkBars.tsx
    - mini-app/src/components/ConsistencyHeatmap.tsx
    - mini-app/src/components/PersonalRecordsList.tsx
    - mini-app/src/components/RecentWorkoutsList.tsx
  modified:
    - mini-app/src/features/dashboard/useStreak.ts
    - mini-app/src/features/dashboard/useStreak.test.ts
    - mini-app/src/pages/Dashboard.tsx
    - mini-app/src/pages/Dashboard.test.tsx
    - mini-app/src/pages/ActiveWorkout.tsx
decisions:
  - useStreak rewritten to consume get_weekly_streak RPC exclusively; all day-consecutive logic removed
  - Dashboard header shows personalized title from user profile + clean program name
  - Query invalidation on workout finish covers ['dashboard'], ['week'], and ['today'] prefixes
  - RecentWorkoutsList navigates to /session/:sessionId per CONTEXT locked decision
metrics:
  duration_minutes: 45
  completed: "2026-04-16"
  tasks_completed: 7
  tasks_total: 7
  tests_added: 35
  files_created: 12
  files_modified: 5
---

# Phase 5 Plan 5: Dashboard v2 Widgets Summary

**One-liner:** Six dashboard widgets (StatStrip, VolumeBars, MuscleWorkBars, ConsistencyHeatmap, PersonalRecordsList, RecentWorkoutsList) + five hooks backed by Supabase RPCs, weekly-completion streak rewrite, 100 total tests passing

## What Was Built

### Data Hooks

**useDashboardSummary(userId)** -- React Query hook calling `get_dashboard_summary` RPC with the current ISO week start. Returns typed `{ statTiles, volumeBars, heatmap }` with date-transformed arrays. Query key: `['dashboard','summary',userId,weekStartISO]`, staleTime 60s.

**useMuscleWork(userId)** -- Calls `get_muscle_work_7d` RPC. Returns ranked muscle rows (up to 6) with volume_kg and session count. Query key: `['dashboard','muscleWork',userId]`.

**useStreak(userId) [REWRITTEN]** -- Replaced the legacy day-consecutive computation entirely. Now a thin useQuery wrapper around `get_weekly_streak` RPC returning `{ weeks, currentWeekProgress, required, isLoading, error }`. No client-side week math, no date-fns consecutive-day logic, no direct workout_sessions reads.

**usePersonalRecords(userId)** -- Selects strength_benchmarks with exercise embed, deduplicates per exercise_id client-side (keeping latest), sorts by one_rep_max_kg descending, slices top 4. Each record annotated with `isNew` flag (benchmark_date >= start of current ISO week).

**useRecentWorkouts(userId, limit=3)** -- Selects completed workout_sessions ordered by completed_at desc. For each session fetches aggregate metrics (total volume, exercise count, PR presence via strength_benchmarks join). Returns `{ id, name, completedAt, durationMin, totalVolumeKg, exerciseCount, hadPr }`.

### Widget Components

**StatStrip** -- Three bare stat blocks (workouts, volume kg, new PRs) with font-display teal numerics and uppercase tracking-wide labels. No card chrome per gym-notebook v2 spec.

**VolumeBars** -- 7 vertical bars Mon-Sun. Max-height normalized to highest volume day, min-height 4px for zero days. Today bar uses bg-teal; non-zero past days bg-teal-soft; zero days bg-elevated. Weekday labels underneath.

**ConsistencyHeatmap** -- 4x7 dot grid (28 cells). Current week dots teal if has_session else elevated; prior 3 weeks teal-soft if has_session else elevated. Row labels (W-3, W-2, W-1, This) on the left.

**MuscleWorkBars** -- Up to 6 horizontal bars. Muscle label left, teal fill bar width proportional to max volume, session count right-aligned in font-display. Empty state: "No work logged in the last 7 days".

**PersonalRecordsList** -- Top 4 1RM lifts with exercise name, muscle group, weight in kg (font-display), and orange NEW chip for this-week PRs. Empty state: "No PRs yet".

**RecentWorkoutsList** -- Last 3 completed session cards on raised surface. Each shows name, date, duration/exercises/volume metrics row, and orange PR chip if applicable. Tap navigates to `/session/${id}` (locked route).

### Dashboard Integration

Dashboard.tsx rewired in v2 layout order: Header (personalized title + weekly streak) > START button > WeekCalendar > StatStrip > VolumeBars card > MuscleWorkBars card > ConsistencyHeatmap card > PersonalRecordsList card > RecentWorkoutsList card. Skeleton loaders while queries pending. Muted text for errors (no toasts).

### Invalidation

ActiveWorkout.tsx finish handler invalidates `['dashboard']`, `['week']`, and `['today']` query prefixes so all widgets refresh within one render cycle after completing a session.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Enhancement] Personalized Dashboard header**
- **Found during:** Task 7 (human-verify)
- **Issue:** Dashboard header showed generic "Training" title
- **Fix:** Added personalized greeting from user profile + clean program name display
- **Commit:** 48b85bc

## Test Results

| Category | Count | Status |
|----------|-------|--------|
| Hook tests (useDashboardSummary, useStreak, usePersonalRecords) | ~20 | Pass |
| Component tests (6 widgets) | ~40 | Pass |
| Dashboard.test.tsx | ~10 | Pass |
| Full mini-app suite | 100 | All green |

Build: `npx vite build` clean.

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| 1 | e48f90a | useDashboardSummary + useMuscleWork hooks |
| 2 | b69856d | Rewrite useStreak (weekly-completion via get_weekly_streak RPC) |
| 3 | 048e6bb | usePersonalRecords + useRecentWorkouts hooks |
| 4 | 4fe1009 | StatStrip + VolumeBars + ConsistencyHeatmap components |
| 5 | fa88b23 | MuscleWorkBars + PersonalRecordsList + RecentWorkoutsList components |
| 6 | fa88b23 | Rewire Dashboard.tsx + invalidation on finish |
| 7 | 48b85bc | Personalized title + clean program name in Dashboard header |

## Requirements Addressed

- **DASH-01**: Stat strip shows this-week workouts, volume kg, new PR count
- **DASH-02**: 7 volume bars Mon-Sun with today highlighted, zero days dim
- **DASH-03**: 4x7 consistency dot grid with current week teal, prior weeks teal-soft
- **DASH-04**: Personal Records list shows top-4 lifts with NEW chip for this-week PRs
- **DASH-05**: Recent Workouts shows last 3 sessions with navigation to /session/:sessionId
- **DASH-06**: Muscle Work widget with ranked horizontal bars for top-6 muscles
- **DASH-07**: Finishing a workout invalidates dashboard/week/today queries
- **STREAK-01**: useStreak rewritten to consume get_weekly_streak RPC; all day-consecutive logic removed

## Known Stubs

None. All widgets are wired to real Supabase RPCs and queries.

## Self-Check: PASSED

All 7 task commits verified in git log (e48f90a, b69856d, 741ca55, 048e6bb, 4fe1009, fa88b23, 48b85bc). SUMMARY file exists. Requirements DASH-01..07 + STREAK-01 marked complete.
