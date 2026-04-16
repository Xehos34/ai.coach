---
phase: 06-in-session-ai-coach
plan: 02
subsystem: mini-app/active-workout
tags: [active-workout, tabs, timer, set-row, rpe, ux-redesign]
dependency_graph:
  requires: []
  provides: [tabbed-active-workout, circular-timer, rest-tier-lookup, exercise-card-v2, set-input-row, rpe-tooltip]
  affects: [mini-app/src/pages/ActiveWorkout.tsx, mini-app/src/features/session/sessionStore.ts]
tech_stack:
  added: [lucide-react/Info, lucide-react/Clock]
  patterns: [display-none-tab-preservation, accordion-exercise-cards, svg-circular-timer, zustand-ui-store]
key_files:
  created:
    - mini-app/src/features/session/restTierLookup.ts
    - mini-app/src/components/ActiveWorkout/TabBar.tsx
    - mini-app/src/components/ActiveWorkout/CircularTimer.tsx
    - mini-app/src/components/ActiveWorkout/NextSetPreview.tsx
    - mini-app/src/components/ActiveWorkout/TimerTab.tsx
    - mini-app/src/components/ActiveWorkout/SetInputRow.tsx
    - mini-app/src/components/ActiveWorkout/RpeInput.tsx
    - mini-app/src/components/ActiveWorkout/ExerciseCardV2.tsx
    - mini-app/src/components/ActiveWorkout/LogTab.tsx
  modified:
    - mini-app/src/pages/ActiveWorkout.tsx
    - mini-app/src/features/session/sessionStore.ts
decisions:
  - "display:none pattern for tab content instead of conditional rendering to preserve Timer countdown and Coach state"
  - "RPE tooltip via inline positioned div rather than external sheet library to keep bundle minimal"
  - "Exercise video hidden entirely when video_url is null; img tag with onError fallback for broken URLs"
  - "useSessionUiStore as separate zustand store (not merged into useStepperStore) for clean separation"
metrics:
  duration_minutes: 5
  completed: "2026-04-16T10:57:51Z"
  tasks: 2
  files_created: 9
  files_modified: 2
---

# Phase 6 Plan 02: Active Workout Page Rebuild Summary

Three-tab Active Workout page (Log / Timer / Coach) with v2 set-row redesign, science-based circular rest timer, RPE info tooltip, exercise history links, and graceful video fallback.

## What Was Done

### Task 1: Rest Tier Lookup + Tab/Timer Components (cb5b180)

Created the foundational components for the tabbed workout experience:

- **restTierLookup.ts**: Pure function classifying exercises into three rest tiers (compound_heavy=180s, compound_medium=120s, isolation=75s) based on category, movement_pattern, muscle_group_primary, and equipment_required fields.
- **sessionStore.ts**: Extended with `useSessionUiStore` zustand store for tab state persistence across tab switches.
- **TabBar.tsx**: Three-button sticky tab bar (Log/Timer/Coach) with teal active border using v2 theme tokens.
- **CircularTimer.tsx**: SVG circular countdown (radius 54, strokeWidth 5) with color transitions: teal (normal) -> orange (<=30s) -> red (<=10s). Uses CSS variables for theme-aware colors.
- **NextSetPreview.tsx**: Card showing next exercise name, set number, target reps/weight below the timer.
- **TimerTab.tsx**: Composes CircularTimer + preset buttons (1m/1.5m/2m/2.5m/3m) + Pause/Skip controls + NextSetPreview.

### Task 2: Set Row Redesign + Exercise Card V2 + Page Rewrite (ad1a61d)

Rebuilt the entire Active Workout page addressing all 5 of Pablo's UX complaints:

- **SetInputRow.tsx**: Inline grid layout (24px # | 1fr weight | 1fr reps | 32px check) with teal left border for next set, opacity-50 + line-through for completed sets, hidden number spinners.
- **RpeInput.tsx**: Segmented control for RPE values [6, 7, 7.5, 8, 8.5, 9, 9.5, 10] with Info icon tooltip explaining "Rate of Perceived Exertion" scale. Uses lucide-react Info icon.
- **ExerciseCardV2.tsx**: Accordion card with collapsed/expanded states, exercise history Clock icon linking to `/exercises?highlight=id`, graceful video handling (hidden when null, img onError hides broken), column headers, SetInputRow per set, dashed "+ Add set" button.
- **LogTab.tsx**: Container mapping workout_exercises to ExerciseCardV2 with single-open accordion and "+ Add exercise" button.
- **ActiveWorkout.tsx**: Complete rewrite with three-tab layout using `display: none`/`display: block` pattern (not conditional rendering) to preserve timer and coach state. Header with back arrow, session name (Bitter font), elapsed timer, Finish button (redMuted). Progress bar showing doneSets/totalSets with teal fill. Timer auto-switches to Timer tab on set completion with science-based rest duration.

## Pablo's 5 UX Issues Addressed

1. **Video not available**: Hidden entirely when video_url is null; img onError handler hides broken URLs
2. **Reps input confusing**: Single inline row with direct-type number inputs, no duplication
3. **RPE needs explanation**: Info icon with tooltip explaining 7=3 more reps, 8=2 more, etc.
4. **Rest timer science-based**: Auto-set by exercise classification (180s/120s/75s)
5. **Exercise history link**: Clock icon per exercise card navigating to exercise library

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

| Stub | File | Reason |
|------|------|--------|
| Coach tab placeholder | ActiveWorkout.tsx:236 | "Coach chat coming soon..." - intentional, Plan 03 populates this |
| "+ Add set" button no-op | ExerciseCardV2.tsx | Button renders but has no onClick handler - needs mutation to create extra sets |
| "+ Add exercise" button no-op | LogTab.tsx | Button renders but has no onClick handler - needs exercise search/picker |
| RPE update after check | ExerciseCardV2.tsx:handleRpeChange | RPE captured via initial logSet call with rpe=0, then not updated separately - needs rpe-update mutation |

## Self-Check: PASSED

- All 11 files verified present on disk
- Commits cb5b180 and ad1a61d verified in git log
- TypeScript compiles cleanly (only pre-existing vitest/globals type definition warning)
