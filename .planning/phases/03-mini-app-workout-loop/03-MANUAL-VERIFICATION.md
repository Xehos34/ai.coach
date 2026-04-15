# Phase 3 — Manual Verification

> Run these checks on a real Android or iOS device via the Telegram app. Each has a pass/fail checkbox and a notes field.

## Prerequisites

- [ ] `scripts/deploy-phase-3.sh` executed successfully
- [ ] n8n deployment steps from `03-07-DEPLOYMENT.md` executed (phase3-set-log-handler, phase3-coach-swap-handler activated)
- [ ] Test user has an active `workout_programs` row and at least one `scheduled` workout_session for today
- [ ] BotFather Menu Button set to Cloudflare Pages deployment URL

---

## Test 1: Mini App cold start + auth (TGMA-01)

1. Open Telegram, navigate to the FitCoach bot chat
2. Tap the Menu Button to open the Mini App
3. Observe the loading state, then the Dashboard

**Expected:** Dashboard renders within 5 seconds. Greeting shows user's first name ("Hi Pablo"). No "Authentication failed" error.

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Test 2: Dashboard — today card (TGMA-02, WKCO-01)

1. On the Dashboard, verify the Today card shows:
   - Day name (e.g., "Day 1: Push")
   - Exercise count (e.g., "3 exercises")
   - Estimated duration (e.g., "~33 min")
   - START button

**Expected:** Today card matches the scheduled session for today. Week/streak info shown below.

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Test 3: ActiveWorkout — exercise card + video (WKCO-01, WKCO-03)

1. Tap START on the Dashboard
2. Confirm the first exercise card appears with:
   - Exercise name
   - YouTube video embed (tap to play)
   - Form cues
   - Set targets (reps, weight)
   - Weight/Reps steppers
   - RPE buttons (6-10)
3. Tap the video embed — confirm it loads/plays

**Expected:** Exercise card renders fully. Video iframe loads after tap (lite-youtube-embed). "Exercise 1 / N" header visible.

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Test 4: Set logging + rest timer (WKCO-03, WKCO-05, WKCO-06)

1. On the ActiveWorkout page, adjust weight/reps if needed
2. Tap an RPE button (e.g., 8) to log a set
3. Observe the Rest Timer sheet slide up from bottom

**Expected:** Set is logged (row created in `workout_sets`). Rest Timer Sheet shows countdown (e.g., "1:30 remaining"). "+30s" and "Skip rest" buttons visible.

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Test 5: Auto-progression pre-fill (WKCO-05)

1. After completing a set, observe the weight pre-fill for the next set
2. Compare with `get_recommended_weight` RPC output for the exercise

**Expected:** Weight stepper shows the recommended weight (based on previous session performance), not just the target_weight_kg.

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Test 6: Finish workout + PR detection (WKCO-03, WKCO-07)

1. Complete all sets for all exercises (or tap "Finish workout" early)
2. Tap "Finish workout" button in the footer
3. Confirm the "Finish workout?" dialog appears
4. Tap "Finish" to confirm
5. Observe redirect to History page

**Expected:** Redirected to `/history`. Session row shows with duration and set count. If a new PR was set, the PR badge is visible on the history row.

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Test 7: Exercise Library search (TGMA-03)

1. Navigate to the Exercises tab (bottom nav)
2. Type a search query (e.g., "bench press")
3. Observe results appearing
4. Tap a result to open the detail sheet

**Expected:** Search returns relevant exercises via `hybrid_exercise_search` RPC. Detail sheet shows exercise info (name, muscle group, equipment, form cues, video).

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Test 8: History + session detail (TGMA-05)

1. Navigate to the History tab (bottom nav)
2. Verify completed sessions are listed (most recent first)
3. Tap a session row to open the session detail page

**Expected:** History shows completed sessions with week/day, set count, duration, and PR badges. Session detail page shows per-exercise breakdown.

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Test 9: Telegram push notification for rest timer (WKCO-06)

1. Start an ActiveWorkout and log a set (triggers rest timer)
2. Lock the phone / switch away from Telegram
3. Wait for the rest timer to expire (~90 seconds)

**Expected:** Telegram push notification arrives within +/- 5 seconds of timer expiry. Notification text mentions rest is complete. Requires `pg_cron` dispatcher + `telegram-notify` Edge Function to be deployed and active.

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Test 10: disableVerticalSwipes in ActiveWorkout (TGMA-04)

1. Open the ActiveWorkout page
2. Try to swipe down from the top of the Mini App to close it

**Expected:** Swipe-down does NOT close the Mini App (disableVerticalSwipes is active). Navigate back to Dashboard — swipe-down should close the Mini App (enableVerticalSwipes ran on unmount).

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Test 11: Natural-language set logging via bot DM (WKCO-04)

1. During an active workout session, switch to the FitCoach bot chat
2. Send a natural-language message: "100kg x 8 @8"
3. Observe the bot reply

**Expected:** Bot replies with a silent confirmation (e.g., "Logged: 100 kg x 8 @ RPE 8"). A `workout_sets` row is created in the DB. Requires `phase3-set-log-handler` n8n workflow to be active.

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Test 12: Coach-mediated exercise swap via bot DM (WKCO-02)

1. During an active workout session, switch to the FitCoach bot chat
2. Send: "swap to dumbbell press"
3. Observe the bot reply
4. Switch back to the Mini App ActiveWorkout page

**Expected:** Bot replies with substitute exercise name. Mini App re-fetches the session within 5 seconds (Supabase Realtime push). Exercise card updates to show the swapped exercise. Requires `phase3-coach-swap-handler` n8n workflow + Supabase Realtime channel in ActiveWorkout.

- [ ] **Pass** / [ ] **Fail**
- Notes: ___

---

## Requirement Coverage

| Requirement | Test(s) | Description |
|-------------|---------|-------------|
| WKCO-01 | 2, 3 | Exercise video + workout display |
| WKCO-02 | 12 | Coach-mediated exercise swap |
| WKCO-03 | 3, 4, 6 | Set logging + workout flow |
| WKCO-04 | 11 | Natural-language set logging |
| WKCO-05 | 4, 5 | Auto-progression |
| WKCO-06 | 4, 9 | Rest timer + push notification |
| WKCO-07 | 6 | PR detection |
| TGMA-01 | 1 | Mini App auth + cold start |
| TGMA-02 | 2 | Dashboard |
| TGMA-03 | 7 | Exercise library |
| TGMA-04 | 10 | Vertical swipe protection |
| TGMA-05 | 8 | History + session detail |

All 12 phase requirements are covered by at least one manual test.
