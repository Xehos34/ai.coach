---
phase: 03-mini-app-workout-loop
plan: 05
subsystem: ui
tags: [react, tanstack-query, zustand, supabase-realtime, telegram-mini-app, vitest]

requires:
  - phase: 03-mini-app-workout-loop
    provides: "Plan 03-02 server primitives: rest_timers table, get_recommended_weight(), finalize_workout_session(), workout_sets schema"
  - phase: 03-mini-app-workout-loop
    provides: "Plan 03-03 Mini App shell, auth bootstrap, ThemeBridge, route placeholders"
provides:
  - "useSession: nested TanStack Query for workout_sessions -> workout_exercises -> workout_sets"
  - "useLogSet: optimistic mutation inserting workout_sets row with onMutate/onError rollback + rest_timers side-effect"
  - "useRestTimer: server-driven countdown from expires_at, skip/extend mutations"
  - "useAutoProgression: get_recommended_weight() RPC wrapper"
  - "useFinishSession: finalize_workout_session() RPC with PR derivation"
  - "sessionStore: Zustand transient stepper state"
  - "ActiveWorkout page: one-card layout, Realtime swap subscription, disableVerticalSwipes toggle"
  - "ExerciseCard, WeightStepper, RepsStepper, RpeButtonRow, SetRow components"
  - "RestTimerSheet: bottom sheet countdown with Skip rest / +30s"
  - "FinishWorkoutDialog: 2-tap finish guard"
  - "shadcn UI primitives (Tailwind v3): sheet, dialog, progress, input, tooltip, separator"
  - "extractYouTubeId helper for full YouTube URL -> video id"
affects: [active-workout, exercise-library, workout-history, dashboard]

tech-stack:
  added: []
  patterns:
    - "Optimistic mutation: onMutate pushes temp row into TanStack Query cache; onError rolls back to snapshot"
    - "Server-driven timer: client reads expires_at from rest_timers, does not compute deadline client-side"
    - "Telegram SDK v2 API: disableVerticalSwipes/enableVerticalSwipes as direct functions with .isAvailable() guards, not useViewport hook"
    - "vi.mock factory must be self-contained (no outer variable refs); expose mocks via _mocks property on the mock object"
    - "waitFor in @testing-library/react requires callback to throw (via expect assertion) to retry; returning false resolves immediately"

key-files:
  created:
    - mini-app/src/features/session/useSession.ts
    - mini-app/src/features/session/useLogSet.ts
    - mini-app/src/features/session/useRestTimer.ts
    - mini-app/src/features/session/useAutoProgression.ts
    - mini-app/src/features/session/useFinishSession.ts
    - mini-app/src/features/session/sessionStore.ts
    - mini-app/src/features/session/useSession.test.ts
    - mini-app/src/features/session/useLogSet.test.ts
    - mini-app/src/features/session/useRestTimer.test.ts
    - mini-app/src/pages/ActiveWorkout.tsx
    - mini-app/src/pages/ActiveWorkout.test.tsx
    - mini-app/src/lib/youtube.ts
    - mini-app/src/components/ExerciseCard.tsx
    - mini-app/src/components/SetRow.tsx
    - mini-app/src/components/WeightStepper.tsx
    - mini-app/src/components/RepsStepper.tsx
    - mini-app/src/components/RpeButtonRow.tsx
    - mini-app/src/components/RestTimerSheet.tsx
    - mini-app/src/components/FinishWorkoutDialog.tsx
    - mini-app/src/components/ui/sheet.tsx
    - mini-app/src/components/ui/dialog.tsx
    - mini-app/src/components/ui/progress.tsx
    - mini-app/src/components/ui/input.tsx
    - mini-app/src/components/ui/tooltip.tsx
    - mini-app/src/components/ui/separator.tsx
  modified:
    - mini-app/src/pages/ActiveWorkout.tsx

key-decisions:
  - "Used Telegram SDK v2 API (disableVerticalSwipes as direct function with isAvailable()) instead of useViewport hook — matches the installed sdk-react@2.0.25 type signatures."
  - "useRestTimer uses refetchInterval: 5_000 to poll server state; countdown is derived from expires_at - Date.now() with 250ms interval for smooth display."
  - "shadcn primitives written manually in Tailwind v3 style rather than via CLI — shadcn CLI not available in this environment and would emit Tailwind v4 @theme syntax."
  - "ActiveWorkout uses empty-dep useEffect for disableVerticalSwipes to ensure exactly one call on mount regardless of viewport object reference stability."
  - "waitFor in @testing-library/react requires throw-based predicates (expect inside callback), not truthy-return predicates."

patterns-established:
  - "Session hooks: each hook (useSession, useLogSet, useRestTimer, useAutoProgression, useFinishSession) is independently testable at the hook layer without mounting the full page."
  - "Test mocks for supabase: build chain helpers (buildChain) that return fresh vi.fn() objects per test for isolation."
  - "Test mocks for vi.mock factories: store mock refs on a _mocks/_sdkMocks property of the mocked module export to retrieve them post-hoist."

requirements-completed:
  - WKCO-01
  - WKCO-03
  - WKCO-04
  - WKCO-05
  - WKCO-06
  - WKCO-07
  - TGMA-04

duration: 65min
completed: 2026-04-10
---

# Phase 03 Plan 05: Active Workout Page Summary

**TanStack Query session hooks + optimistic set logging + server-driven rest timer + auto-progression prefill + Realtime coach-swap subscription + two-tap finish flow with PR detection**

## Performance

- **Duration:** 65 min
- **Started:** 2026-04-10T16:00:00Z
- **Completed:** 2026-04-10T17:05:00Z
- **Tasks:** 2 completed
- **Files modified:** 25

## Accomplishments

- Built the complete Active Workout data layer: 6 hooks + Zustand stepper store, all independently testable (10 unit tests across 3 files).
- Implemented the ActiveWorkout page with one-card layout, exercise card with YouTube embed guard, WeightStepper/RepsStepper/RpeButtonRow components (all 56px touch targets), RestTimerSheet, and FinishWorkoutDialog (2-tap guard).
- Set logging is fully optimistic: `onMutate` pushes a temp row into TanStack Query cache instantly; `onError` rolls back to the previous snapshot captured in `onMutate`.
- Rest timer is server-truth: the client reads `expires_at` from the `rest_timers` table (not computed client-side), so the countdown survives app close and reopen.
- Supabase Realtime subscription on `workout_exercises` table fires when a coach swaps an exercise mid-session, triggering `refetch()` without data loss.
- `disableVerticalSwipes` / `enableVerticalSwipes` toggle is verified in tests (7 page-level tests pass).
- 17 total tests, `npx tsc --noEmit` clean, no legacy column names, no Tailwind v4 `@theme` syntax.

## Task Commits

1. **Task 1: Session data layer + RPC hooks + shadcn UI primitives** - `8e4c4a2` (feat)
2. **Task 2: ActiveWorkout page + components + rest timer sheet + finish flow** - `eddafca` (feat)

## Hook Architecture

| Hook | Returns | Key behavior |
|---|---|---|
| `useSession(sessionId)` | `{ data: session, isLoading, isError }` | Nested select: sessions → exercises → sets, sorted by order_in_session and set_number |
| `useLogSet()` | `{ mutate, isPending }` | Optimistic cache update in onMutate; rollback in onError; rest_timers insert on success |
| `useRestTimer(userId)` | `{ timer, remainingSeconds, skip, extend, isLoading }` | Polls every 5s; countdown from server `expires_at`; skip sets `skipped_at`, not `skipped: true` |
| `useAutoProgression(userId, exerciseId, prescribedKg)` | `{ data: { recommended_kg, rule_applied, last_3_rpes, source } }` | Wraps `get_recommended_weight()` RPC which returns TABLE (array); takes first row |
| `useFinishSession()` | `{ mutate, isPending }` | Wraps `finalize_workout_session()` RPC; derives `new_prs_count` and `new_pr_exercise_ids` from rows |
| `useStepperStore` (Zustand) | `{ weight, reps, setWeight, setReps, incWeight, incReps, reset }` | Transient in-flight stepper values only; no durable state |

## ActiveWorkout Page State Machine

1. **Mount**: `disableVerticalSwipes()` called; Realtime channel subscribed for `workout_exercises` UPDATE on `session_id=eq.{sessionId}`
2. **Exercise display**: `exerciseIdx` (0-based) indexes into `session.workout_exercises`. Shows "Exercise N / M" in sticky header.
3. **Weight pre-fill**: `useAutoProgression` fetches `get_recommended_weight()` RPC; `useEffect` on `progression.recommended_kg` calls `setWeight()` when result arrives.
4. **Set logging**: User adjusts weight/reps steppers → taps RPE button → `handleLogSet(rpe)` fires → `logSet.mutate({...})` with optimistic update.
5. **Auto-advance**: On `onSuccess`, if `nextSetNumber >= target_sets` and more exercises remain, `setExerciseIdx(exerciseIdx + 1)`.
6. **Rest timer**: `useRestTimer` polls every 5s; `RestTimerSheet` opens when `rest.timer` is non-null. Skip sets `skipped_at`; +30s updates `expires_at`.
7. **Finish guard**: "Finish workout" button sets `showFinishDialog = true`. Dialog confirms with `{n} sets · {mm} min`. "Finish" taps `finishSession.mutate(sessionId)`.
8. **Finish success**: haptic `notificationOccurred('success')`, navigate to `/history` with `{ justFinished: sessionId, prs: [...] }` state.
9. **Coach swap**: Realtime UPDATE fires → `refetch()` → page re-renders with swapped exercise data.
10. **Unmount**: `enableVerticalSwipes()` called; Realtime channel removed via `supabase.removeChannel(channel)`.

## Files Created/Modified

- `mini-app/src/features/session/useSession.ts` - Nested TanStack Query for full session graph
- `mini-app/src/features/session/useLogSet.ts` - Optimistic insert with rest_timers side-effect
- `mini-app/src/features/session/useRestTimer.ts` - Server-driven countdown, skip/extend mutations
- `mini-app/src/features/session/useAutoProgression.ts` - get_recommended_weight() RPC wrapper
- `mini-app/src/features/session/useFinishSession.ts` - finalize_workout_session() RPC with PR derivation
- `mini-app/src/features/session/sessionStore.ts` - Zustand transient stepper state
- `mini-app/src/features/session/useSession.test.ts` - 3 tests: call args, success shape, error shape
- `mini-app/src/features/session/useLogSet.test.ts` - 4 tests: payload shape, optimistic cache, rollback, rest_timers insert
- `mini-app/src/features/session/useRestTimer.test.ts` - 3 tests: remainingSeconds clamp, skip sets skipped_at, extend computes new expires_at
- `mini-app/src/pages/ActiveWorkout.tsx` - Full page: one-card layout, Realtime, disableVerticalSwipes, all hooks wired
- `mini-app/src/pages/ActiveWorkout.test.tsx` - 7 tests: renders, weight prefill, RPE logging, rest sheet, finish guard, finish confirm, viewport swipe toggle
- `mini-app/src/lib/youtube.ts` - extractYouTubeId from full YouTube URL
- `mini-app/src/components/ExerciseCard.tsx` - Video embed + form cues + set rows + stepper inputs
- `mini-app/src/components/SetRow.tsx` - Logged (✓ weight × reps @ RPE) and planned (Set N — reps @ kg) variants
- `mini-app/src/components/WeightStepper.tsx` - −2.5/−/+/+2.5 buttons, min-h-14 touch targets
- `mini-app/src/components/RepsStepper.tsx` - −5/−/+/+5 buttons, min-h-14 touch targets
- `mini-app/src/components/RpeButtonRow.tsx` - 6/7/8/9/10 buttons, min-h-14 touch targets
- `mini-app/src/components/RestTimerSheet.tsx` - Bottom sheet, "Rest" title, countdown, Skip rest / +30s
- `mini-app/src/components/FinishWorkoutDialog.tsx` - Modal dialog, "Finish workout?" title, Keep going / Finish
- `mini-app/src/components/ui/sheet.tsx` - shadcn Sheet (Tailwind v3 manual, no @theme)
- `mini-app/src/components/ui/dialog.tsx` - shadcn Dialog (Tailwind v3 manual)
- `mini-app/src/components/ui/progress.tsx` - shadcn Progress (Tailwind v3 manual)
- `mini-app/src/components/ui/input.tsx` - shadcn Input (Tailwind v3 manual)
- `mini-app/src/components/ui/tooltip.tsx` - shadcn Tooltip (Tailwind v3 manual)
- `mini-app/src/components/ui/separator.tsx` - shadcn Separator (Tailwind v3 manual)

## Decisions Made

- Used Telegram SDK v2 direct function API (`disableVerticalSwipes`, `enableVerticalSwipes`, `hapticFeedback` namespace) instead of the v1 hook-style `useViewport`/`useHapticFeedback` — the installed `@telegram-apps/sdk-react@2.0.25` doesn't export those hooks.
- shadcn primitives written manually in Tailwind v3 CSS-variable style rather than using the shadcn CLI — the CLI isn't available in this environment, and would have emitted Tailwind v4 `@theme` syntax incompatible with the project's `tailwind.config.ts`.
- Empty-dep `useEffect` for `disableVerticalSwipes` with a `useRef` capture was replaced by using `disableVerticalSwipes.isAvailable()` guard inside an empty-dep effect — avoids double-fire when viewport object reference changes between renders.
- `waitFor` in `@testing-library/react` resolves on first falsy return without retrying; all waitFor predicates use `expect(...)` assertions inside the callback to force retry via throw.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Telegram SDK v2 has no useViewport/useHapticFeedback hooks**
- **Found during:** Task 2 (tsc --noEmit verification)
- **Issue:** Plan referenced `useViewport` and `useHapticFeedback` (SDK v1 API). The installed `@telegram-apps/sdk-react@2.0.25` exports `disableVerticalSwipes`, `enableVerticalSwipes` as direct functions and `hapticFeedback` as a namespace.
- **Fix:** Updated `ActiveWorkout.tsx` to import and call the v2 functions with `.isAvailable()` guards. Updated `ActiveWorkout.test.tsx` mock to match v2 exports.
- **Files modified:** `mini-app/src/pages/ActiveWorkout.tsx`, `mini-app/src/pages/ActiveWorkout.test.tsx`
- **Verification:** `npx tsc --noEmit` passes clean.
- **Committed in:** `eddafca`

**2. [Rule 1 - Bug] waitFor in @testing-library/react requires throw-based predicates**
- **Found during:** Task 1 (useSession tests 2 and 3)
- **Issue:** `await waitFor(() => result.current.isSuccess)` resolves immediately on first falsy return (doesn't retry) — causing tests to pass before the query settled.
- **Fix:** Changed all `waitFor` predicates to `await waitFor(() => { expect(condition).toBe(true); })` so that failed assertions throw and force retry.
- **Files modified:** `mini-app/src/features/session/useSession.test.ts`
- **Verification:** All 3 useSession tests pass; test durations show actual async wait (239ms vs 5ms before fix).
- **Committed in:** `8e4c4a2`

**3. [Rule 1 - Bug] disableVerticalSwipes fires twice due to viewport dependency in useEffect**
- **Found during:** Task 2 (Test 7 in ActiveWorkout.test.tsx)
- **Issue:** `useEffect([viewport])` re-fires when the mock returns a new object reference on each render.
- **Fix:** Changed to empty `[]` dependency array — the SDK functions are module-level, not object methods, so no capture is needed.
- **Files modified:** `mini-app/src/pages/ActiveWorkout.tsx`
- **Verification:** Test 7 passes — `disableVerticalSwipes` called exactly once on mount, `enableVerticalSwipes` exactly once on unmount.
- **Committed in:** `eddafca`

---

**Total deviations:** 3 auto-fixed (3 bugs)
**Impact on plan:** All three were required for the tests to pass and for TypeScript to be clean. No scope expansion.

## Issues Encountered

- `vi.mock` factory hoisting: factories must be fully self-contained with no outer variable references (even `const` at module scope). Pattern established: store mock function references on a `_mocks` property of the returned module object, then retrieve them via a `getMocks()` helper after import.
- `node_modules` not present in the git worktree directory; symlinked from the main repo (`ln -s`) to run tests from the worktree.
- `@telegram-apps/sdk-react@2.0.25` is a signals-based v2 API that's structurally different from the v1 hooks API described in the plan's context section.

## Manual Smoke Test

Not run — `DATABASE_URL` is not set in this environment and `deno` is not installed. The full server-side smoke test requires:
1. Apply migrations 006-011 to a live Supabase instance.
2. Create a test session via the program generator output.
3. Open the Mini App at `/workout/:sessionId`.
4. Log sets, observe rest timer, finish session, verify PR badge in history.

## Verification

- `npx vitest run src/features/session` — 10 tests, 3 files, all passed
- `npx vitest run src/pages/ActiveWorkout.test.tsx` — 7 tests, 1 file, all passed
- `npx vitest run src/features/session src/pages/ActiveWorkout.test.tsx` — 17 tests total, all passed
- `npx tsc --noEmit` — clean, no errors
- `grep -rn "@theme" mini-app/src/components/ui/` — no matches (Tailwind v3 compat maintained)
- `grep -rn "youtube_id|primary_muscle_group|order_index|sets_planned|reps_planned|weight_kg_planned" mini-app/src/` — no matches
- `bash scripts/test-phase3-pins.sh` — PASS: version pins enforced

## Next Phase Readiness

Plans 03-06 (Exercise Library) and 03-07 (Workout History) can now use:
- `extractYouTubeId` from `mini-app/src/lib/youtube.ts` (shared helper)
- shadcn UI primitives in `mini-app/src/components/ui/` (sheet, dialog, progress, input, tooltip, separator)
- `useSession` pattern for querying session-linked data

The Active Workout page is ready for Wave 3 end-to-end verification once `DATABASE_URL` is configured and migrations 006-011 are applied.

---
*Phase: 03-mini-app-workout-loop*
*Completed: 2026-04-10*
