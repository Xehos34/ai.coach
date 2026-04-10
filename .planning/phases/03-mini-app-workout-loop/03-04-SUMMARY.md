---
phase: 03-mini-app-workout-loop
plan: 04
subsystem: mini-app
tags: [dashboard, tanstack-query, supabase, shadcn, react, tdd, tgma-02]
requirements: [TGMA-02]

dependency_graph:
  requires:
    - 03-03  # Mini App shell scaffold (App.tsx, routes, supabase.ts, queryClient.ts)
    - 03-02  # Server primitives (workout_sessions DB schema)
  provides:
    - Dashboard page with all five states (scheduled, in_progress, rest, generating, ready)
    - shadcn Button/Card/Badge/Skeleton UI primitives
    - TanStack Query data pattern (useToday + useStreak hooks)
    - startSession mutation pattern
  affects:
    - 03-05  # ActiveWorkout — reuses Button/Card primitives and startSession pattern
    - 03-06  # ExerciseLibrary — reuses Button/Card primitives
    - 03-07  # WorkoutHistory — reuses Button/Card primitives

tech_stack:
  added:
    - class-variance-authority@0.7.1  # variant-safe className builder for shadcn components
  patterns:
    - shadcn/ui component pattern (manual, Tailwind v3 compatible, no CLI init)
    - TanStack Query useQuery for Supabase data fetching
    - Discriminated union state machine for dashboard states
    - Hook-level vi.mock in tests (avoids Supabase chain concurrency issues)

key_files:
  created:
    - mini-app/src/components/ui/button.tsx     # Button with 6 variants + 4 sizes
    - mini-app/src/components/ui/card.tsx       # Card, CardHeader, CardContent, CardFooter, CardTitle, CardDescription
    - mini-app/src/components/ui/badge.tsx      # Badge with variant support
    - mini-app/src/components/ui/skeleton.tsx   # Skeleton loading placeholder
    - mini-app/src/lib/utils.ts                 # cn() helper (twMerge + clsx)
    - mini-app/src/features/dashboard/useToday.ts     # Today's session query, 6-state discriminated union
    - mini-app/src/features/dashboard/useStreak.ts    # 14-day streak calculation
    - mini-app/src/features/dashboard/startSession.ts # Mutation: status → in_progress
    - mini-app/src/pages/Dashboard.test.tsx            # 5 state tests, hook-level mocks
  modified:
    - mini-app/src/pages/Dashboard.tsx  # Full implementation replacing stub
    - mini-app/package.json             # Added class-variance-authority

decisions:
  - id: manual-shadcn-not-cli
    summary: "Wrote shadcn components manually instead of using npx shadcn init to avoid Tailwind v4 upgrade prompt and ensure Tailwind v3 compatibility"
  - id: hook-level-mocks
    summary: "Mocked useToday and useStreak at hook level in tests rather than mocking Supabase client chains, to avoid non-deterministic concurrent query ordering"
  - id: no_program-shows-generating
    summary: "no_program state renders the same 'Building your program…' copy as generating state — consistent UX for users mid-onboarding"

metrics:
  duration_minutes: 20
  completed_date: "2026-04-10"
  tasks_completed: 2
  tasks_total: 2
  files_created: 9
  files_modified: 2
  tests_added: 5
  tests_passing: 10
---

# Phase 03 Plan 04: Dashboard Page (TGMA-02) Summary

**One-liner:** Dashboard with shadcn Button/Card primitives, TanStack Query useToday/useStreak hooks, and 5-state discriminated union rendering exact UI-SPEC copy with a 56px START CTA.

## What Was Built

**shadcn UI primitives** (Task 1): Button (6 variants, 4 sizes), Card family (Header/Content/Footer/Title/Description), Badge, Skeleton — all manually authored against shadcn's Tailwind v3 source, no CLI init. The `cn()` helper uses twMerge + clsx. `class-variance-authority` was added as the only new dependency. No `@theme` directive (Tailwind v4 syntax) is present.

**Dashboard page + hooks** (Task 2, TDD): The Dashboard renders six states driven by a discriminated union from `useToday`:
- `scheduled` — Today card with day name, exercise count, estimated duration, "START ▶" CTA (56px, bg-primary)
- `in_progress` — Same card layout with "RESUME ▶" CTA
- `rest` — "🛌 Rest day" banner with next day name
- `generating` — "Building your program…" card
- `ready` — "Your program is ready" card with program details
- `no_program` — Same as generating (consistent onboarding UX)

`useToday` queries `workout_programs` first, then conditionally `workout_sessions` for today, then optionally the next scheduled session for rest-day metadata. `useStreak` walks the last 14 days of sessions backwards, breaking on the first missed training day.

`startSession` updates `status='in_progress'` and `started_at=now()` then the caller navigates to `/workout/:sessionId`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Supabase chain mock concurrency**
- **Found during:** Task 2 TDD GREEN phase
- **Issue:** `useToday` and `useStreak` both call `supabase.from('workout_sessions')` concurrently; counter-based and queue-based Supabase chain mocks had non-deterministic ordering
- **Fix:** Mocked `useToday` and `useStreak` at the hook module level (`vi.mock('@/features/dashboard/useToday')`) — tests each state directly without any Supabase chain plumbing
- **Files modified:** `mini-app/src/pages/Dashboard.test.tsx`
- **Commit:** 2246f62

**2. [Rule 1 - Deviation] shadcn CLI skipped**
- **Found during:** Task 1
- **Issue:** Plan said to run `npx shadcn@latest init` but noted to abort and manually write if Tailwind v4 upgrade is attempted. Given the project pins Tailwind v3 and the CLI has historically caused version conflicts, components were written directly
- **Fix:** Manually authored all four components against shadcn's published Tailwind v3 source. All exports match the plan's acceptance criteria exactly
- **Files modified:** All four `mini-app/src/components/ui/*.tsx` files
- **Commit:** e0953df

## Commits

| Hash    | Type  | Description                                              |
|---------|-------|----------------------------------------------------------|
| e0953df | feat  | Generate shadcn primitives and cn util (Task 1)          |
| 08aed85 | test  | Add failing Dashboard tests — RED phase (Task 2)         |
| 2246f62 | feat  | Implement Dashboard page, hooks, and tests — GREEN phase |

## Self-Check: PASSED

All 10 created/modified files verified present on disk. All 3 task commits (e0953df, 08aed85, 2246f62) verified in git log. Build and test suite confirmed green (10/10 passing).
