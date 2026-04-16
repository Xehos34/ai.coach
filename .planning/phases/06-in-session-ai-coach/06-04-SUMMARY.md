---
phase: 06-in-session-ai-coach
plan: 04
subsystem: testing-deployment
tags: [vitest, edge-function-deploy, cloudflare-pages, test-aggregator]
dependency_graph:
  requires: [coach-chat-edge-function, tabbed-active-workout, coach-tab-ui]
  provides: [phase6-test-suite, deployed-coach-chat, deployed-mini-app]
  affects: [mini-app/src/pages/ActiveWorkout.test.tsx, scripts/test-phase6.sh]
tech_stack:
  added: []
  patterns: [component-mock-for-zustand-isolation, pure-function-unit-tests]
key_files:
  created:
    - scripts/test-phase6.sh
  modified:
    - mini-app/src/pages/ActiveWorkout.test.tsx
decisions:
  - "Mock CoachTab component entirely rather than mocking zustand getState + scrollIntoView separately -- cleaner test isolation"
  - "Deploy edge functions via SCP to self-hosted Supabase volumes (no supabase CLI for self-hosted)"
  - "Deploy mini-app to Cloudflare Pages from worktree dist"
metrics:
  duration: 9 min
  completed: 2026-04-16
  tasks_completed: 1
  tasks_total: 2
  files_created: 1
  files_modified: 1
---

# Phase 6 Plan 04: Testing + Deployment Summary

Updated ActiveWorkout tests for the v2 three-tab layout, deployed coach-chat Edge Function to self-hosted Supabase, and deployed mini-app to Cloudflare Pages. Task 2 (human verification) pending.

## What Was Built

### Task 1: Update tests + deploy Edge Function (600bd7a)

**ActiveWorkout.test.tsx** - Complete rewrite covering the redesigned page:
- **Tab rendering**: Verifies Log, Timer, Coach tab buttons present
- **Default tab is Log**: Exercise content visible, Coach tab in display:none container
- **Set row structure**: Weight/reps inputs with placeholder text, check buttons present
- **Exercise card accordion**: Both exercise names and "0/3 sets" counts rendered
- **RPE info tooltip**: Check button triggers RPE display, Info icon opens tooltip with "Rate of Perceived Exertion"
- **Vertical swipe protection**: disableVerticalSwipes on mount, enableVerticalSwipes on unmount
- **Coach tab placeholder**: "Ask your coach..." input present

**restTierLookup pure function tests** (5 cases):
- compound barbell squat -> compound_heavy (180s)
- compound dumbbell pull -> compound_medium (120s)
- isolation dumbbell biceps -> isolation (75s)
- compound barbell hinge hamstrings -> compound_heavy (180s)
- non-compound defaults to isolation (75s)

**scripts/test-phase6.sh** - Test aggregator running vitest, tsc --noEmit, and deno check.

**Deployments completed:**
- coach-chat Edge Function deployed to self-hosted Supabase via SCP (verified: OPTIONS returns 200, POST without auth returns 401)
- _shared/llm/streaming.ts helper deployed alongside
- Mini-app deployed to Cloudflare Pages (https://c0ba8089.fitcoach-miniapp.pages.dev)

### Task 2: Human verification

Pending -- checkpoint reached.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] CoachTab zustand getState + scrollIntoView error in jsdom**
- **Found during:** Task 1 test execution
- **Issue:** CoachTab component uses `useCoachStore.getState()` and `ref.scrollIntoView()` which are not available in jsdom
- **Fix:** Mocked CoachTab component entirely (renders input placeholder for testing)
- **Files modified:** mini-app/src/pages/ActiveWorkout.test.tsx
- **Commit:** 600bd7a

## Known Stubs

None -- all data paths are wired to real sources.

## Self-Check: PASSED
