---
phase: 02-bot-program-generation
plan: "02"
subsystem: n8n-bot-routing
tags: [n8n, telegram, intent-classification, openrouter, routing, commands]
dependency_graph:
  requires:
    - Phase 1 Supabase schema (users.onboarding_completed, users.onboarding_step, conversation_history)
    - Phase 1 n8n batch-embeddings.json JSON structure pattern
  provides:
    - n8n/workflows/phase2-message-router.json (Telegram message ingestion and routing)
    - n8n/workflows/phase2-command-handler.json (all 11 bot command handlers)
  affects:
    - Plan 02-03 (Onboarding Agent — wires into [TODO] Onboarding Agent placeholder)
    - Plan 02-04 (Program Generator — wires into [TODO] Program Generator placeholder)
tech_stack:
  added: []
  patterns:
    - n8n Telegram Trigger node for webhook ingestion
    - n8n Switch node for multi-output routing
    - n8n Execute Workflow node for sub-workflow delegation
    - Supabase REST API HTTP GET for onboarding state lookup
    - OpenRouter EASY-tier HTTP POST for intent classification
    - Per-call cost logging to conversation_history after every AI call
key_files:
  created:
    - n8n/workflows/phase2-message-router.json
    - n8n/workflows/phase2-command-handler.json
  modified: []
decisions:
  - Message Router uses placeholder NoOp nodes for Onboarding Agent and Program Generator outputs — downstream plans wire these
  - Intent classification uses openai/gpt-4.1-nano (EASY tier) via MODEL_EASY env var with fallback default in expression
  - /program command makes live Supabase query for active programs rather than returning static stub — real value for users who complete onboarding
  - Command Switch uses 12 outputs (11 commands + fallback) to handle all defined commands plus graceful unknown-command response
  - Execute Onboarding (Intent) at Intent Route output 0 is a NoOp stub — will be replaced in Plan 03 when Onboarding workflow exists
metrics:
  duration_seconds: 248
  completed_date: "2026-03-21"
  tasks_completed: 2
  tasks_total: 2
  files_created: 2
  files_modified: 0
---

# Phase 2 Plan 02: Message Router and Command Handler Summary

Message Router (15 nodes) and Command Handler (16 nodes) n8n workflows providing Telegram webhook ingestion, onboarding-priority routing, EASY-tier OpenRouter intent classification with cost logging, and stub responses for all 11 bot commands.

## Tasks Completed

| # | Task | Commit | Files |
|---|------|--------|-------|
| 1 | Create Message Router n8n workflow | 3724633 | n8n/workflows/phase2-message-router.json |
| 2 | Create Command Handler n8n workflow | 19357e7 | n8n/workflows/phase2-command-handler.json |

## What Was Built

### [Phase2-1] Message Router (15 nodes)

Central nervous system of the bot. Every Telegram update flows through this workflow.

**Flow:**
1. Telegram Trigger receives `message` and `callback_query` updates
2. Extract Message Data code node parses chatId, telegramId, text, isCommand, command, callbackData, firstName
3. Check Onboarding State HTTP GET to Supabase `/rest/v1/users?telegram_id=eq.{id}&select=id,onboarding_completed,onboarding_step`
4. Route Decision code node applies priority routing:
   - Priority 1: `/start` always routes to onboarding
   - Priority 2: `onboarding_completed = false` routes to onboarding regardless of content
   - Priority 3: Commands route to Command Handler
   - Priority 4: Callback queries route by prefix (edit/confirm → onboarding, showday/startprog/swap/regen → program)
   - Priority 5: Free text routes to intent classification
5. Route Switch dispatches to 4 outputs (onboarding, command, intent_classify, program)
6. Classify Intent HTTP POST to OpenRouter with all 13 intent strings, max_tokens=20, temperature=0
7. Log Intent Cost code node calculates cost using COST_PER_1K rates
8. Save Intent Cost HTTP POST to Supabase conversation_history
9. Intent Route switch dispatches to onboarding (stub), command handler, or coming-soon response

**Placeholder nodes:** `[TODO] Onboarding Agent` and `[TODO] Program Generator` are NoOp nodes that Plans 03 and 04 will replace with Execute Workflow nodes.

### [Phase2-4] Command Handler (16 nodes)

Handles all 11 defined bot commands. Called as a sub-workflow by the Message Router.

**Commands:**
- `/start` — Redirects to onboarding with welcome-back message
- `/help` — Returns full command list with descriptions for all 11 commands
- `/program` — Queries Supabase `workout_programs` for active program; displays name, type, week/total, frequency; shows "no program yet" message if none found
- `/workout`, `/log`, `/weight`, `/progress`, `/nutrition`, `/exercises`, `/recipes`, `/settings` — Contextual stub messages with coach tone
- Unknown commands — Directs user to `/help`

All Telegram sends use `parse_mode: HTML` and `api.telegram.org/bot{TOKEN}/sendMessage`.

## Key Design Decisions

**Onboarding takes absolute priority over intent classification.** When `onboarding_completed = false`, the router sends everything to the Onboarding Agent without calling OpenRouter. This prevents wasted EASY-tier API calls and ensures mid-onboarding users never get stuck.

**Cost logging on every AI call.** The Log Intent Cost → Save Intent Cost pair runs after every Classify Intent call. Token counts and calculated cost (from COST_PER_1K rates) are written to `conversation_history` with `role: user` and the classified intent. This is the foundation for the per-user daily cost circuit breaker in later plans.

**`/program` makes a live DB query.** Instead of returning a static "coming soon" stub, the `/program` command queries Supabase for the user's active program. Users who complete onboarding and get a program generated will immediately see their program details from Day 1.

**Placeholder NoOp nodes preserve workflow validity.** Route Switch outputs 0 (onboarding) and 3 (program) connect to NoOp placeholder nodes rather than being left disconnected. This makes the workflow importable and executable in n8n today, with clear `[TODO]` naming to guide downstream plan wiring.

## Deviations from Plan

None — plan executed exactly as written.

## Environment Variables Required

Both workflows reference these n8n environment variables (must be configured in n8n settings before activating):
- `SUPABASE_URL` — Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (server-side only)
- `OPENROUTER_API_KEY` — OpenRouter API key
- `MODEL_EASY` — EASY-tier model ID (default: `openai/gpt-4.1-nano`)
- `TELEGRAM_BOT_TOKEN` — Telegram bot token
- `ADMIN_TELEGRAM_CHAT_ID` — Admin chat ID for error notifications

## Self-Check: PASSED

- n8n/workflows/phase2-message-router.json: FOUND
- n8n/workflows/phase2-command-handler.json: FOUND
- .planning/phases/02-bot-program-generation/02-02-SUMMARY.md: FOUND
- Commit 3724633 (Task 1): FOUND
- Commit 19357e7 (Task 2): FOUND
