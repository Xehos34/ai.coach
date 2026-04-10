---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: planning
stopped_at: Phase 3 context gathered
last_updated: "2026-04-10T09:08:22.486Z"
last_activity: 2026-03-20 — Roadmap created, ready for phase planning
progress:
  total_phases: 4
  completed_phases: 2
  total_plans: 11
  completed_plans: 11
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-20)

**Core value:** Personalized, science-based workout program that adapts weekly based on logged performance, RPE feedback, and recovery signals — replacing the need for a human personal trainer
**Current focus:** Phase 1 — Foundation

## Current Position

Phase: 1 of 4 (Foundation)
Plan: 0 of TBD in current phase
Status: Ready to plan
Last activity: 2026-03-20 — Roadmap created, ready for phase planning

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**
- Total plans completed: 0
- Average duration: -
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: -

*Updated after each plan completion*
| Phase 01-foundation P03 | 3 | 2 tasks | 3 files |
| Phase 01-foundation P01 | 3 | 2 tasks | 6 files |
| Phase 01 P02 | 5 | 2 tasks | 3 files |
| Phase 01-foundation P05 | 15 | 2 tasks | 3 files |
| Phase 01-foundation P04 | 45 | 2 tasks | 5 files |
| Phase 01-foundation P06 | 3 | 2 tasks | 2 files |
| Phase 02-bot-program-generation P02 | 4 | 2 tasks | 2 files |
| Phase 02-bot-program-generation P01 | 5 | 2 tasks | 6 files |
| Phase 02-bot-program-generation P03 | 6 | 1 tasks | 1 files |
| Phase 02-bot-program-generation P04 | 12 | 2 tasks | 1 files |
| Phase 02-bot-program-generation P05 | 4 | 2 tasks | 2 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- All: Supabase as single backend (managed DB + auth + storage + edge functions)
- All: OpenRouter as AI gateway (model-agnostic, three-tier routing)
- Phase 1: Two-client Supabase pattern required from day one (service_role server-side only)
- Phase 2: grammY 1.41.1 (not Telegraf) for Telegram bot framework
- Phase 2: Model routing updated 2026-03-21 — HARD: claude-sonnet-4.6, MEDIUM: gemini-2.5-flash (thinking toggle), EASY: gpt-4.1-nano:floor. Chinese models (DeepSeek V3.2) viable as MEDIUM fallback. ~$0.87/user/month
- Phase 3: React 18 + Vite 5.x for Mini App (do not upgrade to React 19 — TMA SDK compatibility unverified)
- [Phase 01-foundation]: test-rls.sh validates all 16 tables and RLS-enabled count (not just spot-check) for complete enforcement confidence
- [Phase 01-foundation]: test-hybrid-search.sh uses match_threshold=0.0 to bypass similarity filter — smoke-tests function existence, not scoring quality
- [Phase 01-foundation]: test-hnsw-index.sh uses array_fill(0.0, ARRAY[1536])::vector as probe vector — structural EXPLAIN ANALYZE check requiring no embedding service
- [Phase 01-foundation]: Deterministic-password JWT issuance for Telegram Mini App auth — signInWithPassword returns real access_token + refresh_token unlike one-time magiclinks
- [Phase 01-foundation]: getUserByEmail (not listUsers) for user existence check in validate-telegram Edge Function
- [Phase 01-foundation]: Upsert public.users with explicit id: userId and onConflict: id to prevent PK NOT NULL violation on first auth
- [Phase 01]: No HNSW/IVFFlat index in 001 — embedding columns exist as vector(1536) NULL, HNSW index created in 004 after data load
- [Phase 01]: workout_exercises RLS uses EXISTS subquery on workout_sessions — requires idx_sessions_user_date for performance
- [Phase 01]: users table includes link_token/link_token_expires_at for future web-to-Telegram OTP linking (v2 feature, schema support now)
- [Phase 01-foundation]: 53 articles authored inline with real academic citations — HNSW idx_kb_embedding_hnsw placed after all INSERTs in 005; ON CONFLICT DO NOTHING for idempotent runs; embedding column NULL awaiting n8n plan 06
- [Phase 01-foundation]: Generator script approach for exercises.json — 50 hand-crafted + 2937 programmatic entries, avoids output token limits
- [Phase 01-foundation]: hybrid_exercise_search uses OR logic for NULL-embedding fallback so text search works before n8n plan 06 populates embeddings
- [Phase 01-foundation]: HNSW index m=16 ef_construction=64 placed after all INSERTs in 004_seed_exercises.sql for optimal index quality
- [Phase 01-foundation]: n8n batch embedding loop uses noOp nodes as done-branch connectors to avoid splitInBatches count interference with IF node output indexing
- [Phase 01-foundation]: deploy-phase-1.sh uses --no-verify-jwt on supabase functions deploy validate-telegram so the function handles its own HMAC auth without Supabase pre-check
- [Phase 02-bot-program-generation]: Message Router uses placeholder NoOp nodes for Onboarding Agent and Program Generator — downstream plans wire these
- [Phase 02-bot-program-generation]: C:/Program Files/Git/program command makes live Supabase query for active programs rather than static stub
- [Phase 02-bot-program-generation]: Plan spec BMR/macro values contain arithmetic errors — formula is correct (1797.5 male, 626 carbs); tests verify formula output not spec typos
- [Phase 02-bot-program-generation]: Error Trigger workflow active=false by default — user must activate after import and set as errorWorkflow in all other Phase 2 workflows
- [Phase 02-bot-program-generation]: occupation_activity defaults to 'moderate' when lifestyle step is skipped — ensures TDEE calculation never crashes with undefined activity multiplier
- [Phase 02-bot-program-generation]: executeWorkflow node uses waitForSubWorkflow: false — program generation is async; bot sends Generating message immediately without waiting for sub-workflow to complete
- [Phase 02-bot-program-generation]: Insert Sessions uses Code node to compute scheduled_date as start_date + week_offset + day_offset; all 4 weeks inserted in one batch with Prefer: return=representation to capture session_ids
- [Phase 02-bot-program-generation]: Build Generation Prompt is the single re-entry point for both model-tier fallback AND validation retry — both paths carry context flags (_useFallbackModel, _retryCount, _retryPromptAddition)
- [Phase 02-bot-program-generation]: Execute Onboarding (Intent) noOp replaced with executeWorkflow — intent-classified onboarding messages now route correctly to Onboarding Agent sub-workflow
- [Phase 02-bot-program-generation]: Integration test script validates [TODO] absence explicitly — ensures Message Router is fully wired before deployment

### Pending Todos

None yet.

### Blockers/Concerns

- MEV/MRV constants table values need sourcing from training science literature during Phase 2 planning
- USDA API food name matching quality for non-English/branded foods needs validation during Phase 4 implementation
- OpenRouter per-key credit limit configuration needs verification against current dashboard during Phase 2

## Session Continuity

Last session: 2026-04-10T09:08:22.481Z
Stopped at: Phase 3 context gathered
Resume file: .planning/phases/03-mini-app-workout-loop/03-CONTEXT.md
