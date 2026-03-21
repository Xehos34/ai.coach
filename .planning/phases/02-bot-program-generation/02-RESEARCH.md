# Phase 2: Bot + Program Generation - Research

**Researched:** 2026-03-21
**Domain:** n8n Telegram bot workflows, conversational onboarding state machines, AI-driven program generation with structured JSON output, three-tier OpenRouter model routing, error handling with retries and cost logging
**Confidence:** HIGH — canonical project plan provides complete specifications; deployed schema is verified; Phase 1 established all integration patterns

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Onboarding Conversation Flow**
- One question at a time — each message asks one thing, bot confirms each answer before moving on
- Inline keyboards for structured choices (goals, experience level, equipment, days, split preference). Free text only for open-ended fields (name, injuries, notes)
- Non-critical sections are skippable: nutrition preferences, lifestyle, and limitations can be skipped with a "Skip for now" button. Required sections: personal data, goals, experience, schedule, equipment
- After all data collected, bot sends a formatted summary card showing all collected data + calculated BMR/TDEE/macros with inline keyboard buttons for "Edit [section]" and "Confirm & Generate Program"
- Onboarding state managed via `onboarding_step` column in `public.users` table — each response advances the step

**Program Generation Output**
- Overview first, drill down on demand: bot sends summary (program name, split type, duration, days/week, high-level day list like "Day 1: Push — 5 exercises") with inline buttons to "Show Day X" for full exercise details
- After showing overview, bot asks "Does this look good?" with options: "Start program", "Swap exercises", "Change split", "Regenerate completely" — targeted adjustments avoid wasting expensive HARD-tier calls
- Programs are 4 weeks (1 mesocycle) with progressive overload in weeks 1-3 and auto-included deload in week 4 (~50% volume)
- Program generation runs asynchronously: bot says "Generating your program... this takes about 30 seconds" then sends result when ready. User can continue chatting during generation

**Bot Personality & Messaging**
- Knowledgeable coach tone: confident, encouraging, slightly informal. Uses "you" language, celebrates progress, gives direct instructions. Not overly chatty
- Bot can push back on bad ideas (e.g., "I want to train 7 days" → explains why that's counterproductive and suggests better approach). The bot is an expert, not a yes-machine
- Error messages are honest + actionable: plain language about what went wrong and what to do. Example: "I couldn't generate your program right now — my AI is having a moment. Try again in a minute, or type /help if it keeps happening"
- Functional emojis only: checkmark for confirmations, chart for stats, dumbbell for workouts, warning for errors. No emoji for personality or filler
- English only for Phase 2. `preferred_language` field exists for future i18n

**n8n vs Edge Functions Split**
- Telegram webhook points directly to n8n — n8n's Telegram Trigger node receives all updates
- n8n handles ALL Phase 2 bot logic: webhook receiving, intent classification/routing, onboarding conversation, program generation orchestration
- No separate grammY bot process needed in Phase 2 — n8n's Telegram node and HTTP Request nodes handle all interactions. grammY can be introduced in Phase 3 if Mini App needs it
- Supabase Edge Functions used only for: `validate-telegram` (already exists), `embed` (embedding generation), `search` (RAG queries)
- Program generation is async: n8n workflow kicks off HARD-tier AI call, sends Telegram message when complete

### Claude's Discretion

- Exact n8n workflow structure and node layout
- Intent classification prompt design for EASY-tier model
- Inline keyboard layout and button grouping for onboarding
- Program generation prompt engineering and structured output format
- Error retry timing and backoff constants (within the 3-retry requirement)
- How to handle mid-onboarding interruptions (user sends unrelated message during onboarding)

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ONBR-01 | User can complete conversational onboarding via Telegram bot collecting personal data, goals, experience, schedule, equipment, nutrition preferences, lifestyle, and limitations | §10 of project plan defines all 9 sections, step names, field mapping; `onboarding_step` column in `public.users` already deployed |
| ONBR-02 | System calculates BMR (Mifflin-St Jeor), TDEE, and macro targets upon onboarding completion | TRIVIAL tier: formula fully specified in §10; no AI needed; deterministic code |
| ONBR-03 | User can review and confirm profile summary before program generation begins | Summary card pattern with inline keyboards; state machine advances to `confirmation` step |
| TGBT-01 | Single webhook router with intent classification routing messages to appropriate workflows | n8n Workflow 1 (Message Router) specified in §9; EASY-tier intent classification; 13 intent types enumerated |
| TGBT-02 | Bot responds to all defined commands (/start, /workout, /log, /weight, /progress, /program, /nutrition, /exercises, /recipes, /settings, /help) | Command list in §7; all 11 commands must be handled; most stub to "coming soon" in Phase 2 |
| TGBT-03 | Three-tier AI model routing via OpenRouter (HARD/MEDIUM/EASY) with TRIVIAL tier for non-AI operations | MODEL_HARD / MODEL_MEDIUM / MODEL_EASY env vars; OpenRouter unified API endpoint; tier assignment table in §5 |
| WKPR-01 | AI generates personalized multi-week workout program using flagship model with exercise-level detail (sets, reps, RPE targets, rest periods, tempo) | §11 program generation prompt; structured JSON output schema; HARD tier; 4-week mesocycle structure |
| WKPR-02 | Generated programs validate all exercise IDs against exercises table (no phantom references) | Two-step approach: LLM receives filtered exercise list → post-generation JOIN validation; critical pitfall documented |
| WKPR-03 | Generated programs respect user's available equipment, schedule, experience level, and injuries/limitations | User profile injected into prompt; equipment filter applied before exercise list construction; injury exclusions in prompt RULES section |
| WKPR-04 | Sets per muscle per week constrained within MEV-MRV bounds for user's experience level | MEV/MRV constants table needed; post-generation validator; hard caps enforced at application layer |
| AUTO-04 | n8n Error Trigger workflow with retry logic on all external service calls (OpenRouter, USDA, Telegram) | n8n Error Trigger node; 3 retries exponential backoff (1s/3s/9s); admin Telegram notification on failure |
| AUTO-05 | Per-call AI cost logging to conversation_history with per-user daily cost circuit breaker | `conversation_history` table has cost_usd, model_used, tokens_input/output columns; circuit breaker at $5/day across all users |
| ERRH-01 | All AI API calls have 3 retries with exponential backoff and model-tier fallback | Retry: 3 attempts at 1s/3s/9s; fallback: HARD→gemini-2.5-pro, MEDIUM→gemini-2.5-flash, EASY→gemini-2.5-flash-lite |
| ERRH-02 | User-facing error messages for common failures (AI timeout, database error, invalid input) | Specific message templates defined; honest + actionable tone; no raw error codes shown to user |
| ERRH-03 | Input validation on all user data (weight 0-500kg, reps 0-100, RPE 1-10, calories 0-10000) | Validation rules in §19; inline re-prompt with helpful message on invalid input; TRIVIAL tier |
</phase_requirements>

---

## Summary

Phase 2 is a pure n8n automation phase. All bot logic — webhook ingestion, intent classification, onboarding state machine, program generation orchestration — runs entirely inside n8n workflows. No new code runtime is introduced; the only server-side code artifacts are additional Supabase Edge Functions (`embed`, `search`) that n8n calls via HTTP Request nodes.

The three major workflows to build are: (1) **Message Router** — receives all Telegram updates and dispatches based on EASY-tier intent classification; (2) **Onboarding Agent** — state machine across the 9 onboarding sections, updating `users.onboarding_step` and writing to `user_profiles` on each step; (3) **Program Generator** — async HARD-tier AI call that receives a filtered exercise list and emits structured JSON, which is validated then inserted across three tables (`workout_programs`, `workout_sessions`, `workout_exercises`).

The hardest problems in this phase are: exercise ID grounding (LLM must not fabricate IDs — solved by pre-filtering and post-validation), MEV/MRV enforcement (volume bounds must be hardcoded constants injected into the prompt and re-validated programmatically after generation), and onboarding state interruption handling (a user can send any message at any step, so the router must detect in-flight onboarding state and resume correctly).

**Primary recommendation:** Build workflows in sequence — Message Router first (all command stubs), then Onboarding Agent, then Program Generator. Wire the Error Trigger and cost logging into every workflow from the start, not as a post-build task.

---

## Standard Stack

### Core

| Library/Service | Version | Purpose | Why Standard |
|-----------------|---------|---------|--------------|
| n8n (self-hosted) | Latest stable | All bot workflow logic, Telegram webhook, intent routing, onboarding, program gen orchestration | Already operational at https://n8n.erasmus.casa; established in project; handles async naturally |
| Telegram Bot API (via n8n Telegram node) | 7.x (Bot API) | Send/receive Telegram messages, inline keyboards, callbacks | n8n's native Telegram nodes handle all Bot API interactions without code |
| OpenRouter | — | AI gateway for all three tiers | Single API; model-agnostic; cost tracking built-in; already integrated in Phase 1 batch-embeddings workflow |
| Supabase REST API | 2.x | Reads/writes from n8n workflows to user_profiles, workout_programs, etc. | n8n HTTP Request nodes call Supabase PostgREST endpoints; service_role key stays server-side in n8n |
| Supabase Edge Functions (Deno) | — | `embed` and `search` Edge Functions called by n8n | Already established Deno pattern from `validate-telegram` |

### AI Model Assignments

| Tier | ENV var | Recommended Model | Fallback | Phase 2 Use |
|------|---------|------------------|----------|-------------|
| HARD | `MODEL_HARD` | `anthropic/claude-sonnet-4` | `google/gemini-2.5-pro` | Program generation, profile analysis at onboarding completion |
| MEDIUM | `MODEL_MEDIUM` | `openai/gpt-4.1-mini` | `google/gemini-2.5-flash` | Conversational onboarding responses, general chat |
| EASY | `MODEL_EASY` | `openai/gpt-4.1-nano` | `google/gemini-2.5-flash-lite` | Intent classification, structured data extraction from user messages |
| TRIVIAL | N/A | No AI | — | BMR/TDEE/macro math, command parsing, database lookups |

### Supporting

| Tool | Purpose | Notes |
|------|---------|-------|
| OpenRouter `response_format: { type: "json_schema" }` | Structured JSON output for program generation | Prevents free-form text that breaks parsing; supported by all HARD-tier models |
| n8n Code node (JavaScript) | TDEE calculation, input validation, MEV/MRV checking, cost logging | Deterministic logic that must not involve AI |
| n8n Error Trigger node | Catch all workflow failures | Required from day one per PITFALLS.md |

---

## Architecture Patterns

### n8n Workflow Structure

```
n8n/
├── Workflow 1: Message Router          # Telegram Trigger → intent classify → route
├── Workflow 2: Onboarding Agent        # Called by router; manages 9-step state machine
├── Workflow 3: Program Generator       # Called after onboarding_completed=TRUE
├── Workflow 4: Command Handler         # Handles /commands that need stub responses (Phase 2)
└── Workflow 0: Error Trigger           # Global error catcher; sends admin Telegram alert
```

### Pattern 1: Onboarding State Machine

**What:** `public.users.onboarding_step` is the single source of truth for where a user is. On each incoming message, the Onboarding workflow reads the current step, processes the answer, writes to `user_profiles`, and advances the step.

**Step sequence:**
```
welcome → personal_data → goals → experience → schedule → equipment →
nutrition (skippable) → lifestyle (skippable) → limitations (skippable) → confirmation
```

**When to use:** Any time `intent == 'onboarding'` OR `onboarding_completed == false`.

**State read pattern (n8n HTTP Request → Supabase):**
```
GET /rest/v1/users?telegram_id=eq.{chat_id}&select=onboarding_step,onboarding_completed
Authorization: Bearer {SUPABASE_SERVICE_ROLE_KEY}
```

**Step advance pattern:**
```
PATCH /rest/v1/users?telegram_id=eq.{chat_id}
Body: { "onboarding_step": "goals" }
```

**Profile write pattern (upsert on user_id):**
```
POST /rest/v1/user_profiles?on_conflict=user_id
Body: { "user_id": "{uuid}", "age": 28, "gender": "male", ... }
Prefer: resolution=merge-duplicates
```

### Pattern 2: Two-Step Exercise ID Resolution for Program Generation

**What:** Never ask the AI to produce exercise IDs directly. Build a filtered exercise list first, inject it as context, then validate post-generation.

**Step 1 — Build filtered list (n8n Code node):**
```javascript
// Filter exercises by user's equipment and experience level
// Query: SELECT id, name, muscle_group_primary, equipment_required, difficulty
// WHERE equipment_required && '{barbell,dumbbells}'
// AND difficulty IN ('beginner','intermediate')  -- based on training_experience
// LIMIT 120  -- keep prompt context manageable
```

**Step 2 — Inject into HARD-tier prompt:**
```
AVAILABLE EXERCISES (use ONLY these exercise_id values):
[{"id":"uuid-1","name":"Barbell Bench Press","muscle":"chest","equipment":["barbell","flat_bench"]}, ...]
```

**Step 3 — Post-generation validation (n8n Code node):**
```javascript
const exerciseIds = program.weeks.flatMap(w =>
  w.sessions.flatMap(s => s.exercises.map(e => e.exercise_id))
);
const uniqueIds = [...new Set(exerciseIds)];
// Query Supabase: SELECT id FROM exercises WHERE id = ANY('{uuid1,uuid2,...}')
// If count(returned) != uniqueIds.length → reject and retry with explicit error in prompt
```

**When to use:** Every program generation call, no exceptions.

### Pattern 3: Async Program Generation

**What:** Program generation takes 20-60 seconds. The bot must not appear frozen.

**Flow:**
```
1. User confirms profile → n8n triggers Program Generator workflow
2. Immediately: bot sends "Generating your program... this takes about 30 seconds"
3. n8n executes HARD-tier OpenRouter call (blocking within the workflow)
4. On success: validate → insert to DB → send program overview via Telegram
5. On failure: retry up to 3 times → if all fail, send error message to user
```

**n8n pattern:** Use the "Respond Immediately" sub-flow with a Wait node or simply let the long-running HTTP Request node complete before sending the Telegram result message. n8n workflows are not bound by Edge Function timeouts.

### Pattern 4: TDEE and Macro Calculation (TRIVIAL — Code Node)

```javascript
// Mifflin-St Jeor BMR
function calculateBMR(weight_kg, height_cm, age, gender) {
  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age;
  return gender === 'male' ? base + 5 : base - 161;
}

// Activity multipliers
const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9
};

// TDEE = BMR * activity + (training_days * 200)
function calculateTDEE(bmr, occupation_activity, training_frequency) {
  return Math.round(bmr * ACTIVITY_MULTIPLIERS[occupation_activity] + training_frequency * 200);
}

// Macro targets by goal
const MACRO_TARGETS = {
  bulk:     { cal_delta: +400,  protein: 1.8, fat: 0.8 },
  cut:      { cal_delta: -500,  protein: 2.2, fat: 0.7 },
  recomp:   { cal_delta: 0,     protein: 2.0, fat: 0.8 },
  maintain: { cal_delta: 0,     protein: 1.6, fat: 0.8 },
  general_fitness: { cal_delta: 0, protein: 1.6, fat: 0.8 },
  athlete:  { cal_delta: +200,  protein: 2.0, fat: 0.9 }
};
// carbs_g = (target_calories - protein_g*4 - fat_g*9) / 4
```

### Pattern 5: Per-Call Cost Logging

Every AI HTTP Request node in n8n must be followed by a cost-logging Code node that writes to `conversation_history`:

```javascript
// After OpenRouter HTTP Request returns
const usage = $json.usage;
const model = $json.model;

// OpenRouter provides approximate cost in response headers or body
// Fallback: estimate from token counts
const COST_PER_1K = {
  'anthropic/claude-sonnet-4': { input: 0.003, output: 0.015 },
  'openai/gpt-4.1-mini': { input: 0.0004, output: 0.0016 },
  'openai/gpt-4.1-nano': { input: 0.0001, output: 0.0004 }
};

const cost = (usage.prompt_tokens / 1000 * COST_PER_1K[model].input) +
             (usage.completion_tokens / 1000 * COST_PER_1K[model].output);

// POST /rest/v1/conversation_history
// Body: { user_id, role: 'assistant', content, model_used: model,
//         tokens_input: usage.prompt_tokens, tokens_output: usage.completion_tokens,
//         cost_usd: cost, intent: 'program_generation' }
```

### Pattern 6: MEV/MRV Volume Constants

These are hardcoded constants injected into the program generation prompt and re-validated post-generation. The STATE.md notes: "MEV/MRV constants table values need sourcing from training science literature during Phase 2 planning."

**Evidence-based values (from Israetel/Renaissance Periodization, Schoenfeld):**

```javascript
const MEV_MRV = {
  beginner: {
    chest:     { mev: 8,  mrv: 16 },
    back:      { mev: 8,  mrv: 18 },
    quads:     { mev: 8,  mrv: 16 },
    hamstrings:{ mev: 6,  mrv: 12 },
    glutes:    { mev: 4,  mrv: 12 },
    shoulders: { mev: 6,  mrv: 14 },
    biceps:    { mev: 6,  mrv: 14 },
    triceps:   { mev: 6,  mrv: 14 },
    core:      { mev: 6,  mrv: 16 },
    calves:    { mev: 6,  mrv: 16 }
  },
  intermediate: {
    chest:     { mev: 10, mrv: 20 },
    back:      { mev: 10, mrv: 22 },
    quads:     { mev: 10, mrv: 20 },
    hamstrings:{ mev: 8,  mrv: 16 },
    glutes:    { mev: 6,  mrv: 16 },
    shoulders: { mev: 8,  mrv: 18 },
    biceps:    { mev: 8,  mrv: 18 },
    triceps:   { mev: 8,  mrv: 18 },
    core:      { mev: 8,  mrv: 20 },
    calves:    { mev: 8,  mrv: 20 }
  },
  advanced: {
    chest:     { mev: 12, mrv: 24 },
    back:      { mev: 14, mrv: 26 },
    quads:     { mev: 12, mrv: 24 },
    hamstrings:{ mev: 10, mrv: 20 },
    glutes:    { mev: 8,  mrv: 20 },
    shoulders: { mev: 10, mrv: 22 },
    biceps:    { mev: 10, mrv: 26 },
    triceps:   { mev: 10, mrv: 22 },
    core:      { mev: 10, mrv: 25 },
    calves:    { mev: 10, mrv: 26 }
  }
};
```

**Confidence:** MEDIUM — these ranges are consistent with Israetel's published RP guidelines and Schoenfeld's research. The exact MRV upper bounds are individual; these are conservative population-level ceilings. Adequate for Phase 2 program generation.

### Pattern 7: Exponential Backoff Retry (n8n)

n8n has built-in retry settings on HTTP Request nodes (Settings tab → "On Error: Retry"). Configure:
- Retry on: `500, 502, 503, 429` status codes
- Max retries: 3
- Wait between retries: 1000ms → 3000ms → 9000ms (set via "Retry Interval" + manual scaling or Code node loop)

For the Code node loop pattern (more control):
```javascript
async function callWithRetry(url, body, maxRetries = 3) {
  const delays = [1000, 3000, 9000];
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await $helpers.httpRequest({ url, body, method: 'POST' });
    } catch (e) {
      if (i === maxRetries - 1) throw e;
      await new Promise(r => setTimeout(r, delays[i]));
    }
  }
}
```

### Recommended Project Structure (n8n workflow names)

```
n8n workflows/
├── [Phase2-0] Error Trigger              # FIRST: global error catcher
├── [Phase2-1] Message Router             # SECOND: all incoming Telegram updates
├── [Phase2-2] Onboarding Agent           # Called when intent=onboarding or step<complete
├── [Phase2-3] Program Generator          # Called on onboarding_completed transition
└── [Phase2-4] Command Stubs              # /workout, /log, /weight, etc. → "coming soon" or read-only
```

### Anti-Patterns to Avoid

- **Asking AI to produce exercise IDs without grounding:** Always pre-filter exercises and inject as context. Never trust a hallucinated UUID.
- **Synchronous program generation:** Never make the user wait silently for 30+ seconds. Send the "Generating..." message first.
- **Storing MEV/MRV only in the prompt:** Hard cap enforcement must happen in a Code node, not only in the prompt. LLMs ignore constraints under pressure.
- **Skipping cost logging on any AI call:** Every HTTP Request node calling OpenRouter must be followed by a cost-write to `conversation_history`.
- **Using onboarding_step to skip validation:** The router must still validate inputs even if the step is known. Malicious or malformed input can arrive at any step.
- **Single-step program insertion:** Insert `workout_programs` first, get the ID, then insert `workout_sessions`, get IDs, then insert `workout_exercises`. Maintain FK order.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Telegram message sending with inline keyboards | Custom HTTP client with keyboard serialization | n8n Telegram node (built-in) | Handles keyboard serialization, message splitting (>4096 chars), reply_to, chat_id routing |
| Exponential backoff retry | Custom retry loop in every workflow | n8n HTTP Request node "On Error: Retry" setting + configured delays | Built-in, reliable, logs retries in execution history |
| Structured JSON output from OpenRouter | Prompt-only JSON requests | `response_format: { type: "json_schema", json_schema: { schema: {...} } }` | Guaranteed parseable JSON; eliminates markdown fences in responses |
| HMAC-SHA256 for Telegram auth | Custom HMAC implementation | Already done — `validate-telegram` Edge Function deployed in Phase 1 | Phase 1 artifact; do not duplicate |
| Exercise semantic search | Manual string matching | `hybrid_exercise_search()` Supabase function (deployed in Phase 1, migration 003) | pgvector + FTS already working; call via HTTP from n8n |
| BMR/TDEE calculation | AI model call | n8n Code node with Mifflin-St Jeor formulas | TRIVIAL tier; deterministic; zero AI cost; faster |

**Key insight:** In this phase, hand-rolling means writing custom n8n Code node logic when n8n's native nodes already handle the problem. Use Telegram nodes for all Telegram operations, HTTP Request nodes for all Supabase/OpenRouter operations.

---

## Common Pitfalls

### Pitfall 1: LLM Generates Exercise IDs That Don't Exist (CRITICAL)

**What goes wrong:** The HARD-tier model generates program JSON with `exercise_id` values that are plausible UUIDs but don't exist in `public.exercises`. Programs insert successfully (no FK constraint on generation context), but workout sessions fail to load exercise details.

**Why it happens:** LLMs fabricate plausible-looking IDs even when explicitly told to use only provided IDs. Without a post-generation validation step, phantom IDs silently enter the database.

**How to avoid:**
1. Filter exercises to user's equipment/experience BEFORE building the prompt — inject only ~80-120 exercises
2. Post-generation: JOIN generated IDs against exercises table; reject if any are missing
3. On rejection: retry generation with error message appended to prompt: "The following exercise_ids were invalid: [...]. Use ONLY IDs from the provided list."
4. After 3 failed validations: fall back to a subset of the most common exercises for the user's profile

**Warning signs:** Programs insert to DB but workout sessions show "exercise not found".

### Pitfall 2: Volume Exceeds MEV/MRV Without Hard Cap

**What goes wrong:** The AI generates a program with 28 sets of chest per week for a beginner. The user overtrained and quits.

**Why it happens:** LLMs understand MEV/MRV conceptually but do not enforce mathematical constraints reliably in structured output.

**How to avoid:**
- Inject the MEV/MRV constants table into the generation prompt
- Run a Code node validator after generation that sums sets per muscle group per week
- Reject the program if any muscle exceeds MRV; include the violation in the retry prompt

### Pitfall 3: n8n Workflow Fails Silently During Onboarding/Program Generation

**What goes wrong:** OpenRouter returns a 429 rate limit during onboarding step 5 at 2 AM. The workflow fails. The user comes back the next day and is stuck with `onboarding_step = 'schedule'` but no bot response.

**Why it happens:** n8n fails silently without an Error Trigger node. No retry, no user notification.

**How to avoid:**
- Build the Error Trigger workflow FIRST before any other workflow
- Error Trigger: catch all errors → send admin Telegram alert with workflow name + user telegram_id + error message
- Store a `last_error` or `job_status` on user row if the failure blocks a critical path
- The Error Trigger + retry handling together with cost logging should be built in a "plumbing wave" before any user-facing logic

### Pitfall 4: onboarding_step State Corrupted by Interruptions

**What goes wrong:** User is on step `equipment` (step 6), sends a random message like "What's the best protein powder?". The Message Router classifies it as `ask_question`, calls a non-existent AI handler, crashes, and the user's step is now corrupted or stuck.

**Why it happens:** The Message Router must check `onboarding_completed` AND `onboarding_step` BEFORE intent classification. If the user is mid-onboarding, most intents should be intercepted.

**How to avoid:**
- Router logic (pseudocode):
  ```
  1. Check users.onboarding_completed
  2. If FALSE → pass to Onboarding Agent regardless of intent
     (Onboarding Agent handles the interruption gracefully: "I'll answer that after we finish your profile! Now, about your equipment...")
  3. If TRUE → classify intent normally and route
  ```
- This means onboarding always takes priority over intent classification when incomplete

### Pitfall 5: Telegram Message Length > 4096 Characters

**What goes wrong:** The program overview message contains a full 4-week program in one Telegram message, exceeding the 4,096-character limit. The Bot API returns a 400 error and the message is silently dropped.

**Why it happens:** Developers write one message containing all program detail instead of using the "overview + drill-down" pattern.

**How to avoid:**
- The overview message must only contain: program name, split type, duration, days/week, one-line per day ("Day 1: Push — 5 exercises")
- Each "Show Day X" button reveals the day's exercise detail in a separate message
- Always check message length before sending; split at sentence boundaries if > 3000 chars (buffer below 4096)

### Pitfall 6: Program DB Insertion Order Violates FK Constraints

**What goes wrong:** Code inserts `workout_exercises` rows before the `workout_sessions` rows they reference. Supabase returns FK violation errors.

**Why it happens:** Generated JSON has all data available; developers write a flat INSERT loop without respecting FK hierarchy.

**How to avoid:** Strict insertion order:
```
1. INSERT workout_programs → capture program_id
2. For each session: INSERT workout_sessions (with program_id) → capture session_id
3. For each exercise in session: INSERT workout_exercises (with session_id)
```

---

## Code Examples

### Example 1: Intent Classification Prompt (EASY tier)

```
// Source: FitCoach-AI-v3-Project-Plan.md §5 + adapted for n8n Code node context

SYSTEM: You are a message classifier for a fitness coaching bot. Classify the user's message into exactly one intent.

INTENTS:
onboarding - User is in onboarding flow OR asking to start/redo onboarding
start_workout - User wants to begin today's workout session
log_set - User is logging a set (e.g., "80kg x 8 rpe 8")
log_meal - User is logging food intake
log_weight - User is logging their weight
view_program - User wants to see their current program
view_progress - User wants progress summary
view_nutrition - User wants today's macro summary
ask_question - User is asking a fitness/nutrition question
modify_program - User wants to change their program
substitute_exercise - User wants to swap an exercise
generate_recipe - User wants a recipe
general_chat - General conversation not fitting other categories
unknown - Cannot determine intent

USER MESSAGE: {message_text}

Respond with ONLY the intent string, no explanation.
```

### Example 2: Program Generation Prompt Structure (HARD tier)

```
// Source: FitCoach-AI-v3-Project-Plan.md §18

You are an expert strength and conditioning coach. Generate a 4-week hypertrophy
mesocycle for this user. Weeks 1-3 progressive overload, Week 4 deload (~50% volume).

USER PROFILE:
{user_profile_json}

AVAILABLE EXERCISES (use ONLY exercise_id values from this list):
{filtered_exercises_json}

CONSTRAINTS:
- Training {frequency} days/week on {available_days}
- Session duration: ~{session_duration} minutes
- Experience: {training_experience}
- Phase: hypertrophy
- Injuries/limitations: {injuries_and_limitations}

VOLUME GUIDELINES (sets per muscle per week, weeks 1-3):
{mev_mrv_for_experience_level}

DELOAD (week 4): All sets reduced to ~50% of week 3 volume. Same exercises, RPE 5-6.

OUTPUT: Return ONLY valid JSON matching this schema exactly. No markdown, no explanation.
{program_json_schema}
```

### Example 3: Supabase REST API Call from n8n (program upsert)

```javascript
// Source: established n8n HTTP Request pattern from batch-embeddings.json
// n8n HTTP Request node configuration:

URL: https://{SUPABASE_URL}/rest/v1/workout_programs
Method: POST
Headers:
  apikey: {SUPABASE_SERVICE_ROLE_KEY}
  Authorization: Bearer {SUPABASE_SERVICE_ROLE_KEY}
  Content-Type: application/json
  Prefer: return=representation
Body:
{
  "user_id": "{{ $json.user_id }}",
  "program_name": "{{ $json.program.program_name }}",
  "program_type": "{{ $json.program.split_type }}",
  "phase": "hypertrophy",
  "start_date": "{{ $now.toISODate() }}",
  "weeks_duration": 4,
  "frequency": "{{ $json.user_profile.training_frequency }}"
}
```

### Example 4: Onboarding Summary Card (Telegram message format)

```
// Formatted summary card text (Telegram MarkdownV2 format)
// Sent at step: confirmation

*Your Profile Summary*

*Personal:* 28M, 82kg, 178cm
*Goal:* Muscle building (bulk) — target +5kg in 16 weeks
*Experience:* Intermediate (2 years)
*Schedule:* 4 days/week — Mon, Tue, Thu, Sat
*Equipment:* Barbell, dumbbells, cable machine, pull-up bar
*Split preference:* Push/Pull/Legs

*Calculated Targets:*
BMR: 1,847 kcal
TDEE: 2,890 kcal
Target: 3,290 kcal (+400 surplus)
Protein: 164g | Fat: 66g | Carbs: 388g

*Limitations:* Right shoulder impingement — no overhead pressing

Inline keyboard buttons:
[Edit Personal] [Edit Goals] [Edit Schedule]
[Edit Equipment] [Edit Limitations]
[Confirm & Generate Program]
```

### Example 5: Error Trigger Workflow Admin Alert

```javascript
// n8n Error Trigger node → Code node → Telegram HTTP Request

const errorData = $input.first().json;
const message = `
FITCOACH ERROR

Workflow: ${errorData.workflow.name}
Node: ${errorData.execution.lastNodeExecuted}
Error: ${errorData.execution.error.message}
User TG ID: ${errorData.execution.variables?.telegram_id ?? 'unknown'}
Time: ${new Date().toISOString()}

Check n8n execution: ${errorData.execution.id}
`;

// Send to admin Telegram chat
return [{
  json: {
    chat_id: process.env.ADMIN_TELEGRAM_CHAT_ID,
    text: message
  }
}];
```

---

## State of the Art

| Old Approach | Current Approach | Phase Context | Impact |
|--------------|------------------|---------------|--------|
| grammY bot process with webhooks | n8n Telegram Trigger node handles everything | Phase 2 locked decision | No Node.js runtime needed; visual debugging in n8n; simpler ops |
| Full program generation in one synchronous message | Async: "Generating..." → result when ready | CONTEXT.md decision | Better UX; handles 30-60s generation time without user abandonment |
| OpenAI function calling for structured output | OpenRouter `response_format: json_schema` | 2024-2025 standard | Works across models (Claude, GPT-4, Gemini); consistent JSON |
| n8n without error handling | Error Trigger + retries from day one | Pitfall documented | Silent failures eliminated; critical for onboarding flow integrity |
| Single n8n workflow for all bot logic | Separate workflows per responsibility | Operational best practice | Easier debugging; independent retry; separate execution history |

**Deprecated/outdated:**
- Telegraf: Slower TypeScript support; less active; grammY is the current standard (but grammY not needed in Phase 2 — n8n handles all bot I/O)
- LangChain.js for orchestration: Not needed; n8n is the orchestrator for this phase
- Inline OpenAI/Anthropic SDKs: All calls go through OpenRouter HTTP Request nodes in n8n

---

## Open Questions

1. **OpenRouter per-key credit limit configuration**
   - What we know: OpenRouter supports per-API-key credit limits
   - What's unclear: Current dashboard UI for configuring limits; whether n8n HTTP Request headers pass through OpenRouter's cost metadata in response body
   - Recommendation: Check OpenRouter dashboard at implementation time; if cost not in response body, estimate from token counts using published pricing

2. **n8n retry backoff configuration — native vs Code node**
   - What we know: n8n HTTP Request nodes have a built-in retry setting; the interval is configurable
   - What's unclear: Whether native retry supports custom escalating delays (1s/3s/9s) or only fixed intervals
   - Recommendation: If native only supports fixed interval, implement backoff in a Code node loop; document the choice in workflow notes

3. **Telegram callback_data size limit for inline keyboards**
   - What we know: Telegram limits `callback_data` to 64 bytes per button
   - What's unclear: How to encode "Edit [section]" callbacks that reference onboarding section + user state without exceeding the limit
   - Recommendation: Use short codes (e.g., `"edit_p"` for personal, `"edit_g"` for goals) in callback_data; decode in the router

4. **Program generation retry: full re-generation vs. patch**
   - What we know: After exercise ID validation fails, we should retry
   - What's unclear: Whether to send the entire prompt again or a smaller patch prompt with just the invalid IDs
   - Recommendation: First retry = patch prompt (cheaper); second retry = full regeneration; third failure = fallback to preset template

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | None deployed — Phase 2 is pure n8n workflows |
| Config file | N/A — n8n workflows are tested via n8n execution history |
| Quick run command | Manual: trigger workflow via n8n UI with test payload |
| Full suite command | Shell scripts in `scripts/` calling n8n webhook endpoints |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ONBR-01 | User completes all 9 onboarding sections | Integration (manual n8n trigger) | `bash scripts/test-onboarding.sh` | ❌ Wave 0 |
| ONBR-02 | BMR/TDEE/macros calculated correctly for known inputs | Unit (Code node logic) | `node scripts/test-tdee.js` | ❌ Wave 0 |
| ONBR-03 | Summary card sent with correct data + buttons | Integration (manual) | Manual n8n test execution | N/A |
| TGBT-01 | Intent classification routes correctly for all 13 intents | Unit (EASY model) | `node scripts/test-intent.js` | ❌ Wave 0 |
| TGBT-02 | All 11 commands return a response (not silence) | Integration | `bash scripts/test-commands.sh` | ❌ Wave 0 |
| TGBT-03 | HARD/MEDIUM/EASY model env vars used for respective calls | Integration | Check n8n execution logs | Manual |
| WKPR-01 | Generated program has 4 weeks, correct structure | Integration | `bash scripts/test-program-gen.sh` | ❌ Wave 0 |
| WKPR-02 | All exercise_ids in generated program exist in exercises table | Integration | `node scripts/validate-program-ids.js` | ❌ Wave 0 |
| WKPR-03 | Program respects equipment/experience/injuries | Integration (manual review) | Manual spot check | Manual |
| WKPR-04 | Sets per muscle per week within MEV-MRV bounds | Unit (validator logic) | `node scripts/test-volume-validator.js` | ❌ Wave 0 |
| AUTO-04 | Error Trigger fires on intentional workflow failure | Integration | Manual: break a node, verify alert | Manual |
| AUTO-05 | Cost logged to conversation_history after each AI call | Integration | `node scripts/test-cost-logging.js` | ❌ Wave 0 |
| ERRH-01 | Retries fire on 429/500 OpenRouter errors | Integration (mock) | Manual: mock OpenRouter 429 | Manual |
| ERRH-02 | User-facing error message sent, not raw error | Integration | Manual: trigger AI failure, read Telegram | Manual |
| ERRH-03 | Invalid input rejected with re-prompt | Unit | `node scripts/test-input-validation.js` | ❌ Wave 0 |

### Sampling Rate

- **Per workflow save:** Run relevant unit tests against extracted Code node logic
- **Per wave merge:** Run full integration suite (`bash scripts/test-phase2.sh`)
- **Phase gate:** All script tests pass + manual end-to-end onboarding completes before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `scripts/test-onboarding.sh` — simulates complete 9-step onboarding via webhook
- [ ] `scripts/test-tdee.js` — unit tests for BMR/TDEE/macro math against known values
- [ ] `scripts/test-intent.js` — sends sample messages, verifies intent classification
- [ ] `scripts/test-commands.sh` — sends all 11 commands, verifies non-empty response
- [ ] `scripts/test-program-gen.sh` — triggers program generation, validates JSON structure
- [ ] `scripts/validate-program-ids.js` — JOINs generated IDs against exercises table
- [ ] `scripts/test-volume-validator.js` — unit tests MEV/MRV validator Code node logic
- [ ] `scripts/test-cost-logging.js` — verifies conversation_history row written after AI call

---

## Sources

### Primary (HIGH confidence)

- `FitCoach-AI-v3-Project-Plan.md` §5, §9, §10, §11, §18, §19 — Complete workflow specs, onboarding flow, program generation prompt, error handling requirements; authored for this project
- `supabase/migrations/001_initial_schema.sql` — Deployed schema with exact column names, types, constraints for all 16 tables
- `supabase/migrations/003_functions.sql` — `hybrid_exercise_search` and `hybrid_kb_search` with NULL-embedding OR logic
- `supabase/functions/validate-telegram/index.ts` — Established Deno Edge Function pattern with service_role client
- `.planning/research/PITFALLS.md` — Pitfalls 1 (phantom exercise IDs), 2 (MEV/MRV), 7 (cost routing), 9 (n8n silent failures) all directly apply to this phase
- `.planning/research/STACK.md` — Verified versions, established patterns, n8n async guidance

### Secondary (MEDIUM confidence)

- Israetel / Renaissance Periodization MEV-MRV guidelines (2017-2022) — population-level volume landmarks; individual MRV varies; conservative ceilings used
- OpenRouter docs — `response_format: json_schema` support confirmed for Claude, GPT-4, Gemini models
- n8n docs — Error Trigger node, HTTP Request node retry settings

### Tertiary (LOW confidence)

- OpenRouter response body cost metadata — whether `x-openrouter-credits-used` or equivalent is returned per-call; needs verification at implementation time
- Exact n8n HTTP Request retry interval configuration — whether escalating delays require Code node or can be configured natively

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all technology choices locked in CONTEXT.md and validated in Phase 1
- Architecture patterns: HIGH — canonical project plan provides complete specifications including SQL, prompt templates, and workflow specs
- Pitfalls: HIGH — directly sourced from PITFALLS.md (Phase 1 research artifact) and confirmed by project plan error handling section
- MEV/MRV constants: MEDIUM — based on published RP/Schoenfeld guidelines; individual variation exists; conservative values used

**Research date:** 2026-03-21
**Valid until:** 2026-04-21 (30 days — stable domain; n8n and OpenRouter APIs are stable)
