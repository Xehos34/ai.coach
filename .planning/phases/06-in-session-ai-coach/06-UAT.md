---
status: complete
phase: 06-in-session-ai-coach
source:
  - 06-01-SUMMARY.md
  - 06-02-SUMMARY.md
  - 06-03-SUMMARY.md
  - 06-04-SUMMARY.md
started: 2026-04-16T00:00:00Z
updated: 2026-04-16T00:00:00Z
deployed_url: https://c0ba8089.fitcoach-miniapp.pages.dev
probe_specs:
  - mini-app/e2e/phase6-probe.spec.ts
  - mini-app/e2e/phase6-coach-probe.spec.ts
---

## Current Test

status: session complete — proceed to gap closure

## Tests

### 1. Cold Start Smoke Test
expected: Open deployed Mini App (Telegram). Reach Active Workout page for a session without crash or blank screen.
result: pass

### 2. Three-Tab Layout
expected: Active Workout page shows sticky tab bar at top with three buttons — Log, Timer, Coach. Active tab has teal underline/border.
result: issue
reported: "log/Timer/Coach kinda collaps when I scroll down" — tab bar clipped/overlapped by exercise cards when scrolling; tab labels become barely visible. Clean at top of page; breaks on scroll.
severity: minor

### 3. Log Tab is Default + Set Row Redesign
expected: Log tab is selected by default. Each exercise card shows set rows with inline layout — set number, weight input, reps input, and a check button. No up/down spinner arrows on inputs. Direct-type numbers work.
result: issue
reported: |
  Three problems:
  (a) Weight and reps should be prefilled from the program's target — they come up blank.
  (b) Once a set is checked done, you can't untick it to fix a mistake.
  (c) UX question: after checking a set, flow should auto-move to a rest timer (or show inline rest timer under the set). Separate Timer tab may be unnecessary.
severity: major

### 4. Exercise Accordion
expected: Tapping an exercise card toggles expand/collapse. Only one card open at a time. Collapsed cards still show name and "N/M sets" count.
result: pass

### 5. Video Graceful Fallback
expected: Exercises without a video (video_url is null) show no video area at all — no broken thumbnail or empty box. Exercises with a valid video show it; broken URLs are hidden.
result: pass
note: "No exercises have video URLs yet — confirmed no placeholders/broken images shown. Positive-case (valid video renders) not testable until video_url values are populated."

### 6. Exercise History Link
expected: Each exercise card shows a Clock icon. Tapping it navigates to the exercise library page with that exercise highlighted.
result: issue
reported: |
  User clarification: the clock icon is misused. Two problems:
  (a) Current behavior: clock icon navigates to exercise library. This misleads — a clock should be a timer, not a history link.
  (b) UX redesign request: remove the clock-as-history-link entirely (or repurpose for timed exercises like planks). Instead, integrate the rest timer INLINE on the Log page — after ticking a set, a countdown pops up in place, then flows smoothly to the next set. No tab switch. Pattern should be: train > fill data > tick > inline rest clock > next set > ...
severity: major
note: "This overlaps with Test 3c (separate Timer tab may be unnecessary) — same root UX concern from Pablo. Likely consolidates: kill Timer tab, inline rest countdown in Log flow."

### 7. RPE Info Tooltip
expected: After checking a set, RPE segmented control appears (6, 7, 7.5, 8, 8.5, 9, 9.5, 10). Tapping the Info icon opens a tooltip explaining "Rate of Perceived Exertion" (e.g. 7=3 more reps, 8=2 more).
result: issue
reported: "I don't see any RPE" — RPE segmented control not appearing after set check. Either not rendered, rendered in wrong place, or gated on a condition.
severity: major

### 8. Science-Based Rest Timer Auto-Switch
expected: After checking off a set, the app auto-switches to the Timer tab. Countdown starts at the science-based duration for that exercise tier — compound heavy (squat, bench) ≈180s, compound medium (dumbbell rows) ≈120s, isolation (curls) ≈75s.
result: skipped
reason: "Superseded by Test 3c / Test 6 consolidation. User's redesign intent: kill the Timer tab entirely, inline rest countdown in Log flow after each set. Retest once rest-inline redesign is shipped."

### 9. Circular Timer Color Transitions
expected: Circular countdown is teal during most of the timer, turns orange when ≤30s remain, and turns red when ≤10s remain.
result: skipped
reason: "Depends on Timer tab that is slated for removal (see Test 3c/6). Color transitions should carry over to the inline rest countdown — retest post-redesign."

### 10. Timer Preset Buttons + Controls
expected: Timer tab shows preset buttons 1m / 1.5m / 2m / 2.5m / 3m, plus Pause and Skip controls. Presets reset the countdown; Pause halts it; Skip ends it.
result: skipped
reason: "Depends on Timer tab that is slated for removal (see Test 3c/6). Preset/Pause/Skip controls should be reconsidered for the inline rest surface — retest post-redesign."

### 11. Coach Tab Renders with Quick-Action Chips
expected: Tapping Coach tab shows chat input at bottom ("Ask your coach...") and four chip buttons — "Adjust my weight", "Form check tip", "Am I recovered enough?", "Swap this exercise".
result: pass
note: "Playwright probe (phase6-coach-probe.spec.ts T11): chat input visible, all 4 chip buttons present with exact labels."

### 12. Coach Streaming Chat
expected: Type a free-text question (e.g. "how's my form?") and send. A response streams in character-by-character (typing dots animation first, then text). Response is relevant to coaching, not a generic chatbot reply.
result: not-testable-in-harness
reason: "SSE streaming requires the live coach-chat Edge Function connected to OpenRouter. Mock harness can serve a static SSE payload (T14 uses this) but cannot validate real model behavior, token-by-token animation smoothness, or coaching relevance. Must be validated on the deployed Mini App (via Telegram) against the live Edge Function."

### 13. Quick-Action Chip Injects Exercise Context
expected: Tap "Form check tip" chip. Coach response should reference the current exercise by name and (if a set was logged) the last weight/reps/RPE.
result: issue
reported: |
  CONFIRMED via Playwright probe. Chip click fires POST /functions/v1/coach-chat. The `context` object IS correctly built — body.context.currentSession.exercises[0].name = "Barbell Bench Press" (so exercise context injection works). BUT body.messages is an EMPTY ARRAY — the user's prompt built from buildChipPrompt() never makes it into the request.
  ROOT CAUSE (likely): useCoachChat.ts lines 36-61 — store.addMessage(userMsg) is called, then `allMessages = [...store.messages]` is read. Zustand state updates are batched/async within React render cycles, so reading store.messages right after addMessage returns a stale snapshot before the new message lands. Result: messages=[] is posted, even though the user sees the user bubble in the UI.
  FIX: either read state differently (e.g. `const nextMessages = [...store.messages, userMsg]` built locally), or await a microtask after addMessage. Easiest: construct the array from local variables instead of re-reading the store.
severity: major
test: 13
artifacts: [mini-app/src/features/coach/useCoachChat.ts:36-78]

### 14. Chat Persists Across Tab Switches
expected: Send a coach message. Switch to Log tab, then back to Coach tab. Previous messages are still visible (not cleared).
result: pass
note: "Playwright probe (T14 partial): sent chip-driven message → mocked SSE response appears ('Hey Pablo') → switched Log→Coach→back → message still visible. Zustand store scoped by sessionId preserves state across unmount/remount within the same session."

### 15. Chat Resets on New Session
expected: Finish or leave this session and start a different workout session. Opening Coach tab shows an empty chat (no messages from previous session).
result: not-testable-in-harness
reason: "Single-session mock harness doesn't provide a distinct second session with its own ID to trigger the `storeSessionId !== sessionId` reset branch (CoachTab.tsx:56-60). Code path exists and is correct-looking; needs live multi-session test on deployed Mini App."

### 16. Progress Bar Reflects Completion
expected: Top of page shows progress bar that fills with teal as sets are completed. Shows "X/Y sets" text.
result: issue
reported: |
  CONFIRMED via Playwright probe with instrumented route handler.
  DISCRIMINATOR RESULT: POST /rest/v1/workout_sets fires successfully (count: 1, body: {workout_exercise_id:"we-1", weight_kg:100, reps:8, rpe:0, completed:true}). Server returns 201 with the new set object. But progress bar stays at "0/3 sets" — did NOT update to "1/3".
  THIS IS A SEPARATE BUG from Test 7 (RPE). The mutation succeeds; the UI just doesn't re-read or re-derive the progress count.
  LIKELY CAUSE: React Query refetch not invalidating the sessions query, OR the derived `completedSetsCount` is computed from stale data, OR optimistic update path is missing and we wait for refetch that never comes.
  Also noteworthy: body shows rpe:0 — the set is persisted with RPE=0 immediately at check-time. This creates a semantic ambiguity (rpe=0 vs rpe=null) that bleeds into Test 7 fix options; the T7 gap calls out the need to pick one canonical sentinel end-to-end.
severity: major
test: 16
artifacts: [mini-app/src/pages/ActiveWorkout.tsx (progress computation), mini-app/src/hooks/useLogSet.ts or equivalent mutation handler]
missing: [progress-count-invalidation, optimistic-progress-update]

### 17. Finish Button
expected: Header shows a "Finish" button with muted-red styling. Tapping it ends the session and navigates away from Active Workout.
result: issue
reported: |
  CONFIRMED via Playwright probe. Finish button exists and is clickable (count: 1). After click:
  - URL unchanged: http://localhost:4173/workout/sess-e2e-1 both before and after
  - No confirm dialog fired (page.once('dialog') handler never triggered)
  - No navigation occurred
  Either the click handler is silently failing (promise rejection swallowed), OR the finalize_workout_session RPC response isn't triggering navigation, OR the navigation is conditional on state that didn't flip.
  NOTE: mock for rpc/finalize_workout_session returns [{session_id, new_prs_count: 1, new_pr_exercise_ids: ['ex-1']}] successfully, so the RPC itself isn't the blocker.
  LIKELY: the Finish flow expects a confirm modal/sheet that isn't rendering, OR the navigate() call is inside a `.then` that's being swallowed.
severity: major
test: 17
artifacts: [mini-app/src/pages/ActiveWorkout.tsx (Finish handler)]
missing: [finish-flow-verification, post-finish-navigation]

## Summary

total: 17
passed: 5   # tests 1, 4, 5, 11, 14
issues: 7   # tests 2, 3 (3 sub-issues), 6, 7, 13, 16, 17
skipped: 3  # tests 8, 9, 10 (Timer tab slated for removal)
not_testable_in_harness: 2  # tests 12, 15 (live SSE / multi-session required)
gaps: 8     # one gap per discrete fix path (T3 splits into 3a+3b; T3c+T6 merged into inline-rest-timer gap)
verification_method: "Playwright probes on deployed build (phase6-probe + phase6-coach-probe) + source code analysis + Pablo manual smoke"

## Gaps

- truth: "Sticky tab bar (Log/Timer/Coach) remains fully visible at top of viewport while user scrolls through Log tab content"
  status: failed
  reason: "User reported: log/Timer/Coach kinda collaps when I scroll down — tab bar gets clipped/overlapped by exercise cards on scroll; text becomes barely visible. Clean at top, breaks on scroll."
  severity: minor
  test: 2
  artifacts: []
  missing: []

- truth: "Weight and reps inputs are prefilled from the program's target values (target_weight, target_reps) when the set row renders"
  status: failed
  reason: |
    User-reported. Playwright probe with mock session (target_weight_kg:100, target_reps_min:8) DID show 100/8 correctly prefilled. So the code path exists and works when the data is there.
    LIKELY CAUSE: Pablo's real workout session has target_weight_kg=null or 0 on workout_exercises. Phase 2 program generation may not be writing these reliably, or legacy sessions were created before the columns were populated.
    FIX: Either (a) ensure program generator always writes non-null target_weight_kg/target_reps_min, (b) add a fallback in the UI to pull from recommendedKg (already exists in code path), or (c) add last-set-weight fallback from the user's most recent completed set of same exercise.
  severity: major
  test: 3
  artifacts: [mini-app/src/components/ActiveWorkout/ExerciseCardV2.tsx:89-108]
  missing: [program-generator-target-values-verification, get_recommended_weight-integration]

- truth: "User can untick (undo) a completed set to correct a logging mistake"
  status: failed
  reason: |
    CONFIRMED via source read: SetInputRow.tsx line 115 has `<button disabled={isDone}>` — once the set is marked done, the check button is literally disabled (HTML-level), so clicking has no effect.
    FIX: Remove the `disabled={isDone}` attribute and instead toggle behavior in handleCheck: if already done, fire an `onUncheck` callback that deletes/marks the workout_sets row as uncompleted (or removes the DB row). Needs a new mutation on the backend.
  severity: major
  test: 3
  artifacts: [mini-app/src/components/ActiveWorkout/SetInputRow.tsx:89-122]
  missing: [uncheck-set-mutation, delete-or-update-workout_sets-row-endpoint]

- truth: "Rest timer integrates into the Log flow inline — after checking a set, countdown appears without tab switch, flows into next set. Clock icon is a live timer (for timed exercises), not a navigation link."
  status: failed
  reason: "Consolidated from Test 3c + Test 6. User's intended flow: train > fill data > tick set > inline rest clock pops up > next set > ... — no tab switching mid-workout. Recommendation: remove Timer tab entirely, embed rest countdown in Log tab per-set. Repurpose clock icon for timed-hold exercises (planks, etc.) rather than as history link."
  severity: major
  test: 3,6
  artifacts: []
  missing: []

- truth: "RPE segmented control (6, 7, 7.5, 8, 8.5, 9, 9.5, 10) with Info tooltip appears for user to log perceived exertion after a set is completed"
  status: failed
  reason: |
    Playwright probe confirmed: after clicking check button, zero RPE buttons render.
    ROOT CAUSE: SetInputRow uses local useState(false) for showRpe, initialized false. handleCheck flips it to true locally. But the parent's key for that row is dbSet.id (once logged) vs planned-{i} (before). After onLogSet triggers refetch + new workout_sets array returns with the new DB id, the key changes from 'planned-0' to 'set-e2e-1' → React unmounts+remounts SetInputRow → showRpe resets to false BEFORE the user can see it.
    FIX OPTIONS:
    (a) Lift showRpe state to ExerciseCardV2 keyed by setIndex, or
    (b) Keep SetInputRow mounted by stable key (e.g. always use `set-${index}` not the db id).
    (Option (c) — "show RPE when isDone && rpe === null" — is broken: T16 probe shows POST /workout_sets persists rpe:0, not null, so that condition would never be true. Do not pick option (c).)
    ADDITIONAL CLEANUP REQUIRED: the set is persisted with rpe=0 at check-time. Decide null-vs-0 semantics end-to-end — either stop writing rpe:0 (omit the field, let DB column default to NULL) or treat 0 as sentinel throughout. Current mixed state is a footgun for downstream queries.
  severity: blocker
  test: 7
  artifacts: [mini-app/src/components/ActiveWorkout/SetInputRow.tsx:29, mini-app/src/components/ActiveWorkout/ExerciseCardV2.tsx:76-108]
  missing: [persistent-rpe-state, rpe-update-mutation]

- truth: "Quick-action chips inject user prompt (with exercise context) into the coach-chat request body so the LLM receives what the user asked"
  status: failed
  reason: |
    CONFIRMED via Playwright probe (phase6-coach-probe.spec.ts T13). Chip click correctly fires POST /functions/v1/coach-chat with the `context` bundle (currentSession.exercises[0].name = "Barbell Bench Press" is present), BUT body.messages = [] — the user prompt built by buildChipPrompt() is missing.
    ROOT CAUSE: useCoachChat.ts:24 captures `const store = useCoachStore.getState()` — this is a SNAPSHOT of the state at that moment. Calling `store.addMessage(userMsg)` creates a new state internally (zustand `set` is synchronous), but the local `store` variable still holds the pre-update reference. When line ~42 reads `[...store.messages]`, it reads the OLD array. UI shows the user bubble (because render reads fresh state via the hook selector) but the fetch body sees the stale snapshot.
    FIX: build the messages array from local values rather than re-reading the captured snapshot. One-liner:
      const allMessages = [...store.messages, userMsg].map((m) => ({ role: m.role, content: m.content }));
    (Do NOT add microtask awaits or refactor the store — the bug is snapshot capture, not async timing.)
  severity: major
  test: 13
  artifacts: [mini-app/src/features/coach/useCoachChat.ts:36-78]
  missing: [coach-chat-user-message-included-in-request]

- truth: "Progress bar at top of ActiveWorkout reflects completed-set count (e.g. '1/3 sets' after one set is checked) — derived from live workout_sets data and updates after each logSet mutation"
  status: failed
  reason: |
    CONFIRMED via Playwright probe (phase6-coach-probe.spec.ts T16) with instrumented route handler:
    - POST /rest/v1/workout_sets fires (count: 1)
    - Request body correct: {workout_exercise_id:"we-1", weight_kg:100, reps:8, rpe:0, completed:true}
    - Server mock returns 201 with the new set object
    - progress bar text UNCHANGED: "0/3 sets" both before and after check
    DISCRIMINATOR: this confirms it is a SEPARATE bug from Test 7 — the mutation succeeds, just the UI derived state doesn't reflect it.
    LIKELY CAUSE: React Query mutation doesn't invalidateQueries for the session query, OR the progress derivation uses the pre-refetch snapshot, OR optimistic update is missing so the UI waits for a refetch that never triggers.
    FIX PATH: locate the logSet mutation handler (likely mini-app/src/hooks/useLogSet.ts or inline in useSessionActions), add `queryClient.invalidateQueries(['session', sessionId])` on success, OR add an optimistic update that merges the new set into the cached session payload.
  severity: major
  test: 16
  artifacts: [mini-app/src/pages/ActiveWorkout.tsx, mini-app/src/hooks/useLogSet.ts (or equivalent)]
  missing: [session-query-invalidation-after-log-set, or-optimistic-set-count-update]

- truth: "Finish button ends the workout session (calls finalize RPC) and navigates the user away from the ActiveWorkout page to a summary or dashboard"
  status: failed
  reason: |
    CONFIRMED via Playwright probe (phase6-coach-probe.spec.ts T17):
    - Finish button is present and clickable (count: 1 in header)
    - On click: no `dialog` event fires (no confirm modal captured)
    - URL unchanged: /workout/sess-e2e-1 both before and after click
    - Mock for rpc/finalize_workout_session returns a valid payload, so the RPC itself is not the blocker
    LIKELY ROOT CAUSES (need source read to pin):
    (a) Finish uses a confirm modal/sheet that isn't rendering in v2 layout (overlay z-index, unmounted component)
    (b) The navigate() call is inside an async path whose promise is being rejected silently
    (c) The button is a stub / onClick not wired to anything after the v2 tab refactor
    FIX PATH: read ActiveWorkout.tsx Finish handler, verify modal/confirm renders, add error logging, ensure navigate('/summary/:id') or similar fires on success.
  severity: major
  test: 17
  artifacts: [mini-app/src/pages/ActiveWorkout.tsx (Finish header button + handler)]
  missing: [finish-click-handler-wiring, post-finalize-navigation]
