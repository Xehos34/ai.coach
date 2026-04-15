---
phase: 03-mini-app-workout-loop
plan: 03
subsystem: ui
tags: [react, vite, telegram-mini-app, supabase, tailwind, vitest]

requires:
  - phase: 03-mini-app-workout-loop
    provides: "Plan 03-01 Phase 3 test runners and pin guard"
  - phase: 03-mini-app-workout-loop
    provides: "Plan 03-02 validate-telegram and server-side workout contracts"
provides:
  - "Pinned React 18 + Vite 5 Telegram Mini App workspace"
  - "Telegram initData to Supabase JWT auth bootstrap"
  - "ThemeBridge CSS variable mapping and dark-mode luminance detection"
  - "Bottom tab shell and four placeholder routes"
  - "Vitest jsdom scaffold tests"
affects: [mini-app, dashboard, active-workout, exercise-library, workout-history]

tech-stack:
  added:
    - "@telegram-apps/sdk-react@2.0.25"
    - "react@18.3.1"
    - "vite@5.4.x"
    - "tailwindcss@3.4.x"
    - "@tanstack/react-query@5.x"
    - "@supabase/supabase-js@2.x"
  patterns:
    - "Bootstrap awaits Telegram auth before rendering the React app"
    - "Telegram themeParams are bridged into shadcn-compatible CSS variables"

key-files:
  created:
    - mini-app/package.json
    - mini-app/package-lock.json
    - mini-app/vite.config.ts
    - mini-app/tsconfig.json
    - mini-app/tailwind.config.ts
    - mini-app/postcss.config.js
    - mini-app/index.html
    - mini-app/.env.example
    - mini-app/.gitignore
    - mini-app/src/main.tsx
    - mini-app/src/App.tsx
    - mini-app/src/lib/supabase.ts
    - mini-app/src/lib/telegram.ts
    - mini-app/src/lib/auth.ts
    - mini-app/src/lib/queryClient.ts
    - mini-app/src/components/ThemeBridge.tsx
    - mini-app/src/components/BottomTabs.tsx
    - mini-app/src/pages/Dashboard.tsx
    - mini-app/src/pages/ExerciseLibrary.tsx
    - mini-app/src/pages/ActiveWorkout.tsx
    - mini-app/src/pages/WorkoutHistory.tsx
    - mini-app/src/types/dto.ts
    - mini-app/src/styles/globals.css
    - mini-app/vitest.config.ts
    - mini-app/src/test/setup.ts
    - mini-app/src/lib/auth.test.ts
    - mini-app/src/components/ThemeBridge.test.tsx
    - mini-app/src/vite-env.d.ts
  modified:
    - scripts/test-phase3-quick.sh

key-decisions:
  - "Vitest runs with `--pool=forks` to avoid the default worker hang observed on this Windows environment."
  - "The Phase 3 quick runner uses Windows npm when invoked from /mnt/c-backed bash, avoiding Rollup optional dependency mismatches."

patterns-established:
  - "Mini App source must not reference service_role or SUPABASE_SERVICE_ROLE anywhere under src."
  - "Route placeholders compile now; feature pages fill content in Wave 2 without changing the shell contract."

requirements-completed:
  - TGMA-01

duration: 35 min
completed: 2026-04-10
---

# Phase 03 Plan 03: Mini App Scaffold Summary

**Pinned Telegram Mini App workspace with Supabase auth bootstrap, theme bridge, bottom tabs, and route placeholders**

## Performance

- **Duration:** 35 min
- **Started:** 2026-04-10T14:28:00Z
- **Completed:** 2026-04-10T15:03:00Z
- **Tasks:** 2 completed
- **Files modified:** 29

## Accomplishments

- Created the `mini-app/` React 18 + Vite 5 workspace with locked dependency pins enforced by `scripts/test-phase3-pins.sh`.
- Wired Telegram `retrieveLaunchParams()` through `validate-telegram` and Supabase `setSession()` before app render.
- Added `ThemeBridge` with the W3C luminance algorithm and CSS variable mapping for Telegram themes.
- Added the bottom tab shell and four placeholder pages for Dashboard, Exercise Library, Active Workout, and Workout History.
- Added Vitest + jsdom setup, auth bootstrap tests, ThemeBridge tests, and DTO placeholders for downstream page plans.

## Task Commits

Implementation was committed as a single coupled scaffold commit:

1. **Task 1 + Task 2: Mini App workspace, auth shell, ThemeBridge, router, and tests** - `069e05d` (feat)

## Files Created/Modified

- `mini-app/package.json` - Exact React/Vite/Tailwind/Telegram SDK pins and scripts.
- `mini-app/package-lock.json` - Locked install output for reproducible Mini App builds.
- `mini-app/vite.config.ts` - React plugin, `@` alias, ES2020 build, strict port 5173.
- `mini-app/tsconfig.json` - Strict Vite/React TypeScript settings and path alias.
- `mini-app/tailwind.config.ts` - Tailwind v3 config using Telegram/shadcn CSS variables.
- `mini-app/src/styles/globals.css` - Telegram theme variable bridge defaults and brand tokens.
- `mini-app/src/main.tsx` - Awaited Telegram auth bootstrap and app mount.
- `mini-app/src/App.tsx` - QueryClientProvider, ThemeBridge, BrowserRouter, and four routes.
- `mini-app/src/lib/auth.ts` - `validate-telegram` POST and Supabase session installation.
- `mini-app/src/lib/supabase.ts` - Anon Supabase client only.
- `mini-app/src/components/ThemeBridge.tsx` - Theme signal handling and `.dark` toggling.
- `mini-app/src/components/BottomTabs.tsx` - Fixed 56px tab shell.
- `mini-app/src/lib/auth.test.ts` - Two validate-telegram contract tests.
- `mini-app/src/components/ThemeBridge.test.tsx` - Three luminance tests.
- `scripts/test-phase3-quick.sh` - Uses Windows npm from `/mnt/c` bash to avoid Rollup optional dependency mismatch.

## Decisions Made

- Added `mini-app/.gitignore` immediately so `node_modules/`, `dist/`, and `*.tsbuildinfo` remain local verification artifacts.
- Kept page content as simple placeholders because feature content belongs to Wave 2 plans.
- Used direct route placeholders rather than adding shadcn components early; Wave 2 owns component generation and page styling.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added Vite and Telegram global type declarations**
- **Found during:** Task 2 build verification
- **Issue:** TypeScript did not know `import.meta.env` or `window.Telegram`.
- **Fix:** Added `mini-app/src/vite-env.d.ts`.
- **Files modified:** `mini-app/src/vite-env.d.ts`
- **Verification:** `npm.cmd run build` passed.
- **Committed in:** `069e05d`

**2. [Rule 3 - Blocking] Made Phase 3 quick runner Windows-aware**
- **Found during:** Full-suite verification from bash
- **Issue:** Bash selected Linux npm on a Windows-installed `node_modules`, causing Rollup to look for `@rollup/rollup-linux-x64-gnu`.
- **Fix:** `scripts/test-phase3-quick.sh` now uses Windows `npm.cmd` when invoked from `/mnt/c`.
- **Files modified:** `scripts/test-phase3-quick.sh`
- **Verification:** `bash scripts/test-phase3-quick.sh` and `bash scripts/test-phase3-full.sh` passed.
- **Committed in:** `069e05d`

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** Both were environment/type blockers required for the planned verification commands.

## Issues Encountered

- `npm run test -- --run` through PowerShell’s default `npm` shim hung without output. `npm.cmd run test -- --run` completes reliably; the test script itself also completes reliably once run through the Windows npm path.

## User Setup Required

Cloudflare Pages:

- Project root: repository root
- Build command: `cd mini-app && npm ci && npm run build`
- Output directory: `mini-app/dist`
- Environment variables:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

Telegram BotFather:

- Configure the Mini App URL after Cloudflare Pages deploys.
- Use `/setmenubutton` and `/newapp` so the bot menu button opens the Cloudflare Pages URL.

## Verification

- `npm.cmd run test -- --run` - passed, 2 files and 5 tests.
- `npm.cmd run build` - passed and produced `mini-app/dist/`.
- `bash scripts/test-phase3-pins.sh` - passed.
- `bash scripts/test-phase3-quick.sh` - passed.
- `bash scripts/test-phase3-full.sh` - passed with expected `DATABASE_URL` skips and n8n pending messages.
- `rg "service_role|SUPABASE_SERVICE_ROLE" mini-app/src` - no matches.

## Next Phase Readiness

Wave 2 page plans can now fill in Dashboard, Active Workout, Exercise Library, and Workout History against the compiled shell, auth, theme, query client, and route structure.

---
*Phase: 03-mini-app-workout-loop*
*Completed: 2026-04-10*
