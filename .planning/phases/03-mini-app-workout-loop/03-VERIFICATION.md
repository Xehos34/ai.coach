---
phase: 03-mini-app-workout-loop
verified: 2026-04-15T22:50:00Z
status: human_needed
score: 5/5 must-haves verified (automated); 5 human-verification items outstanding
overrides_applied: 0
human_verification:
  - test: "Mini App cold start + Telegram initData auth on real device"
    expected: "Dashboard renders within 5s after Telegram WebView launches; JWT issued by validate-telegram; no auth error"
    why_human: "Requires real Telegram client posting initDataRaw; cannot be simulated without device + BotFather menu button"
  - test: "Video demo autoplay inside Telegram WebView on iOS and Android"
    expected: "react-lite-youtube-embed fullscreen video plays in Active Workout card and Exercise Library detail on tap"
    why_human: "Telegram WebView video autoplay/fullscreen behavior varies per OS; only real device confirms"
  - test: "Rest-timer Telegram push notification when Mini App is backgrounded"
    expected: "pg_cron dispatcher fires telegram-notify Edge Function at expires_at; user receives 'Rest over' message in Telegram"
    why_human: "Requires live Supabase cron + bot token; timing-sensitive cross-service integration"
  - test: "Bot NL set logging with live OpenRouter EASY-tier fallback"
    expected: "Message like '80kg x 8 rpe 8' regex-parses and inserts a set; ambiguous message falls back to LLM and still inserts correctly with silent ✓ confirmation"
    why_human: "Needs live n8n + Telegram tokens + OpenRouter key; LLM path cannot be unit-tested deterministically"
  - test: "Playwright E2E suite (workout-loop.spec.ts) run locally"
    expected: "`bash scripts/test-phase3-e2e.sh` installs chromium, builds Mini App, runs preview server, and all specs pass"
    why_human: "Requires ~5 min chromium install + build + preview server; out-of-band run — harness shipped and tests shipped, not executed in this verification pass"
---

# Phase 3: Mini App + Workout Loop Verification Report

**Phase Goal:** User can open the Telegram Mini App and conduct a full workout session — viewing exercises with demos, logging sets with RPE, tracking rest, and seeing auto-progression recommendations.
**Verified:** 2026-04-15
**Status:** human_needed (automated surface passes cleanly; Telegram/device-level integrations require human sign-off per 03-MANUAL-VERIFICATION.md)
**Re-verification:** No — initial verification pass

## Goal Achievement

### Observable Truths (ROADMAP Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User can start today's workout from the Mini App dashboard and proceed through each exercise with form cues and video demos visible | ✓ VERIFIED | `Dashboard.tsx` renders START button wired to `startSession.ts`; `ActiveWorkout.tsx` renders `ExerciseCard` with video thumbnail + form cues; 5 Dashboard tests + 7 ActiveWorkout tests pass |
| 2 | User can log a set via natural language in Telegram and via the Mini App UI — both persist and update the session | ✓ VERIFIED | `useLogSet.ts` inserts into `workout_sets` with user_id + weight/reps/rpe; n8n `phase3-set-log-handler.json` (20KB) contains regex + OpenRouter fallback; phase2-message-router patched with set-log route; 4 `useLogSet.test.ts` tests pass; NL regex tests pass via `test-phase3-quick.sh` |
| 3 | Rest timer is available between sets in the active workout session page | ✓ VERIFIED | `useRestTimer.ts` + `RestTimerSheet` wired in ActiveWorkout; migration 006 creates `rest_timers` table with `expires_at` and active-per-user unique index; migration 010 pg_cron dispatcher scheduled; 3 `useRestTimer.test.ts` tests pass |
| 4 | After completing a session, estimated 1RM is calculated for logged lifts and stored as a strength benchmark | ✓ VERIFIED | Migration 009 `finalize_workout_session()` computes per-exercise max e1RM and inserts into `strength_benchmarks`; migration 011 adds `session_id` FK; `useFinishSession.ts` + `FinishWorkoutDialog.tsx` call finalize on finish; 2 `usePRs.test.ts` confirm PR detection logic |
| 5 | Auto-progression recommends adjusted weight for the next session based on RPE trends from the last 3+ sessions | ✓ VERIFIED | Migration 008 `get_recommended_weight()` averages last 3 sessions' RPE with ≤7 → +2.5kg, 7–8.5 → same, >8.5 → −2.5kg rule; `useAutoProgression.ts` consumes it and ActiveWorkout pre-fills weight input with helper text |

**Score:** 5/5 truths verified (automated surface)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `mini-app/src/pages/Dashboard.tsx` | TGMA-02 Dashboard with Today card + START | ✓ VERIFIED | 5 tests pass, wired to useToday/useStreak/startSession |
| `mini-app/src/pages/ActiveWorkout.tsx` | TGMA-04 active session w/ set log, RPE, rest timer | ✓ VERIFIED | 7 tests pass; wires useSession, useLogSet, useRestTimer, useAutoProgression, useFinishSession, Realtime coach-swap subscription |
| `mini-app/src/pages/ExerciseLibrary.tsx` | TGMA-03 library w/ search + filters | ✓ VERIFIED | 4 tests pass; uses useExerciseSearch (hybrid search RPC) |
| `mini-app/src/pages/WorkoutHistory.tsx` | TGMA-05 history + PR badges | ✓ VERIFIED | 4 tests pass; uses useHistory + usePRs |
| `mini-app/src/pages/SessionDetail.tsx` | History drill-down | ✓ VERIFIED | 3 tests pass |
| `mini-app/src/features/**` | Hooks for session/history/library/dashboard | ✓ VERIFIED | 22 hook files present; 14 test files / 47 tests pass |
| `mini-app/e2e/workout-loop.spec.ts` | Playwright E2E covering full loop | ✓ VERIFIED | Spec exists with dashboard→log→finish→history scenario + fixtures/mocks.ts |
| `mini-app/playwright.config.ts` | Playwright runner config | ✓ VERIFIED | File present (tracked in commit 4114885/8fe1424) |
| `supabase/migrations/006_phase3_rest_timers.sql` | rest_timers table | ✓ VERIFIED | Table + partial unique index + RLS |
| `supabase/migrations/007_phase3_session_current_exercise.sql` | current_exercise_id column | ✓ VERIFIED | File present |
| `supabase/migrations/008_phase3_auto_progression_fn.sql` | get_recommended_weight() | ✓ VERIFIED | 3-session RPE avg rule logic present |
| `supabase/migrations/009_phase3_finalize_session_fn.sql` | finalize_workout_session() | ✓ VERIFIED | Computes e1RM + PR attribution |
| `supabase/migrations/010_phase3_rest_timer_cron.sql` | pg_cron dispatcher | ✓ VERIFIED | File present |
| `supabase/migrations/011_phase3_strength_benchmarks_session.sql` | session_id FK on benchmarks | ✓ VERIFIED | File present |
| `n8n/workflows/phase3-set-log-handler.json` | Regex + LLM set-log intent handler | ✓ VERIFIED | 20KB workflow with regex + OpenRouter references |
| `n8n/workflows/phase3-coach-swap-handler.json` | MEDIUM-tier swap coach | ✓ VERIFIED | 13KB workflow with OpenRouter references |
| `n8n/workflows/phase2-message-router.json` | Patched with set-log + swap routes | ✓ VERIFIED | 14 matches for set-log/coach-swap routing |
| `scripts/deploy-phase-3.sh` | Deploy migrations + Edge Fn + Cloudflare | ✓ VERIFIED | 7-step script present with prereq checks |
| `.planning/phases/03-mini-app-workout-loop/03-MANUAL-VERIFICATION.md` | Human checklist | ✓ VERIFIED | Checklist with device-level test cases present |

### Key Link Verification

| From | To | Via | Status | Details |
|------|-----|-----|--------|---------|
| Dashboard.tsx | startSession.ts → workout_sessions | supabase-js insert | ✓ WIRED | imported + invoked on START click |
| ActiveWorkout.tsx | workout_sets | useLogSet mutation | ✓ WIRED | useMutation + supabase.from('workout_sets').insert |
| ActiveWorkout.tsx | rest_timers | useRestTimer | ✓ WIRED | skipped_at timestamptz pattern matches migration 006 |
| ActiveWorkout.tsx | get_recommended_weight() | useAutoProgression | ✓ WIRED | RPC call pre-fills weight stepper |
| FinishWorkoutDialog | finalize_workout_session() | useFinishSession | ✓ WIRED | RPC on finish → strength_benchmarks row |
| ExerciseLibrary.tsx | hybrid_exercise_search | useExerciseSearch | ✓ WIRED | RPC invoked with AND-combined filters |
| ActiveWorkout.tsx | workout_exercises | Supabase Realtime channel | ✓ WIRED | ws-${sessionId} channel subscribes to UPDATE events → refetch on coach swap |
| phase2-message-router | phase3-set-log-handler | n8n sub-workflow call | ✓ WIRED | 14 router references |
| phase3-set-log-handler | OpenRouter EASY tier | HTTP fallback on regex miss | ✓ WIRED | workflow contains OpenRouter references |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| Dashboard.tsx | today / streak | useToday/useStreak → workout_sessions query | Yes (real supabase.from() queries) | ✓ FLOWING |
| ActiveWorkout.tsx | session.workout_exercises | useSession → select w/ nested workout_sets + exercises | Yes | ✓ FLOWING |
| ActiveWorkout.tsx | recommendation | useAutoProgression → RPC get_recommended_weight | Yes (plpgsql queries workout_sessions/sets) | ✓ FLOWING |
| WorkoutHistory.tsx | sessions + PRs | useHistory + usePRs → workout_sessions / strength_benchmarks | Yes | ✓ FLOWING |
| ExerciseLibrary.tsx | searchResults | useExerciseSearch → hybrid_exercise_search RPC | Yes (Phase 1 RRF fusion) | ✓ FLOWING |
| RestTimerSheet | expires_at countdown | useRestTimer → rest_timers select | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Version pins enforced | `bash scripts/test-phase3-pins.sh` | "PASS: version pins enforced" | ✓ PASS |
| Unit + NL regex test suite | `bash scripts/test-phase3-quick.sh` | 47 tests pass (14 files); NL parser regex tests PASS | ✓ PASS |
| TypeScript build | `cd mini-app && npx tsc --noEmit` | Exit 0, no output | ✓ PASS |
| Playwright E2E | `bash scripts/test-phase3-e2e.sh` | Not executed (needs chromium install + preview server, ~5 min) | ? SKIP → human |
| RLS enforcement | `bash scripts/test-phase3-rls.sh` | Not executed (needs DATABASE_URL) | ? SKIP → human |
| Live NL fallback | `bash scripts/test-phase3-nl-log-*.sh` | Not executed (needs live n8n + Telegram tokens) | ? SKIP → human |

### Requirements Coverage

| Requirement | Description | Status | Evidence |
|-------------|-------------|--------|----------|
| WKCO-01 | Start today's workout, exercise-by-exercise guidance with form cues + video demos | ✓ SATISFIED | Dashboard START → ActiveWorkout → ExerciseCard renders form_cues[] + YouTube embed |
| WKCO-02 | NL set logging in Telegram with regex parse + AI fallback | ✓ SATISFIED | phase3-set-log-handler.json contains both paths; regex tests pass; live LLM path → human |
| WKCO-03 | Mini App UI set logging (weight/reps/RPE) | ✓ SATISFIED | useLogSet + ActiveWorkout weight stepper / reps stepper / RPE button row |
| WKCO-04 | RPE tracking + rolling averages | ✓ SATISFIED | rpe column on workout_sets; get_recommended_weight averages last 3 sessions |
| WKCO-05 | Auto-progression from RPE trends | ✓ SATISFIED | Migration 008 rule-based plpgsql function; ActiveWorkout pre-fills stepper |
| WKCO-06 | Rest timer | ✓ SATISFIED | Migration 006 rest_timers + useRestTimer + RestTimerSheet + pg_cron dispatcher |
| WKCO-07 | Epley e1RM stored as benchmark | ✓ SATISFIED | Migration 009 finalize_workout_session computes and inserts; migration 011 session FK |
| TGMA-01 | React + Vite Mini App on CF Pages with Telegram initData auth | ✓ SATISFIED (code); ? NEEDS HUMAN (live device) | validate-telegram Edge Fn + useUserId + deploy-phase-3.sh; real-device auth flow → human |
| TGMA-02 | Dashboard (today's workout, quick actions) | ✓ SATISFIED | Dashboard.tsx + 5 tests |
| TGMA-03 | Exercise library with search + filters + video | ✓ SATISFIED | ExerciseLibrary.tsx + useExerciseSearch + 4 tests |
| TGMA-04 | Active workout session page | ✓ SATISFIED | ActiveWorkout.tsx + 7 tests |
| TGMA-05 | Workout history page with PRs | ✓ SATISFIED | WorkoutHistory.tsx + SessionDetail.tsx + usePRs + 4 + 3 tests |

All 12 phase-3 requirements satisfied at the automated/code level. TGMA-01 has a device-level component that remains in human verification.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| — | — | None flagged | — | No TODO/FIXME/placeholder returns found in Phase 3 artifacts; hooks populate state from real supabase queries, not hardcoded empties |

### Human Verification Required

Per 03-MANUAL-VERIFICATION.md and the known testing limits called out by the orchestrator, the following must be validated out-of-band before the phase can be marked `passed`:

1. **Mini App cold start + initData auth on real Telegram device** — run the 03-MANUAL-VERIFICATION.md Test 1; confirm Dashboard renders after Telegram WebView launch and JWT is issued.
2. **Video demo playback inside Telegram WebView (iOS + Android)** — verify `react-lite-youtube-embed` loads and plays fullscreen in both Active Workout card and Library detail.
3. **Rest-timer Telegram push notification** — with Mini App backgrounded, confirm pg_cron dispatcher fires telegram-notify at `expires_at` and the bot delivers the "Rest over" message.
4. **Bot NL set logging with live OpenRouter** — send a regex-parseable message and an ambiguous one; both should insert a set and return a silent `✓` confirmation.
5. **Playwright E2E run (`bash scripts/test-phase3-e2e.sh`)** — harness shipped (commits 4114885, 8fe1424) but not executed in this pass; run locally to confirm full loop automation passes.

### Gaps Summary

No code-level gaps detected. All 5 ROADMAP Success Criteria are satisfied by substantive, wired, data-flowing artifacts. All 7 WKCO + 5 TGMA (Phase-3-scoped) requirements are covered. The 47-test unit suite, NL-regex parser tests, version-pin guard, and `tsc --noEmit` all pass cleanly.

Phase 3 is **functionally complete at the code surface**. The only outstanding items are integration behaviors that inherently require a live Telegram device, live bot/n8n/OpenRouter stack, or an out-of-band Playwright run — these are already catalogued in `03-MANUAL-VERIFICATION.md` and `03-UAT.md`. Once the human checklist is executed and signed off, and 03-08 is checked in ROADMAP.md, the phase can be marked complete.

---

*Verified: 2026-04-15T22:50:00Z*
*Verifier: Claude (gsd-verifier)*
