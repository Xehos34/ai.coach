---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: ready_to_plan
stopped_at: Phase 6 complete (06-05 UAT gap closure merged). Phase 3 retroactively marked complete. Next — Phase 7 (Social / XP / Leaderboard).
last_updated: "2026-04-16T20:00:00.000Z"
last_activity: 2026-04-16 -- Phase 6 closed out; Phase 3 ROADMAP row reconciled
progress:
  total_phases: 8
  completed_phases: 6
  total_plans: 35
  completed_plans: 35
  percent: 75
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-20)

**Core value:** Personalized, science-based workout program that adapts weekly based on logged performance, RPE feedback, and recovery signals — replacing the need for a human personal trainer
**Current focus:** Phase 07 — social-xp-leaderboard (ready to plan; no CONTEXT.md yet)

## Current Position

Phase: 07 (social-xp-leaderboard) — READY TO PLAN
Plan: 0 of TBD
Status: Phase 6 complete; awaiting Phase 7 discuss/plan
Last activity: 2026-04-16 -- Phase 6 closed out (06-05 UAT gap closure); Phase 3 ROADMAP row reconciled to Complete

Progress: [███████░░░] 75%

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
| Phase 03 P01 | 18 min | 2 tasks | 11 files |
| Phase 03 P02 | 42 min | 3 tasks | 13 files |
| Phase 5 P1 | 50m | 4 tasks | 4 files |
| Phase 05 P04 | 7 | 4 tasks | 10 files |
| Phase 05 P05 | 45 min | 7 tasks | 17 files |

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
- [Phase 05]: fillDateRange generic helper shared across WeekCalendar, VolumeBars, Heatmap
- [Phase 05]: Navigation locked to /session/:sessionId per CONTEXT decision - no /sessions/:id or /history/:id

### Pending Todos

None yet.

### Blockers/Concerns

- MEV/MRV constants table values need sourcing from training science literature during Phase 2 planning
- USDA API food name matching quality for non-English/branded foods needs validation during Phase 5 implementation (was Phase 4)
- OpenRouter per-key credit limit configuration needs verification against current dashboard during Phase 2
- Phase 4 renumber (2026-04-14): old "Phase 4 Nutrition" → Phase 5. New Phase 4 is "Quality-First Program Generation Pipeline". QUALITY-FRAMEWORK.md + ULTRATHINK-FRAMEWORK.md confirmed present at `.planning/` root. Full GSD retrofit (CONTEXT / RESEARCH / 04-01..04-05 PLANs / 04-01 SUMMARY / VERIFICATION / VALIDATION) completed 2026-04-14 — future streams now tracked via GSD commands.

### Phase 04 — GSD retrofit completed (2026-04-14)

All artifacts now live under `.planning/phases/04-quality-pipeline/`:

- 04-CONTEXT.md — phase framing + 6 locked decisions + success criteria
- 04-RESEARCH.md — problem statement, option space, sport-science source table, LLM-architecture decisions
- 04-01-PLAN.md — Stream A rubric & eval harness — **status: completed (2026-04-14)**
- 04-02-PLAN.md — Stream B deterministic tables — **status: completed (2026-04-14)** — 28/28 Deno tests green
- 04-03-PLAN.md — Stream C golden profiles — status: pending
- 04-04-PLAN.md — Stream D Edge Function decomposition — status: pending
- 04-05-PLAN.md — Stream E production integration — status: pending
- 04-01-SUMMARY.md — Stream A retrofit summary
- 04-VERIFICATION.md — 1/5 plans VERIFIED (Stream A), rest pending
- 04-VALIDATION.md — Nyquist-compliant, 6/6 QUAL reqs have automated verify

Implementation state:

- Stream A: COMPLETE — 29/29 Deno tests green, eval CLI 14/14 on fixture in 2ms
- Stream B: COMPLETE — B1 volume-landmarks ✅, B2 scaffold ✅, B3 split-selection ✅, B4 contraindications ✅, B5 progression ✅, B6 injury-tags ✅, B7 tables.test.ts ✅ (28/28)
- Streams C/D/E: not started
- Code under `supabase/functions/_shared/rubric/` and `supabase/functions/_shared/tables/`
- Deno installed at `C:\Users\Administrator\.deno\bin\deno.exe`

Requirements added (2026-04-14): QUAL-01..QUAL-06 in REQUIREMENTS.md v1 section.

## Session Continuity

Last session: 2026-04-16
Stopped at: Phase 6 complete (06-05 UAT gap closure merged at commit 50d4354). Phase 3 reconciled to Complete (03-VERIFICATION.md shipped; 5/5 automated truths verified, 5 human-device items accepted via live Phase 5/6 deployment). Ready to discuss or plan Phase 7 (Social / XP / Leaderboard).
Resume file: None (stale HANDOFF.json + .continue-here.md cleaned up)
