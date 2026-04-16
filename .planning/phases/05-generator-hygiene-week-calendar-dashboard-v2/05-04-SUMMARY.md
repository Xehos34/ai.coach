---
phase: 5
plan: 4
subsystem: mini-app/dashboard
tags: [week-calendar, reschedule, react-query, date-fns, tdd]
dependency_graph:
  requires: [05-01, 05-02, 05-03]
  provides: [WeekCalendar, useWeek, rescheduleSession, fillDateRange]
  affects: [Dashboard, 05-05]
tech_stack:
  added: []
  patterns: [fillDateRange date-slot mapping, TDD red-green for all 3 tasks, vi.hoisted for mock factories]
key_files:
  created:
    - mini-app/src/features/dashboard/fillDateRange.ts
    - mini-app/src/features/dashboard/fillDateRange.test.ts
    - mini-app/src/features/dashboard/useWeek.ts
    - mini-app/src/features/dashboard/useWeek.test.ts
    - mini-app/src/features/dashboard/rescheduleSession.ts
    - mini-app/src/components/WeekCalendar.tsx
    - mini-app/src/components/WeekCalendar.test.tsx
    - mini-app/src/components/RescheduleSheet.tsx
  modified:
    - mini-app/src/pages/Dashboard.tsx
    - mini-app/src/pages/Dashboard.test.tsx
decisions:
  - fillDateRange is a generic helper reusable by VolumeBars and Heatmap in 05-05
  - WeekCalendar uses isSameDay for today detection rather than format comparison
  - RescheduleSheet filters weekdays client-side from the same week rather than querying available slots
  - Navigation locked to /session/:sessionId per CONTEXT decision
metrics:
  duration_minutes: 7
  completed: "2026-04-16T09:07:37Z"
  tasks_completed: 4
  tasks_total: 4
  tests_added: 18
  files_created: 8
  files_modified: 2
---

# Phase 5 Plan 4: Week Calendar + RescheduleSheet Summary

**One-liner:** Mon-Sun week strip with session state pills, kebab-to-reschedule UX wired to reschedule_session RPC, 18 TDD tests green

## What Was Built

### fillDateRange helper
Pure function mapping a date range + session rows to an array of DaySlot objects. Each slot carries a date, ISO string, and the first matching row (by `scheduled_date`) or null. Reusable by both WeekCalendar (7 days) and future VolumeBars/Heatmap widgets.

### useWeek hook
React Query hook fetching `workout_sessions` for `[weekStart, weekStart+6]` via supabase. Uses `startOfWeek` with `weekStartsOn: 1` (Monday). Query key: `['week', userId, weekStartISO]`. Returns `{ days: WeekDay[] }` with 7 slots mapped through fillDateRange.

### rescheduleSession mutation
`useMutation` calling `supabase.rpc('reschedule_session', { p_session_id, p_new_date })`. On success, invalidates `['week']`, `['dashboard']`, and `['today']` query prefixes so all dashboard widgets refresh. Surfaces PostgREST error messages on failure.

### WeekCalendar component
7-cell horizontal strip rendering Mon-Sun. Each cell shows:
- Weekday label (Mon/Tue/.../Sun)
- Day-of-month number (font-display bold)
- Session name truncated to 6 chars, or "Rest"

Visual states:
- Today: `bg-teal-muted border-teal text-t1`
- Completed: `bg-elevated text-t2`
- In-progress: `bg-orange-muted border-orange`
- Scheduled: `bg-raised border-stroke`
- Rest: `bg-raised text-t3`

Tap behavior:
- Session present: navigates to `/session/${session.id}`
- Session null: opens rest-day sheet

Kebab menu (`...`) appears on non-completed session cells only. Opens RescheduleSheet.

### RescheduleSheet
Bottom sheet listing 6 other weekdays (excluding the session's current day). Each row is a button showing weekday label and day number. On pick: calls reschedule mutation, fires haptic `selectionChanged` on success, closes sheet. Buttons disabled while mutation is pending. Error text shown inline on failure.

### Dashboard integration
`<WeekCalendar userId={user.id} />` mounted below the START button / streak section on Dashboard. Renders for any authenticated user regardless of program state.

## Deviations from Plan

None - plan executed exactly as written.

## Test Results

| Test File | Tests | Status |
|-----------|-------|--------|
| fillDateRange.test.ts | 6 | Pass |
| useWeek.test.ts | 4 | Pass |
| WeekCalendar.test.tsx | 8 | Pass |
| Dashboard.test.tsx | 5 | Pass (mock added) |
| **Total new** | **18** | **All green** |
| **Full suite** | **65** | **All green** |

Build: `npx vite build` clean (no errors). TypeScript: `tsc -b --noEmit` clean.

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| 1 | 4ee5432 | fillDateRange helper with TDD tests |
| 2 | 7a254bb | useWeek hook + rescheduleSession mutation |
| 3 | eb9490b | WeekCalendar + RescheduleSheet components |
| 4 | cecca0c | Mount WeekCalendar on Dashboard |

## Requirements Addressed

- **CAL-01**: Dashboard shows Mon-Sun week strip with state pills and today visually distinct
- **CAL-02**: Tapping navigates to `/session/:sessionId` or opens rest-day sheet
- **CAL-03**: Kebab on non-completed cells opens Move-to sheet calling reschedule_session RPC

## Known Stubs

None. All data paths are wired to real supabase queries and RPCs.
