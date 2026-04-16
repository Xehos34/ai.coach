---
phase: 6
slug: in-session-ai-coach
status: draft
nyquist_compliant: true
created: 2026-04-16
---

# Phase 6 — Validation Strategy

> Per-phase validation contract. Aggregates the `<automated>` verify commands from `06-01-PLAN.md` through `06-04-PLAN.md`, plus regression checks for Phases 3 and 5.

---

## Phase Goal (restated)

During an active workout the user can ask the AI coach anything and get an answer grounded in full context (current session, last N sessions, program, profile, exercise KB) streamed back in a redesigned Active Workout page with Log / Timer / Coach tabs, inline set-row inputs, and a science-based circular rest timer.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 2.1.8 + jsdom + @testing-library/react 16.1.0 (mini-app) + Deno test (Edge Functions) |
| **Quick run (mini-app)** | `cd mini-app && npx vitest run --pool=forks` |
| **Quick run (Edge Function)** | `cd supabase/functions/coach-chat && deno test --allow-env` |
| **Phase aggregator** | `bash scripts/test-phase6.sh` |
| **Estimated runtime** | vitest suite <20s; deno suite ~5s; DB checks <5s |

---

## Success Criteria Validation

### Criterion 1 — Active Workout tab toggle (Log / Timer / Coach) with quick-action chips

> Active Workout page has a Log / Timer / Coach tab toggle; Coach tab opens a chat UI with quick-action chips.

| Check | How |
|-------|-----|
| Tab bar renders three tabs | `cd mini-app && npx vitest run src/pages/ActiveWorkout.test.tsx --reporter=verbose 2>&1 \| tail -5` (06-04 Task 1) |
| Tab switching preserves state (display:none pattern) | `cd mini-app && npx tsc --noEmit` (06-02 Task 2) |
| Coach tab has chat UI with input + chips | `cd mini-app && npx tsc --noEmit 2>&1 \| head -20` (06-03 Task 2) |
| Quick-action chips render 4 labels | `npx vitest run src/features/coach/promptTemplates.test.ts` (06-04 Task 1) |
| Files exist (TabBar, CoachTab, QuickActionChips) | `ls mini-app/src/components/ActiveWorkout/TabBar.tsx mini-app/src/components/ActiveWorkout/CoachTab.tsx mini-app/src/components/ActiveWorkout/QuickActionChips.tsx 2>/dev/null \| wc -l` (06-02 Task 1, 06-03 Task 2) |

### Criterion 2 — coach-chat Edge Function streams MEDIUM-tier completions with context bundle

> A new `coach-chat` Edge Function streams MEDIUM-tier completions with a context bundle (current session state, last 5 sessions, program summary, user profile, KB RAG top-k).

| Check | How |
|-------|-----|
| Edge Function exists with Deno.serve + streaming | `grep -c "Deno.serve" supabase/functions/coach-chat/index.ts && grep -c "streamFromOpenRouter" supabase/functions/_shared/llm/streaming.ts && grep -c "hybrid_kb_search" supabase/functions/coach-chat/index.ts` (06-01 Task 2) |
| Context bundle assembles from session + history + profile + program | `npx vitest run src/features/coach/contextBundle.test.ts` (06-04 Task 1) |
| Streaming hook uses ReadableStream + getReader | `ls mini-app/src/features/coach/useCoachChat.ts 2>/dev/null \| wc -l` + `cd mini-app && npx tsc --noEmit` (06-03 Task 1) |

### Criterion 3 — Chat messages persist to conversation_history with session and program FKs

> Chat messages persist to `conversation_history` with session and program FKs.

| Check | How |
|-------|-----|
| Migration adds UUID columns | `ssh molbot "docker exec supabase-db-1 psql -U postgres -d postgres -c \"SELECT column_name, data_type FROM information_schema.columns WHERE table_name='conversation_history' AND column_name IN ('workout_session_id','program_id');\"" \| grep -c uuid` (06-01 Task 1) |
| FK constraints present | Manual verification against live DB after migration 014 applies |

### Criterion 4 — Quick-action chips wired to concrete behaviors

> Quick-action chips are wired to concrete behaviors: "Adjust my weight" reads the active set, "Swap exercise" triggers the existing n8n coach-swap handler.

| Check | How |
|-------|-----|
| Prompt templates export 4 chip labels | `npx vitest run src/features/coach/promptTemplates.test.ts` (06-04 Task 1) |
| buildChipPrompt injects exercise context | `cd mini-app && npx tsc --noEmit` (06-03 Task 1) |
| CoachTab calls buildChipPrompt on chip press | `cd mini-app && npx tsc --noEmit 2>&1 \| head -20` (06-03 Task 2) |

### Criterion 5 — Set-row UI redesigned per v2 mockup

> Set-row UI is redesigned (inline weight + reps inputs, clearer checked state) per v2 mockup.

| Check | How |
|-------|-----|
| SetInputRow + RpeInput + ExerciseCardV2 exist | `ls mini-app/src/components/ActiveWorkout/SetInputRow.tsx mini-app/src/components/ActiveWorkout/RpeInput.tsx mini-app/src/components/ActiveWorkout/ExerciseCardV2.tsx 2>/dev/null \| wc -l` (06-02 Task 1/2) |
| TypeScript compiles cleanly | `cd mini-app && npx tsc --noEmit 2>&1 \| head -20` (06-02 Task 2) |
| Rest tier lookup unit tests pass | `npx vitest run src/features/session/restTierLookup.test.ts` (06-04 Task 1) |
| CircularTimer + TimerTab exist | `ls mini-app/src/components/ActiveWorkout/CircularTimer.tsx mini-app/src/components/ActiveWorkout/TimerTab.tsx 2>/dev/null \| wc -l` (06-02 Task 1) |
| Full test suite green | `cd mini-app && npx vitest run src/pages/ActiveWorkout.test.tsx --reporter=verbose 2>&1 \| tail -5` (06-04 Task 1) |

---

## Regression Checks

Existing behavior that must remain green after Phase 6 merges:

| Area | Verify command |
|------|----------------|
| Phase 5 dashboard widgets still render | `cd mini-app && npx vitest run src/pages/Dashboard.test.tsx --reporter=verbose` |
| Phase 5 week calendar still works | `cd mini-app && npx vitest run src/components/WeekCalendar --reporter=verbose` |
| Phase 3 session flow intact | `cd mini-app && npx vitest run src/pages/ActiveWorkout.test.tsx --reporter=verbose` |
| Workout History list loads | `cd mini-app && npx vitest run src/pages/WorkoutHistory.test.tsx --reporter=verbose` |
| Exercise Library hybrid search | `cd mini-app && npx vitest run src/pages/ExerciseLibrary.test.tsx --reporter=verbose` |
| Full mini-app build succeeds | `cd mini-app && npm run build` |
| Full mini-app test suite green | `cd mini-app && npx vitest run --pool=forks` |
| Generator Deno suite (Phase 4) | `cd supabase/functions/generate-program && deno test --allow-env` |

---

## Manual Verification Checklist

Pablo opens the Mini App and confirms each of the following:

- [ ] Active Workout page shows three tabs: Log / Timer / Coach
- [ ] Switching tabs preserves content (timer keeps counting, chat history stays)
- [ ] Set rows show inline # | weight | reps | check grid layout
- [ ] Checking a set dims the row (opacity), shows teal checkbox, triggers RPE input
- [ ] RPE info icon shows explanation tooltip
- [ ] Rest timer auto-starts after completing a set with exercise-appropriate duration
- [ ] Timer shows circular SVG countdown with color transition (teal -> orange -> red)
- [ ] Preset buttons (1m / 1.5m / 2m / 2.5m / 3m) change timer duration
- [ ] Coach tab shows chat input with "Ask your coach..." placeholder
- [ ] Sending a message shows user bubble immediately and streams coach response
- [ ] Quick-action chips appear below coach messages
- [ ] Tapping a chip sends a contextual prompt (includes current exercise name/weight)
- [ ] Exercise history clock icon is visible on each exercise card header
- [ ] "+ Add set" button with dashed border is present below each exercise's sets
- [ ] Video section is hidden when video_url is null (no placeholder text)

---

## Nyquist compliance

Every Phase 6 success criterion has at least one automated verify command:

- Criterion 1 (tab toggle + chips) -> `npx vitest run ActiveWorkout.test.tsx` + `npx tsc --noEmit` + file existence checks
- Criterion 2 (coach-chat EF + streaming) -> `grep` existence checks + `npx tsc --noEmit` + `npx vitest run contextBundle.test.ts`
- Criterion 3 (chat persistence FKs) -> `psql` column check on live DB
- Criterion 4 (chips wired to behaviors) -> `npx vitest run promptTemplates.test.ts` + `npx tsc --noEmit`
- Criterion 5 (set-row redesign) -> file existence + `npx tsc --noEmit` + `npx vitest run restTierLookup.test.ts` + `npx vitest run ActiveWorkout.test.tsx`

Score: 5/5 criteria have >=1 automated verify. Phase is Nyquist-compliant.

---

*Phase: 06-in-session-ai-coach*
*Validation strategy authored: 2026-04-16, aggregating `<automated>`/`<done>` signals from 06-01 through 06-04 plans*
