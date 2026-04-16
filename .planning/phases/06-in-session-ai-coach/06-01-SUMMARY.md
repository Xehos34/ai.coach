---
phase: 06-in-session-ai-coach
plan: 01
subsystem: coach-chat-backend
tags: [edge-function, streaming, rag, schema-migration, openrouter]
dependency_graph:
  requires: [001_initial_schema, 003_functions, transport.ts, supabase-client.ts]
  provides: [coach-chat-edge-function, streaming-helper, conversation-history-fks]
  affects: [conversation_history, coach-tab-ui]
tech_stack:
  added: [text-embedding-3-small-for-rag, sse-streaming-via-transformstream]
  patterns: [openrouter-streaming-proxy, bearer-jwt-auth, kb-rag-pipeline]
key_files:
  created:
    - supabase/migrations/015_phase6_coach_chat.sql
    - supabase/functions/_shared/llm/streaming.ts
    - supabase/functions/coach-chat/index.ts
  modified: []
decisions:
  - "Reuse conversation_history with intent='coach_session' discriminator (not a new table)"
  - "Non-fatal KB RAG: embedding/search errors logged but don't block chat"
  - "Cost estimation uses gemini-2.5-flash pricing: $0.15/Mtok input, $0.60/Mtok output"
  - "TransformStream for SSE pipe + accumulation (not Supabase Realtime channels)"
metrics:
  duration: 5 min
  completed: 2026-04-16
  tasks_completed: 2
  tasks_total: 2
  files_created: 3
  files_modified: 0
---

# Phase 6 Plan 01: Coach Chat Backend Infrastructure Summary

Streaming SSE Edge Function for in-session AI coach with KB RAG, JWT auth, and conversation persistence to conversation_history with workout session and program FK linkage.

## What Was Built

### Task 1: Schema Migration (ee7d90f)
Added two nullable FK columns to `conversation_history`:
- `workout_session_id UUID` referencing `workout_sessions(id)` with ON DELETE SET NULL
- `program_id UUID` referencing `workout_programs(id)` with ON DELETE SET NULL
- Partial indexes on both columns (WHERE NOT NULL) for efficient coach message queries
- Migration applied to live DB and verified via information_schema query

### Task 2: Streaming Helper + Edge Function (501570e)

**`_shared/llm/streaming.ts`** - Shared streaming helper:
- Calls OpenRouter with `stream: true`, returns raw Response with ReadableStream body
- Default model: `google/gemini-2.5-flash` (MEDIUM tier), maxTokens 800, temperature 0.7
- Conversation window capped to last 10 messages (COACH-06 cost control)

**`coach-chat/index.ts`** - Full Edge Function:
- CORS preflight matching generate-program pattern
- Bearer JWT auth via `supabase.auth.getUser(token)` (T-06-01)
- Input validation: messages array format, role/content types (T-06-03)
- KB RAG: OpenAI text-embedding-3-small embedding generation, then `hybrid_kb_search` RPC with top 3 results (COACH-02)
- System prompt builder with current session, recent history, program summary, user profile, KB reference sections (COACH-06, kept compact via JSON.stringify + slice)
- SSE streaming via TransformStream: pipes upstream chunks to client while accumulating full response
- Persistence: inserts both user and assistant messages to conversation_history with workout_session_id, program_id, model_used, token counts, cost estimate, and `intent: 'coach_session'` discriminator
- User ID sourced from verified JWT, not request body (T-06-05)
- maxTokens capped at 800, conversation window at 10 messages (T-06-04)

## Deviations from Plan

None - plan executed exactly as written.

## Decisions Made

1. **Non-fatal KB RAG**: If embedding generation or KB search fails, chat proceeds without knowledge base context (logged to console). This prevents RAG infrastructure issues from blocking the core coaching feature.
2. **TransformStream pattern**: Used TransformStream to both pipe SSE to client and accumulate the full response for persistence, rather than buffering the entire response before sending.
3. **Cost estimation inline**: Gemini 2.5 Flash pricing hardcoded as constants rather than fetched from a config table, matching the existing transport.ts pattern.

## Known Stubs

None - all data paths are wired to real sources.

## Self-Check: PASSED
