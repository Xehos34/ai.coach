# Phase 1: Foundation - Context

**Gathered:** 2026-03-20
**Status:** Ready for planning
**Mode:** Auto-selected (recommended defaults)

<domain>
## Phase Boundary

Deploy Supabase database schema with all tables, RLS policies, and extensions (pgvector, pg_trgm, unaccent). Set up dual-path auth (Telegram initData validation + Supabase Auth for web). Seed 2,500+ exercises with embeddings and HNSW index. Seed training science knowledge base with embeddings. Build hybrid search Edge Functions for both exercise and knowledge base queries. This is pure infrastructure — no user-facing UI or bot logic.

</domain>

<decisions>
## Implementation Decisions

### Exercise Data Source & Seeding
- Exercises come from existing database (2,500+ exercises to migrate)
- Full metadata required for every exercise: name, aliases, muscle groups (primary + secondary), equipment required/optional, form cues, common mistakes, breathing pattern, video URL, difficulty, category, movement pattern
- Exercises without video demos should be seeded with video_url = NULL and flagged for later enrichment — do not block seeding on video coverage
- Knowledge base (training science content) seeded in this same phase alongside exercises
- Knowledge base content organized by category: exercise_science, programming, nutrition, recovery, injury (with subcategories)
- Seed data format: JSON files (exercises.json, knowledge_base.json) processed by Supabase migration scripts

### Auth Flow Design
- Telegram auth: Edge Function (`validate-telegram`) validates initData HMAC-SHA256 signature using BOT_TOKEN, checks timestamp freshness, creates or finds user by telegram_id, returns custom Supabase JWT
- Web app auth: Configure Supabase Auth for email/password — set up now but minimal (no web app UI until v2)
- Account linking: telegram_id column on public.users table links Telegram identity to Supabase auth.users
- Future web-to-Telegram linking: OTP token flow where bot sends one-time link to user — design the schema support now, implement the flow in v2
- Two-client Supabase pattern enforced from day one: `supabasePublic` (anon key for client-side), `supabaseAdmin` (service_role for server-side only)
- service_role key NEVER in VITE_ or NEXT_PUBLIC_ env vars — enforce via CI bundle scan

### Embedding & Search Strategy
- Embedding model: OpenAI text-embedding-3-small via OpenRouter (1536 dimensions, ~$0.02/1M tokens)
- HNSW index parameters: m=16, ef_construction=64 for 1536-dimension embeddings
- Verify HNSW index performance with EXPLAIN ANALYZE after seeding — must show index scan, not sequential scan
- Hybrid search RRF fusion weights: 70% vector similarity + 30% full-text (tsvector) score — matches project plan design
- Batch embedding generation via n8n workflow through OpenRouter — total cost ~$0.05 for 2,500 exercises
- Knowledge base uses separate hybrid search function (hybrid_kb_search) with same pattern as exercise search
- Exercise search also uses trigram index (pg_trgm) on name for fuzzy text matching

### Schema Deployment Approach
- Deploy via Supabase migrations (version-controlled, repeatable)
- Migration files ordered: 001_initial_schema.sql, 002_rls_policies.sql, 003_functions.sql, 004_seed_exercises.sql
- Database functions (hybrid_exercise_search, hybrid_kb_search, get_daily_nutrition, calculate_e1rm) in separate migration file for easier iteration
- Deploy to cloud Supabase Pro directly ($25/mo) — no local Supabase setup
- Extensions enabled in first migration: vector, pg_trgm, unaccent

### Claude's Discretion
- Exact migration file splitting beyond the 4 outlined above
- Exercise JSON structure for seed file (as long as it maps to the schema)
- Knowledge base content curation approach (breadth vs depth of training science articles)
- Embedding batch size for n8n workflow
- Error handling for failed embedding generation during seeding

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Database Schema
- `FitCoach-AI-v3-Project-Plan.md` §4 — Complete database schema with all CREATE TABLE statements, RLS policies, indexes, and database functions
- `FitCoach-AI-v3-Project-Plan.md` §6 — RAG system design, hybrid search flow, knowledge base categories

### Auth
- `FitCoach-AI-v3-Project-Plan.md` §7 — Telegram Mini App auth flow (initData validation, HMAC-SHA256, custom JWT)
- `FitCoach-AI-v3-Project-Plan.md` §8 — Web app account linking (OTP token flow)

### Stack & Versions
- `.planning/research/STACK.md` — Validated technology choices with specific versions
- `.planning/research/ARCHITECTURE.md` — Component boundaries, data flow, build order

### Pitfalls to Avoid
- `.planning/research/PITFALLS.md` — Critical pitfalls: service_role exposure, HNSW index timing, RLS silent failures, Telegram initData bypass

### Environment
- `FitCoach-AI-v3-Project-Plan.md` §21 — Environment variables (Supabase, Telegram, OpenRouter keys)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- None — greenfield project, no existing code

### Established Patterns
- None — patterns will be established in this phase

### Integration Points
- Supabase project URL and keys will be used by all subsequent phases (bot, Mini App, web app)
- Edge Functions created here (validate-telegram, search, embed) will be called by Phase 2+ workflows
- Exercise table and hybrid search function are dependencies for Phase 2 (program generation) and Phase 3 (Mini App exercise library)

</code_context>

<specifics>
## Specific Ideas

- Exercise database includes video URLs pointing to YouTube demos — use `react-lite-youtube-embed` in Mini App later
- Knowledge base follows Schoenfeld/Helms/Nuckols methodologies — content should be grounded in evidence-based training science
- USDA FoodData Central food_items table is included in schema but NOT seeded in this phase — seeding happens in Phase 4 when nutrition features are built
- The exercises table search_text tsvector column is auto-generated (STORED) — no manual population needed

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 01-foundation*
*Context gathered: 2026-03-20*
