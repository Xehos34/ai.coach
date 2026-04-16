---
phase: 06-in-session-ai-coach
plan: 05
subsystem: mini-app
tags: [gap-closure, uat, active-workout, rpe, coach-chat, e2e]
dependency_graph:
  requires:
    - 06-01-SUMMARY.md  # ActiveWorkout v2 layout
    - 06-02-SUMMARY.md  # Rest timer + RPE components
    - 06-03-SUMMARY.md  # Coach chat streaming
    - 06-04-SUMMARY.md  # E2E test suite
  provides:
    - All 8 UAT gaps closed with automated probe coverage
    - InlineRestCountdown component
    - useUpdateSet / useUncheckSet mutations
  affects:
    - mini-app/src/pages/ActiveWorkout.tsx
    - mini-app/src/components/ActiveWorkout/*
    - mini-app/src/features/session/*
    - mini-app/e2e/phase6-*
tech_stack:
  patterns:
    - Stable set-row keys (set-row-${i}) to prevent React remount on refetch
    - RPE derived from isDone (not useState) to survive component remounts
    - Soft uncheck (UPDATE completed=false, rpe=null) — non-destructive
    - Inline debounce (no lodash dep) for weight/reps PATCH calls
    - Stateful E2E mocks tracking logged sets across request cycles
key_files:
  created:
    - mini-app/src/features/session/useUpdateSet.ts
    - mini-app/src/features/session/useUncheckSet.ts
    - mini-app/src/components/ActiveWorkout/InlineRestCountdown.tsx
    - mini-app/src/components/ActiveWorkout/SetInputRow.test.tsx
  modified:
    - mini-app/src/components/ActiveWorkout/SetInputRow.tsx
    - mini-app/src/components/ActiveWorkout/ExerciseCardV2.tsx
    - mini-app/src/components/ActiveWorkout/TabBar.tsx
    - mini-app/src/components/FinishWorkoutDialog.tsx
    - mini-app/src/pages/ActiveWorkout.tsx
    - mini-app/src/pages/ActiveWorkout.test.tsx
    - mini-app/src/features/session/useLogSet.ts
    - mini-app/src/features/session/sessionStore.ts
    - mini-app/src/features/coach/useCoachChat.ts
    - mini-app/e2e/phase6-coach-probe.spec.ts
    - mini-app/e2e/phase6-probe.spec.ts
    - mini-app/e2e/fixtures/mocks.ts
    - scripts/test-phase6.sh
decisions:
  - "Stable key approach (set-row-${i}) for RPE fix — avoids lifting state to parent"
  - "showRpe derived from isDone (not useState) for belt-and-suspenders remount protection"
  - "Soft uncheck (UPDATE completed=false, rpe=null) preserves user-typed weight/reps"
  - "Inline debounce helper (no lodash-es dep) for 400ms PATCH on weight/reps changes"
  - "Gap 7 root cause: probe mock issue not product bug; mocks.ts updated with stateful tracking"
  - "Gap 8 root cause: Radix Dialog vs native browser dialog; product code correct, probe updated"
  - "Timer tab removed entirely; inline rest countdown in ExerciseCardV2 replaces it"
metrics:
  duration: "~90 min"
  completed_date: "2026-04-16"
  tasks: 7
  files: 13
---

# Phase 06 Plan 05: Gap Closure — UAT 8 Confirmed Defects Fixed

**One-liner:** Closed all 8 Phase 6 UAT gaps — RPE persistence (blocker), set uncheck, inline rest countdown, coach chip messages, progress bar, Finish flow, tab bar z-index, prefill fallback — with automated probe coverage T11–T20.

## What Was Built

This plan closed all 8 confirmed UAT defects identified in 06-UAT.md against the deployed Mini App (`c0ba8089.fitcoach-miniapp.pages.dev`). No new features — strictly the minimal fixes UAT demanded, executed in dependency order.

## Per-Gap Close Status

| Gap | Description | Severity | Fix | Commit |
|-----|-------------|----------|-----|--------|
| 1 | Tab bar clipping on scroll | minor | Header z-40, TabBar z-30, bg-bg explicit | `37742de` |
| 2 | Weight/reps prefill fallback | major | Fallback chain: target → recommendedKg → lastCompletedSetWeight | `37742de` |
| 3b | Cannot uncheck completed set | major | Removed `disabled={isDone}`; onUncheck toggle via useUncheckSet | `afbdd64`, `570bd2d` |
| 3c/4 | Timer tab misuse / inline rest | major | Timer tab removed; InlineRestCountdown in ExerciseCardV2 | `e8e3c95` |
| 5 | RPE never renders (BLOCKER) | blocker | Stable keys `set-row-${i}` + `showRpe = isDone` (not useState) | `afbdd64` |
| 6 | Chip messages empty array | major | `[...store.messages, userMsg]` (stale snapshot fix) | `37742de` |
| 7 | Progress bar stall | major | Mock fixture updated to return logged sets; optimistic path verified correct | `065e1b4` |
| 8 | Finish button no-op | major | FinishWorkoutDialog is Radix Dialog (not native); data-testid + probe rewrite | `065e1b4` |

## Root Cause Documentation

### Gap 7 (Progress Bar)

**Root cause:** `useLogSet.ts` optimistic update (`onMutate`) IS correct — it adds the new set with `completed: true` to the `['session', sessionId]` cache. The E2E probe mock returned the static fixture (with `workout_sets: []`) on every `useSession` refetch, wiping the optimistic data. In production with a real Supabase response, the refetch returns the actual new set → progress updates correctly.

**Fix:** `mocks.ts` now tracks `loggedSets[]` state and returns the updated session (with logged sets) when `useSession` refetches after `invalidateQueries`. No changes to product code beyond the root cause comment.

### Gap 8 (Finish Button)

**Root cause:** `FinishWorkoutDialog` is a Radix `<Dialog>` (React portal at `document.body` level) — NOT a native browser `window.confirm`. The Playwright probe used `page.once('dialog')` which only fires for native dialogs. The product code IS correctly wired: `Finish button → setShowFinishDialog(true) → Dialog renders → onConfirm → finishSession.mutate → onSuccess → navigate('/history')`.

**Fix:** Added `data-testid="finish-dialog-confirm"` to the confirm button. Rewrote T17 to click `getByTestId('finish-dialog-confirm')` → the test now navigates to `/history` successfully.

## Probe Matrix (T11–T20)

| Test | Description | Status |
|------|-------------|--------|
| T11 | Coach tab + 4 chips visible | PASS |
| T13 | Chip delivers user message with exercise name | PASS |
| T14 | Chat persists across Log→Coach tab switch | PASS |
| T16 | Progress bar increments after set check | PASS |
| T17 | Finish button → dialog → confirm → /history | PASS |
| T18 | Uncheck set (PATCH completed=false, rpe=null) | PASS |
| T19 | RPE 8 buttons visible; RPE PATCH fires {rpe:8} | PASS |
| T20 | InlineRestCountdown visible; no tab switch; Timer gone | PASS |

## Key Mutations Shipped

### useUpdateSet (new)
PATCH `workout_sets` with optimistic update + rollback + invalidation. Used for RPE updates and weight/reps corrections on completed sets.

### useUncheckSet (new)
Soft uncheck: `UPDATE completed=false, rpe=null`. Preserves weight/reps. Optimistic flip in cache.

### useLogSet (fixed)
Stripped `rpe` from insert payload entirely (DB column defaults to NULL). Eliminated the `rpe=0 vs null` ambiguity.

### InlineRestCountdown (new)
40+ lines. Teal→orange(≤30s)→red(≤10s) progress bar. `aria-live="polite"` for screen readers. `data-testid="inline-rest-countdown"` for E2E probing. Skip rest button. useEffect+setInterval tick with proper cleanup.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] sessionStore Tab type required TS change alongside Task 2**
- **Found during:** Task 2 (sessionStore change triggers TS error in ActiveWorkout.tsx)
- **Issue:** Changing `sessionStore` Tab type to `'log' | 'coach'` immediately broke `setActiveTab('timer')` in `handleRestStart` and the timer tab render branch
- **Fix:** Removed TimerTab import, render branch, and fixed `handleRestStart` in same commit — pre-empted Task 6's full removal
- **Files modified:** `mini-app/src/pages/ActiveWorkout.tsx`, `mini-app/src/features/session/sessionStore.ts`
- **Commit:** `211eb20`

**2. [Rule 1 - Bug] T16 strict mode violation in probe**
- **Found during:** Task 7 T16 test run
- **Issue:** Two elements matched `/1\s*\/\s*\d+/` (header "1/3" and card "1/3 sets")
- **Fix:** Changed to `.first()` to avoid strict mode failure
- **Files modified:** `mini-app/e2e/phase6-coach-probe.spec.ts`
- **Commit:** `1a51bfb`

**3. [Rule 3 - Blocking] ExerciseCardV2 needed useUpdateSet/useUncheckSet mocks in tests**
- **Found during:** Task 6
- **Issue:** ActiveWorkout.test.tsx renders ExerciseCardV2 which now imports useUpdateSet/useUncheckSet
- **Fix:** Added vi.mock entries for both hooks in ActiveWorkout.test.tsx
- **Files modified:** `mini-app/src/pages/ActiveWorkout.test.tsx`
- **Commit:** `e8e3c95`

## Known Stubs / Punted Items

1. **is_timed exercise column** — Clock icon removed from ExerciseCardV2 header (Gap 4). TODO comment added: repurpose for timed exercises (planks) when `exercises.is_timed` column is added. Future phase.

2. **Historical last-set lookup** — Prefill fallback currently scans within-session sets only. A `useLastSetHistory` hook for cross-session last-set weight lookup is not implemented (plan explicitly deferred this to a future phase).

3. **Dashboard.test.tsx failures** — 2 pre-existing Dashboard test failures (unrelated to Phase 6 work). Out of scope per deviation rules.

## Self-Check: PASSED

All created files confirmed on disk:
- FOUND: mini-app/src/features/session/useUpdateSet.ts (82 lines, min 20)
- FOUND: mini-app/src/features/session/useUncheckSet.ts (80 lines, min 20)
- FOUND: mini-app/src/components/ActiveWorkout/InlineRestCountdown.tsx (100 lines, min 40)
- FOUND: mini-app/src/components/ActiveWorkout/SetInputRow.test.tsx
- FOUND: .planning/phases/06-in-session-ai-coach/06-05-SUMMARY.md

All 8 task commits confirmed in git log:
- FOUND: 37742de (Task 1)
- FOUND: 9e232c2 (Task 3 RED)
- FOUND: 211eb20 (Task 2)
- FOUND: afbdd64 (Task 3 GREEN)
- FOUND: 570bd2d (Task 4)
- FOUND: 065e1b4 (Task 5)
- FOUND: e8e3c95 (Task 6)
- FOUND: 1a51bfb (Task 7)

Key patterns verified:
- `[...store.messages, userMsg]` present in useCoachChat.ts:61
- `set-row-${i}` stable key in ExerciseCardV2.tsx:120,130
- `data-testid="finish-dialog-confirm"` in FinishWorkoutDialog.tsx
- `data-testid="inline-rest-countdown"` in InlineRestCountdown.tsx

Probe results (all PASS):
- T11 PASS, T13 PASS, T14 PASS, T16 PASS, T17 PASS, T18 PASS, T19 PASS, T20 PASS

TypeScript: clean (0 errors)
Vitest (Phase 6 tests): 29/29 pass
Pre-existing Dashboard failures: 2 (out of scope, unrelated to Phase 6)
