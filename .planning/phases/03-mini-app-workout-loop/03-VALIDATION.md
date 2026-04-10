---
phase: 3
slug: mini-app-workout-loop
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-04-10
updated: 2026-04-10
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (Mini App) + bash + psql (DB) + deno test (Edge Functions) + Playwright (E2E) |
| **Config file** | mini-app/vitest.config.ts · mini-app/playwright.config.ts · scripts/test-phase3-*.sh |
| **Quick run command** | `bash scripts/test-phase3-quick.sh` |
| **Full suite command** | `bash scripts/test-phase3-full.sh` |
| **Estimated runtime** | ~60 seconds (quick) · ~4 minutes (full incl. Playwright) |

---

## Sampling Rate

- **After every task commit:** Run `bash scripts/test-phase3-quick.sh`
- **After every plan wave:** Run `bash scripts/test-phase3-full.sh`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 60 seconds (quick) · 4 minutes (full with Playwright)

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 03-01-T1 | 03-01 | 0 | Wave 0 infra | bash | `bash scripts/test-phase3-pins.sh && bash scripts/test-phase3-quick.sh` | ❌ W0 | ⬜ pending |
| 03-01-T2 | 03-01 | 0 | Wave 0 infra | node + bash | `node scripts/test-nl-set-parse.js && bash scripts/test-recommended-weight.sh && bash scripts/test-rest-timer.sh` | ❌ W0 | ⬜ pending |
| 03-02-T1 | 03-02 | 0 | WKCO-06 | psql | `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/006_phase3_rest_timers.sql -f supabase/migrations/007_phase3_current_exercise.sql -f supabase/migrations/011_phase3_strength_benchmarks_session.sql && bash scripts/test-rest-timer.sh` | ❌ W0 | ⬜ pending |
| 03-02-T2 | 03-02 | 0 | WKCO-05, WKCO-07 | psql | `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/008_phase3_auto_progression_fn.sql -f supabase/migrations/009_phase3_finalize_session_fn.sql && bash scripts/test-recommended-weight.sh && bash scripts/test-finalize-session.sh && bash scripts/test-pr-detection.sh` | ❌ W0 | ⬜ pending |
| 03-02-T3 | 03-02 | 0 | WKCO-06 | bash + deno | `bash scripts/test-rest-timer.sh && deno check supabase/functions/telegram-notify/index.ts` | ❌ W0 | ⬜ pending |
| 03-03-T1 | 03-03 | 1 | TGMA-01 | vitest + pins | `cd mini-app && npm install && npm run build && npm run test -- --run && cd .. && bash scripts/test-phase3-pins.sh` | ❌ W0 | ⬜ pending |
| 03-03-T2 | 03-03 | 1 | TGMA-01 | vitest + build | `cd mini-app && npm run test -- --run && npm run build` | ❌ W0 | ⬜ pending |
| 03-04-T1 | 03-04 | 2 | TGMA-02 | vitest + build | `cd mini-app && npm run build && npm run test -- --run` | ❌ W0 | ⬜ pending |
| 03-04-T2 | 03-04 | 2 | TGMA-02 | vitest | `cd mini-app && npm run test -- --run src/pages/Dashboard.test.tsx && npm run build` | ❌ W0 | ⬜ pending |
| 03-05-T1 | 03-05 | 2 | WKCO-03, WKCO-05, WKCO-07 | vitest | `cd mini-app && npx vitest run src/features/session --reporter=basic` | ❌ W0 | ⬜ pending |
| 03-05-T2 | 03-05 | 2 | WKCO-01, WKCO-03, WKCO-06, TGMA-04 | vitest + tsc | `cd mini-app && npx vitest run src/pages/ActiveWorkout.test.tsx --reporter=basic && npx tsc --noEmit` | ❌ W0 | ⬜ pending |
| 03-06-T1 | 03-06 | 2 | TGMA-03 | vitest | `cd mini-app && npx vitest run src/pages/ExerciseLibrary.test.tsx src/features/library --reporter=basic` | ❌ W0 | ⬜ pending |
| 03-06-T2 | 03-06 | 2 | TGMA-05 | vitest | `cd mini-app && npx vitest run src/pages/WorkoutHistory.test.tsx src/pages/SessionDetail.test.tsx src/features/history --reporter=basic` | ❌ W0 | ⬜ pending |
| 03-07-T1 | 03-07 | 2 | WKCO-04 | bash (n8n) | `bash scripts/test-phase3-nl-log-fallback.sh && bash scripts/test-phase3-nl-log-reply.sh` | ❌ W0 | ⬜ pending |
| 03-07-T2 | 03-07 | 2 | WKCO-02 | bash (n8n) | `bash scripts/test-phase3-coach-swap.sh` | ❌ W0 | ⬜ pending |
| 03-07-T3 | 03-07 | 2 | WKCO-02, WKCO-04 | node (JSON validate) | `node -e "const w=JSON.parse(require('fs').readFileSync('n8n/workflows/phase2-message-router.json')); /* intents present */"` | ❌ W0 | ⬜ pending |
| 03-08-T1 | 03-08 | 3 | WKCO-01..07, TGMA-01..05 | Playwright | `cd mini-app && npx playwright install chromium && npx playwright test --reporter=list` | ❌ W0 | ⬜ pending |
| 03-08-T2 | 03-08 | 3 | Deploy infra | bash syntax | `test -x scripts/deploy-phase-3.sh && test -f .planning/phases/03-mini-app-workout-loop/03-MANUAL-VERIFICATION.md && bash -n scripts/deploy-phase-3.sh` | ❌ W0 | ⬜ pending |
| 03-08-T3 | 03-08 | 3 | Human gate | file check | `test -f .planning/phases/03-mini-app-workout-loop/03-MANUAL-VERIFICATION.md` (checkpoint:human-verify) | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky · ❌ W0 = harness file not yet created; Wave 0 (03-01) and migrations (03-02) must land first.*

---

## Wave 0 Requirements

All Wave 0 harnesses live in `scripts/` and `mini-app/` and must be created by Plan 03-01 (scripts) and Plan 03-03 (vitest config) before any later wave runs.

- [ ] `scripts/test-phase3-pins.sh` — verify React 18 / Vite 5 / Tailwind 3 / @telegram-apps/sdk-react 2.0.25 pins
- [ ] `scripts/test-phase3-quick.sh` — fast subset runner (pins + vitest --run + node parser tests)
- [ ] `scripts/test-phase3-full.sh` — full suite runner (pins + vitest + integration + e2e)
- [ ] `scripts/test-phase3-rls.sh` — RLS enforcement on Phase 3 tables (rest_timers, workout_sets service-role paths)
- [ ] `mini-app/vitest.config.ts` — Vitest config for Mini App (happy-dom, React Testing Library)
- [ ] `mini-app/src/test/setup.ts` — shared test fixtures (mock TMA SDK, initData, Supabase client stub)
- [ ] `mini-app/playwright.config.ts` — Playwright config (webServer `npm run build && npm run preview`, mobile viewport)
- [ ] `mini-app/e2e/fixtures/session.json` — E2E session fixture using authoritative column names (`order_in_session`, `target_sets`, `target_reps_min`, `target_reps_max`, `target_weight_kg`, `target_rpe`, `muscle_group_primary`, `equipment_required`, `video_url`)
- [ ] `mini-app/e2e/fixtures/mocks.ts` — Supabase REST route mocks + Telegram WebApp global stubs
- [ ] `scripts/test-recommended-weight.sh` — psql harness for `get_recommended_weight()` RPC (3-tier RPE logic)
- [ ] `scripts/test-rest-timer.sh` — psql harness for `rest_timers` table + pg_cron dispatcher
- [ ] `scripts/test-finalize-session.sh` — psql harness for `finalize_workout_session()` TABLE return + `strength_benchmarks.session_id` link
- [ ] `scripts/test-nl-set-parse.js` — regex parser unit tests (3 formats + bounds 0.5-500kg, 1-100 reps, 1-10 RPE)
- [ ] `scripts/test-pr-detection.sh` — e1RM calculation (Epley) + strength_benchmarks persistence with session_id
- [ ] `scripts/test-phase3-nl-log-fallback.sh` — n8n set-log workflow regex-miss -> LLM fallback path
- [ ] `scripts/test-phase3-nl-log-reply.sh` — n8n set-log workflow happy-path reply
- [ ] `scripts/test-phase3-coach-swap.sh` — n8n coach-swap workflow with hybrid_exercise_search RPC call + client-side muscle filter

*Wave 0 is complete when all checkboxes above are set by the SUMMARY of Plans 03-01 (scripts), 03-02 (sql harnesses land after migrations), and 03-03 (mini-app test infra).*

---

## Schema Authoritative References

All Phase 3 code MUST anchor column and function signatures to these files. Do not trust earlier plan drafts or SUMMARYs:

- **`supabase/migrations/001_initial_schema.sql`** — canonical column names:
  - `exercises` (lines 120-168): `muscle_group_primary`, `equipment_required`, `form_cues`, `video_url`
  - `workout_exercises` (lines 388-412): `order_in_session`, `target_sets`, `target_reps_min`, `target_reps_max`, `target_weight_kg`, `target_rpe`, `rest_seconds`
  - `workout_sets` (lines 418-437): `user_id` (denormalized, required on every insert), `set_type`, `skipped`
  - `strength_benchmarks` (lines 519-532): `one_rep_max_kg`, `benchmark_date`, `source_weight_kg`, `source_reps`, `logged_at` (no `session_id` until migration 011)
- **`supabase/migrations/003_functions.sql`** — canonical RPC signatures:
  - `hybrid_exercise_search(query_embedding vector(1536), query_text TEXT, match_threshold FLOAT DEFAULT 0.3, match_count INT DEFAULT 10, vector_weight FLOAT DEFAULT 0.7, text_weight FLOAT DEFAULT 0.3)` RETURNS TABLE (id, name, muscle_group_primary, equipment_required, difficulty, video_url, similarity). **NO** `equipment_filter` or `muscle_filter` param. `form_cues` NOT in return set — fetch via second query to `exercises`.
- **`supabase/migrations/011_phase3_strength_benchmarks_session.sql`** (created by 03-02) — adds `strength_benchmarks.session_id UUID` with partial index.

Legacy names that MUST NOT appear in any Phase 3 code outside explicit "NOT legacy_name" warning comments or acceptance-criteria grep assertions:

`primary_muscle_group`, `order_index`, `e1rm_kg`, `achieved_at`, `muscle_filter`, `equipment_filter`, `youtube_id`, `sets_planned`, `reps_planned`, `weight_kg_planned`, `equipment` (as an exercises column).

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| TMA video autoplay on real Android/iOS | WKCO-01 | WebView autoplay policies differ per device and are flaky in emulators | Open Mini App on real device, tap exercise card, confirm YouTube iframe (lite-youtube-embed) loads and plays after one tap |
| Telegram push notification arrival for rest timer | WKCO-06 | Requires live Telegram delivery + pg_cron scheduling + telegram-notify Edge Function | Start rest timer (90s via logged set), lock phone, confirm push notification arrives within ±5s of expiry |
| Natural-language set logging in bot DM | WKCO-04 | Requires live Telegram + running n8n workflow + LLM fallback path | Send "100kg x 8 @8" to bot during active session, confirm "✓ Logged: 100kg × 8 @ RPE 8" silent reply + DB row |
| Coach-mediated exercise swap via bot DM | WKCO-02 | Requires live Telegram + n8n coach-swap workflow + Supabase Realtime push into the open Mini App | Send "swap to dumbbell press" during active session, confirm bot replies with substitute name + Mini App re-fetches within 5s |
| `disableVerticalSwipes` behavior | TGMA-04 | Real Telegram client only; jsdom/Playwright cannot reproduce swipe gestures | On real device in ActiveWorkout, try to swipe down to close Mini App — must NOT close. Navigate back to Dashboard and confirm swipe-down closes (enableVerticalSwipes ran on unmount) |

All 5 manual-only checks are scripted in `03-MANUAL-VERIFICATION.md` (created by Plan 03-08 Task 2) and gated by the human-verify checkpoint in Plan 03-08 Task 3.

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags (all commands use `--run`, `--reporter=basic`, `--reporter=list`)
- [x] Feedback latency < 60s for quick suite; full suite ~4 minutes (acceptable for wave-boundary runs)
- [x] `nyquist_compliant: true` set in frontmatter
- [x] Schema authoritative references section added; legacy column name denylist documented
- [x] Per-Task Verification Map populated for all 19 tasks (2+3+2+2+2+2+3+3)

**Approval:** draft — auto-populated by gsd-planner during Phase 3 revision round 1 (schema drift fixes). Pending sign-off by checker before execution.
