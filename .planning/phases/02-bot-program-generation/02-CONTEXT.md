# Phase 2: Bot + Program Generation - Context

**Gathered:** 2026-03-21
**Status:** Ready for planning

<domain>
## Phase Boundary

Telegram bot with conversational onboarding (9 sections), AI-generated personalized workout programs, single webhook router with intent classification, three-tier AI model routing via OpenRouter, and operational infrastructure (error handling with retries, per-call cost logging). No Mini App UI, no workout logging, no nutrition — those are Phases 3 and 4.

</domain>

<decisions>
## Implementation Decisions

### Onboarding Conversation Flow
- One question at a time — each message asks one thing, bot confirms each answer before moving on
- Inline keyboards for structured choices (goals, experience level, equipment, days, split preference). Free text only for open-ended fields (name, injuries, notes)
- Non-critical sections are skippable: nutrition preferences, lifestyle, and limitations can be skipped with a "Skip for now" button. Required sections: personal data, goals, experience, schedule, equipment
- After all data collected, bot sends a formatted summary card showing all collected data + calculated BMR/TDEE/macros with inline keyboard buttons for "Edit [section]" and "Confirm & Generate Program"
- Onboarding state managed via `onboarding_step` column in `public.users` table — each response advances the step

### Program Generation Output
- Overview first, drill down on demand: bot sends summary (program name, split type, duration, days/week, high-level day list like "Day 1: Push — 5 exercises") with inline buttons to "Show Day X" for full exercise details
- After showing overview, bot asks "Does this look good?" with options: "Start program", "Swap exercises", "Change split", "Regenerate completely" — targeted adjustments avoid wasting expensive HARD-tier calls
- Programs are 4 weeks (1 mesocycle) with progressive overload in weeks 1-3 and auto-included deload in week 4 (~50% volume)
- Program generation runs asynchronously: bot says "Generating your program... this takes about 30 seconds" then sends result when ready. User can continue chatting during generation

### Bot Personality & Messaging
- Knowledgeable coach tone: confident, encouraging, slightly informal. Uses "you" language, celebrates progress, gives direct instructions. Not overly chatty
- Bot can push back on bad ideas (e.g., "I want to train 7 days" → explains why that's counterproductive and suggests better approach). The bot is an expert, not a yes-machine
- Error messages are honest + actionable: plain language about what went wrong and what to do. Example: "I couldn't generate your program right now — my AI is having a moment. Try again in a minute, or type /help if it keeps happening"
- Functional emojis only: checkmark for confirmations, chart for stats, dumbbell for workouts, warning for errors. No emoji for personality or filler
- English only for Phase 2. `preferred_language` field exists for future i18n

### n8n vs Edge Functions Split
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

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Onboarding System
- `FitCoach-AI-v3-Project-Plan.md` §10 — Complete 9-section onboarding flow with field mapping, TDEE calculation formulas, macro targets by goal type

### Bot Architecture & Commands
- `FitCoach-AI-v3-Project-Plan.md` §7 — Bot commands, menu button config, Mini App pages (for awareness of future integration)

### AI Model Strategy
- `FitCoach-AI-v3-Project-Plan.md` §5 — Three-tier model routing (HARD/MEDIUM/EASY/TRIVIAL), OpenRouter config, intent classification design, cost estimates

### n8n Workflows
- `FitCoach-AI-v3-Project-Plan.md` §9 — Workflow 1 (Message Router), Workflow 2 (Onboarding Agent), Workflow 3 (Program Generator) specifications

### Program Generation
- `FitCoach-AI-v3-Project-Plan.md` §11 — Program generation prompt requirements, output validation rules, set logging format (for future awareness)

### Database Schema
- `FitCoach-AI-v3-Project-Plan.md` §4 — All table schemas, especially user_profiles, workout_programs, workout_sessions, workout_exercises, conversation_history
- `supabase/migrations/001_initial_schema.sql` — Deployed schema with exact column types and constraints

### Auth
- `supabase/functions/validate-telegram/index.ts` — Existing Telegram auth Edge Function (deterministic-password JWT pattern)

### Stack & Pitfalls
- `.planning/research/STACK.md` — Validated technology choices with specific versions
- `.planning/research/PITFALLS.md` — Critical pitfalls to avoid

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `supabase/functions/validate-telegram/index.ts`: Complete Telegram initData validation + Supabase JWT issuance. No changes needed for Phase 2
- `supabase/functions/_shared/supabase-client.ts`: Shared service_role Supabase client for Edge Functions
- `supabase/migrations/001_initial_schema.sql`: All tables deployed — user_profiles, workout_programs, workout_sessions, workout_exercises, conversation_history ready to use
- `supabase/migrations/003_functions.sql`: Database functions including hybrid_exercise_search (needed for exercise filtering during program generation)
- `n8n/workflows/batch-embeddings.json`: Existing n8n workflow pattern to reference for building new workflows

### Established Patterns
- Two-client Supabase pattern: `supabaseAdmin` (service_role) vs `supabasePublic` (anon key) — established in Phase 1
- Deterministic-password auth: Telegram users get `tg{telegram_id}@telegram.local` email + HMAC-derived password
- Edge Functions in Deno with CORS headers pattern
- n8n self-hosted at https://n8n.erasmus.casa

### Integration Points
- n8n Telegram webhook → registers with Telegram Bot API as webhook URL
- n8n → Supabase: HTTP requests to Supabase REST API or direct postgres connection for reading/writing user_profiles, workout_programs, etc.
- n8n → OpenRouter: HTTP Request nodes to `https://openrouter.ai/api/v1/chat/completions` for AI calls
- Program generation output → inserts into workout_programs + workout_sessions + workout_exercises tables
- conversation_history table logs all AI interactions with model, tokens, cost

</code_context>

<specifics>
## Specific Ideas

- Bot should feel like a knowledgeable personal trainer who can say "no" — pushes back on unrealistic requests rather than blindly complying
- Onboarding should feel like a conversation, not a form — one question at a time with inline keyboards for speed
- Program overview in Telegram should be scannable — high-level view with drill-down buttons, not a wall of text
- "Generating your program..." with async delivery feels more natural than making user stare at typing indicator for 30+ seconds

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-bot-program-generation*
*Context gathered: 2026-03-21*
