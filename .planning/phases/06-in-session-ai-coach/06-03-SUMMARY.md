---
phase: 06-in-session-ai-coach
plan: 03
subsystem: coach-chat-ui
tags: [streaming-chat, zustand, quick-action-chips, context-bundle, sse-consumer]
dependency_graph:
  requires: [coach-chat-edge-function, tabbed-active-workout, streaming-helper]
  provides: [coach-tab-ui, coach-data-layer, chip-prompt-templates]
  affects: [mini-app/src/pages/ActiveWorkout.tsx]
tech_stack:
  added: []
  patterns: [fetch-readablestream-sse, zustand-chat-store, context-bundle-assembly, chip-prompt-injection]
key_files:
  created:
    - mini-app/src/features/coach/coachStore.ts
    - mini-app/src/features/coach/contextBundle.ts
    - mini-app/src/features/coach/promptTemplates.ts
    - mini-app/src/features/coach/useCoachChat.ts
    - mini-app/src/components/ActiveWorkout/ChatBubble.tsx
    - mini-app/src/components/ActiveWorkout/QuickActionChips.tsx
    - mini-app/src/components/ActiveWorkout/CoachTab.tsx
  modified:
    - mini-app/src/pages/ActiveWorkout.tsx
decisions:
  - "fetch + ReadableStream for SSE consumption (not EventSource) to support POST with auth headers"
  - "zustand store outside React tree for cross-tab persistence via display:none pattern"
  - "maybeSingle() for program and profile queries to avoid errors when no active program exists"
  - "Error messages rendered as assistant bubbles for graceful degradation"
metrics:
  duration: 4 min
  completed: 2026-04-16
  tasks_completed: 2
  tasks_total: 2
  files_created: 7
  files_modified: 1
---

# Phase 6 Plan 03: Coach Chat UI Wiring Summary

Streaming chat UI in Coach tab with zustand message store, context bundle assembly from session/DB, 4 quick-action chips with exercise context injection, and SSE consumer hook posting to coach-chat Edge Function.

## What Was Built

### Task 1: Coach Data Layer (1fe40fa)

Four feature modules under `mini-app/src/features/coach/`:

- **coachStore.ts**: Zustand store with messages array, isStreaming boolean, streamingContent string for incremental display, reset(sessionId) for session boundary. Persists across tab switches since Coach tab uses display:none.
- **contextBundle.ts**: `buildContextBundle(session, userId)` assembles CoachContext from the already-loaded session object (maps workout_exercises to concise format) plus parallel Supabase fetches for last 5 completed sessions, active program, and user profile. All queries use appropriate filters (status=completed, status=active, limit 5).
- **promptTemplates.ts**: 4 chip labels ("Adjust my weight", "Form check tip", "Am I recovered enough?", "Swap this exercise") with `buildChipPrompt(chip, exerciseContext)` injecting current exercise name, last set weight/reps/RPE, and set progress.
- **useCoachChat.ts**: Streaming hook using fetch POST to `${VITE_SUPABASE_URL}/functions/v1/coach-chat` with Bearer JWT auth. Reads response.body via getReader() + TextDecoder, parses SSE `data:` lines, extracts `choices[0].delta.content`, streams into coachStore. Handles `data: [DONE]` termination, AbortController for cancellation, and error fallback messages.

### Task 2: Coach Tab UI + ActiveWorkout Wiring (a93377d)

Three UI components and page update:

- **ChatBubble.tsx**: Coach messages left-aligned with bg-raised + "Coach" label, user messages right-aligned with bg-tealMuted. Typing indicator (3 animated bouncing dots) when isStreaming=true and content is empty. Plain text rendering (React auto-escapes, per T-06-08).
- **QuickActionChips.tsx**: Horizontal flex-wrap row of 4 pill buttons (rounded-full) from CHIP_LABELS. Disabled state with opacity-50 + pointer-events-none during streaming.
- **CoachTab.tsx**: Full chat layout with calc(100vh-180px) height, scrollable message list with auto-scroll via useEffect + ref.scrollIntoView, form-based input with "Ask your coach..." placeholder, teal send button with upward arrow SVG. Connects chip presses to buildChipPrompt then sendMessage. Resets store on session change.
- **ActiveWorkout.tsx**: Replaced "Coach chat coming soon..." placeholder with CoachTab component. Added currentExercise computation (first exercise with incomplete sets). Passes sessionId, programId, currentExercise, session, userId.

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

None - all data paths are wired to real sources (Edge Function, Supabase queries, zustand store).

## Threat Surface

T-06-08 mitigated: Coach responses rendered as plain text via React's default escaping (no dangerouslySetInnerHTML). T-06-10 accepted: chat in zustand memory only, cleared on session change.

## Self-Check: PASSED

- All 7 created files verified present on disk
- Commits 1fe40fa and a93377d verified in git log
- TypeScript compiles cleanly (only pre-existing vitest/globals type definition warning)
