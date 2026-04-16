# Phase 6: In-Session AI Coach — Context

**Gathered:** 2026-04-16
**Status:** Ready for research
**Source:** ROADMAP.md Phase 6 definition + Pablo's Active Workout UX feedback (2026-04-16) + v2 mockup reference

<domain>
## Phase Boundary

The Active Workout page becomes the primary training interface: a tabbed experience (Log / Timer / Coach) where the user can log sets, manage rest, and chat with an AI coach that has full context. Simultaneously, the set-logging UX is redesigned based on Pablo's first-use feedback to be intuitive without fitness jargon.

**In scope:**
- Active Workout page rebuild: Log / Timer / Coach tab toggle
- Set-row redesign: inline weight + reps inputs with ±1 steppers + direct typing, clear checked state, no duplication
- RPE explanation: tooltip/info icon explaining "Rate of Perceived Exertion (1-10): how hard that set felt"
- Science-based rest timer: auto-set duration based on exercise type (compound vs isolation) and intensity
- Exercise history link: per-exercise history navigation showing past sets and progression
- Video handling: graceful fallback when video_url is missing or broken
- Coach chat UI: streaming chat with quick-action chips in the Coach tab
- `coach-chat` Edge Function: MEDIUM-tier streaming completions with full context bundle (current session, last 5 sessions, program summary, user profile, KB RAG)
- Chat persistence: messages saved to `conversation_history` with session and program FKs
- Quick-action chips wired to behaviors: "Suggest next weight", "Swap exercise", "Form check tip"

**Out of scope (belongs to later phases):**
- XP/streak gamification → Phase 7
- Leaderboard → Phase 7
- Nutrition logging → Phase 8
- Weekly AI check-ins → Phase 8

</domain>

<decisions>
## Implementation Decisions

### Active Workout Tab Toggle (AW-TAB-*)
- **Three tabs: Log / Timer / Coach.** Log is the default view showing exercise cards with set rows. Timer shows the rest timer (existing, to be improved). Coach opens the AI chat.
- **Tab bar sits below the header** (sticky), above the content area. Uses v2 theme tokens. Active tab has teal bottom border (per v2 mockup `tg-active-workout.jsx`).
- **Tab state persists within the session** — switching tabs doesn't reset Coach chat scroll or Timer countdown.

### Set-Row Redesign (AW-SET-*)
- **Single set row per set** with inline inputs: `# | weight (kg) | reps | ✓ checkbox`. No separate table + stepper duplication.
- **Weight and reps inputs**: editable number fields that support direct typing AND ±1 tap steppers on each side. Step increment = 1 for reps, 2.5 for weight.
- **Checked state**: teal checkbox with checkmark SVG when completed. Row dims (opacity 0.5) with line-through on exercise name. Matches v2 mockup `SetInput` component.
- **Next set indicator**: left teal border on the next uncompleted set (per v2 mockup `isNext` prop).
- **"+ Add set" button** below each exercise's sets (dashed border, per v2 mockup).
- **Auto-progression pre-fill preserved**: recommended weight/reps from `get_recommended_weight` still pre-fills uncompleted sets.

### RPE Input (AW-RPE-*)
- **RPE remains optional** but gets an info icon (ⓘ) next to the label. Tapping shows a tooltip/bottom sheet explaining: "Rate of Perceived Exertion — how hard that set felt on a scale of 1-10. 7 = could do 3 more reps, 8 = could do 2 more, 9 = could do 1 more, 10 = maximum effort."
- **RPE input appears after checking a set**, not before. Slider or segmented control (6/7/7.5/8/8.5/9/9.5/10).
- **Do NOT show RPE jargon without explanation** — Pablo explicitly asked "What's RPE?"

### Science-Based Rest Timer (AW-REST-*)
- **Auto-set rest duration based on exercise classification:**
  - Compound heavy (squat, deadlift, bench, OHP): 180s (3 min)
  - Compound medium (rows, lunges, RDL): 120s (2 min)
  - Isolation (curls, flyes, laterals, extensions): 75s (75 sec)
- **Classification source**: `exercises.movement_pattern` or `exercises.muscle_group_primary` + `exercises.equipment_required` as proxy. Map in a lookup table, not LLM.
- **Timer auto-starts after completing a set** (user can adjust ±30s or skip).
- **Visual**: circular countdown (per v2 mockup `RestTimer` component) with color transition: teal → orange (≤30s) → red (≤10s).
- **Next set preview** shown below the timer: exercise name, set number, target weight × reps, note if last set dropped reps.
- **Preset buttons**: 1m / 1.5m / 2m / 2.5m / 3m (v2 mockup has these).
- **Do NOT leave rest duration entirely to the trainee** — Pablo flagged this.

### Exercise History Link (AW-HIST-*)
- **Each exercise card header** includes a small "History" link/icon (clock icon) that navigates to a filtered view of that exercise's past performance.
- **Route**: reuse `/exercises` page with a filter param, or a new `/exercise/:exerciseId/history` route showing past sets grouped by session date with progression sparkline.
- **Data source**: `workout_sets` joined through `workout_exercises` → `exercises`, filtered by exercise_id and user_id, ordered by date desc.

### Video Handling (AW-VID-*)
- **If `video_url` is null or returns 404**: hide the video section entirely (don't show a broken player or "Video not available" — just omit it).
- **If `video_url` exists**: show a thumbnail/play button that opens the video in an overlay. Lazy-load.
- **Do NOT block the exercise card on video loading**.

### Coach Chat (COACH-*)
- **Chat UI in the Coach tab**: message bubbles (coach = left/raised surface, user = right/teal-muted). Coach messages have a "Coach" label. Streaming response shown with typing indicator.
- **Quick-action chips** below the latest coach message: "Adjust my weight", "Form check tip", "Am I recovered enough?", "Swap this exercise" (per v2 mockup). Chips trigger pre-built prompts with current exercise context injected.
- **Input field** at bottom: text input + teal send button. Placeholder: "Ask your coach..."
- **Context bundle** sent with every message to the `coach-chat` Edge Function:
  - Current session state (exercises, sets completed, RPE values)
  - Last 5 completed sessions (summary: exercises, volume, RPE)
  - Active program summary (split, week, frequency)
  - User profile (experience level, goals, injuries, equipment)
  - KB RAG top-k results relevant to the user's question
- **Streaming**: use Supabase Edge Function with SSE/streaming response. MEDIUM-tier model via OpenRouter.
- **Persistence**: save each message to `conversation_history` with `session_id` and `program_id` FKs.
- **Cost control**: MEDIUM tier (~$0.002/message), context window managed by truncating older session summaries.

### Claude's Discretion
- Whether to use a sheet/modal for RPE or inline segment control
- Exact mapping table from exercise attributes to rest duration tiers
- Whether Coach tab shows conversation history from previous sessions or starts fresh each session
- Whether to implement SSE streaming via EventSource or fetch with ReadableStream
- Internal component file organization (one file per tab vs shared components)
- Whether exercise history is a new route or a sheet/modal on the exercise card

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase docs
- `.planning/ROADMAP.md` — Phase 6 success criteria
- `.planning/REQUIREMENTS.md` — will be extended with COACH-*, AW-V2-* during planning
- `.planning/phases/05-generator-hygiene-week-calendar-dashboard-v2/05-CONTEXT.md` — v2 palette, fonts, theme tokens (Phase 6 must use these)
- `.planning/phases/03-mini-app-workout-loop/03-CONTEXT.md` — Mini App stack conventions

### Mockup reference
- `C:\Users\Administrator\Downloads\tg-active-workout.jsx` — v2 Active Workout mockup with Log/Timer/Coach tabs, SetInput component, RestTimer, Coach chat UI

### Code to read
- `mini-app/src/pages/ActiveWorkout.tsx` — page being rebuilt
- `mini-app/src/features/session/useSession.ts` — session data query
- `mini-app/src/features/session/useLogSet.ts` — set logging mutation
- `mini-app/src/features/session/useAutoProgression.ts` — weight recommendation
- `mini-app/src/features/session/useRestTimer.ts` — existing rest timer
- `mini-app/src/features/session/useFinishSession.ts` — finish session mutation
- `mini-app/src/components/ExerciseCard.tsx` — current exercise card (to be redesigned)
- `mini-app/src/components/RestTimerSheet.tsx` — current rest timer sheet
- `mini-app/src/lib/supabase.ts` — client setup
- `supabase/functions/` — Edge Function patterns (validate-telegram, generate-program)
- `supabase/migrations/001_initial_schema.sql` — conversation_history table, exercises table (movement_pattern, muscle_group_primary)

### External
- `CLAUDE.md` — OpenRouter AI gateway, three-tier model routing (MEDIUM for coach), cost ceiling

### User feedback
- Memory: `feedback_active_workout_ux.md` — Pablo's 5 UX issues (video, reps input, RPE, rest timer, exercise history)

</canonical_refs>

<specifics>
## Specific Ideas

- The rest timer lookup table can use `exercises.muscle_group_primary` + a simple rule: if primary is "chest/back/quads/glutes/hamstrings" AND equipment includes "barbell" → compound heavy (180s); if primary is same muscles but dumbbell/cable → compound medium (120s); everything else → isolation (75s). Fallback = 120s.
- Coach chat context can reuse `get_dashboard_summary` RPC from Phase 5 for recent session summaries.
- Quick-action chips should inject the current exercise name + last set data into the prompt template, e.g., "Suggest next weight" → "The user just did {exercise} at {weight}kg × {reps} RPE {rpe}. Based on their history, what weight should they use for the next set?"
- Consider a `coach_messages` table or reuse `conversation_history` with a `context_type = 'coach_session'` discriminator.
- The set-row redesign should preserve optimistic updates (Phase 3 `useLogSet` pattern).

</specifics>

<deferred>
## Deferred Ideas

- Voice input for coach chat → future polish
- Coach proactively interrupting with advice (push notifications mid-workout) → Phase 8 intelligence
- Video recording for form check → out of scope permanently for now
- Coach learning user preferences over time → Phase 8 intelligence

</deferred>

---

*Phase: 06-in-session-ai-coach*
*Context gathered: 2026-04-16 from ROADMAP + user feedback + v2 mockup*
