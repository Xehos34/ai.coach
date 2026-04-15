---
status: testing
phase: 03-mini-app-workout-loop
source: [03-01-SUMMARY.md, 03-02-SUMMARY.md, 03-03-SUMMARY.md, 03-04-SUMMARY.md, 03-05-SUMMARY.md, 03-06-SUMMARY.md, 03-07-SUMMARY.md]
started: 2026-04-13T00:00:00Z
updated: 2026-04-13T00:00:00Z
---

## Current Test

number: 1
name: Cold Start Smoke Test
expected: |
  Kill any running server/service. Clear ephemeral state (temp DBs, caches, lock files).
  Start the Mini App from scratch (cd mini-app && npm ci && npm run build).
  Build completes without errors. Run npm run test -- --run: all tests pass.
  bash scripts/test-phase3-full.sh passes (with DATABASE_URL skips if DB is not configured).
awaiting: user response

## Tests

### 1. Cold Start Smoke Test
expected: Kill any running server/service. Clear ephemeral state. cd mini-app && npm ci && npm run build completes without errors. npm run test -- --run: all tests pass. bash scripts/test-phase3-full.sh passes (with DATABASE_URL skips if DB not configured).
result: [pending]

### 2. Version Pin Guard
expected: bash scripts/test-phase3-pins.sh passes — confirms React 18.3.x, Vite 5.4.x, Tailwind 3.4.x, @telegram-apps/sdk-react 2.0.25, Supabase 2.x, React Query 5.x, React Router 6.x are all pinned correctly.
result: [pending]

### 3. Mini App Build Output
expected: cd mini-app && npm run build produces a mini-app/dist/ directory with index.html and hashed asset files. No TypeScript errors (npx tsc --noEmit exits clean). No @theme Tailwind v4 syntax in src/components/ui/.
result: [pending]

### 4. Telegram Auth Bootstrap
expected: When the Mini App loads in Telegram, it calls validate-telegram with initData, installs a Supabase session, and the app renders (not a blank screen or auth error). Outside Telegram (dev mode), the app handles missing initData gracefully.
result: [pending]

### 5. Theme Bridge
expected: The app's colors match the user's Telegram theme. On a dark Telegram theme, the app shows a dark background. On a light theme, a light background. Switching themes in Telegram propagates to the app without a reload.
result: [pending]

### 6. Bottom Tab Navigation
expected: Four tabs visible at the bottom (Dashboard, Workout/Active, Library, History). Tapping each tab navigates to the corresponding page. Active tab is visually highlighted. Tab bar is fixed 56px height and doesn't obscure content.
result: [pending]

### 7. Dashboard — Scheduled State
expected: When a workout is scheduled for today (status=scheduled), Dashboard shows the day name, exercise count, estimated duration, and a "START ▶" button (full-width, 56px). Tapping START navigates to /workout/:sessionId.
result: [pending]

### 8. Dashboard — Rest Day State
expected: When today is a rest day, Dashboard shows a "🛌 Rest day" banner and the name of the next training day.
result: [pending]

### 9. Dashboard — Program Generating State
expected: When no program exists yet (mid-onboarding) or program is generating, Dashboard shows "Building your program…" card (no START button).
result: [pending]

### 10. Dashboard — Streak Counter
expected: Dashboard shows a streak count. After completing a session, the streak increments. After missing a scheduled training day, the streak resets to 0.
result: [pending]

### 11. Active Workout — Exercise Display
expected: /workout/:sessionId shows the current exercise name, prescribed sets × reps × weight, and form cues. A YouTube demo thumbnail/embed is shown if the exercise has a YouTube URL. Shows "Exercise N / M" in the header.
result: [pending]

### 12. Active Workout — Log a Set
expected: Adjust weight with WeightStepper (−2.5/−/+/+2.5 buttons), adjust reps with RepsStepper (−5/−/+/+5 buttons), tap an RPE button (6/7/8/9/10). The set is logged optimistically — appears in the set list immediately without waiting for server. On success, rest timer sheet opens.
result: [pending]

### 13. Rest Timer Sheet
expected: After logging a set, a bottom sheet slides up showing a countdown timer (e.g. "2:30"). Timer counts down in real time. "Skip rest" button dismisses the sheet and clears the timer. "+30s" button extends the timer by 30 seconds. Timer state survives closing and reopening the app (server-driven from expires_at).
result: [pending]

### 14. Auto-Progression Weight Prefill
expected: When navigating to the next exercise (or on first load), the WeightStepper is pre-filled with the recommended weight from get_recommended_weight(). The prefill reflects RPE-based progression (e.g., if last session RPE was ≤6, weight is higher).
result: [pending]

### 15. Finish Workout Flow
expected: Tapping "Finish workout" opens a confirmation dialog showing sets count and duration. Tapping "Keep going" dismisses the dialog. Tapping "Finish" calls finalize_workout_session(), triggers haptic feedback, and navigates to /history with PR data.
result: [pending]

### 16. PR Detection
expected: After finishing a workout where a new personal record was set, the history screen shows a PR badge (🏆 or similar) next to that session. Only genuine new PRs (strictly higher e1RM) trigger the badge.
result: [pending]

### 17. Exercise Library Search
expected: Tapping the Library tab shows a search input. Typing an exercise name (e.g., "bench press") shows matching results after ~300ms debounce. Tapping a result opens a detail sheet with the exercise description, form cues, YouTube demo (if available), and personal e1RM sparkline.
result: [pending]

### 18. Exercise Library Muscle Filter
expected: A muscle group filter (e.g., "Chest", "Back", "Legs") narrows the exercise list to exercises matching that primary muscle group. Clearing the filter shows all results.
result: [pending]

### 19. Workout History List
expected: History tab shows completed sessions in reverse chronological order. Each row shows the date, workout name/type, and exercise count. Sessions where a PR was set show a PR badge.
result: [pending]

### 20. Session Detail Drill-Down
expected: Tapping a history row navigates to /session/:sessionId showing all exercises performed, with each set's weight × reps @ RPE. A back button or gesture returns to /history.
result: [pending]

### 21. NL Set Logging via Telegram
expected: Send a message like "80kg x 8 @8" or "100 x 5 @ 7" to the Telegram bot during an active session. Bot replies silently (no notification sound) with a confirmation. The set appears in the Mini App's set list (via TanStack Query refetch). Rest timer starts.
result: [pending]

### 22. NL Set Logging — LLM Fallback
expected: Send a set log message that doesn't match the fast-path regex (e.g., "did eighty kilos for eight reps, rpe eight"). Bot parses it via LLM (EASY tier), logs correctly if parseable, or replies with a helpful error if out of bounds (e.g., weight > 500kg).
result: [pending]

### 23. Coach Swap via Telegram
expected: Send "/swap bench press" (or "/swap" + description) to the bot during an active session. Bot picks a substitute exercise for the same muscle group, updates the workout_exercises record, and the Mini App's Active Workout page refreshes automatically (Realtime subscription) to show the new exercise.
result: [pending]

### 24. Telegram Rest Timer Notification
expected: After a rest timer expires (without being skipped), the Telegram bot sends a notification message to the user saying rest is over. The telegram-notify Edge Function handles this via pg_cron dispatch.
result: [pending]

## Summary

total: 24
passed: 0
issues: 0
pending: 24
skipped: 0
blocked: 0

## Gaps

[none yet]
