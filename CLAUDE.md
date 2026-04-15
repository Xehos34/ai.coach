# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project: FitCoach AI

AI fitness coach delivered through a Telegram bot + Mini App (Phase 1) and later a standalone Next.js web app (Phase 2). Generates personalized workout programs, tracks nutrition and progress, runs weekly AI check-ins. Built for Pablo as user #1 but multi-user ready from day one.

Authoritative spec: `FitCoach-AI-v3-Project-Plan.md` (2,100+ lines). `.planning/PROJECT.md` is the living requirement list; `.planning/ROADMAP.md` tracks phase status.

## Architecture

Three backend layers with a deliberate split of responsibilities — understand this split before adding features:

- **Supabase (PostgreSQL + pgvector + pg_trgm)** — single source of truth. All user data, exercises (2,500+), knowledge base, conversation history. Row Level Security is enforced on every user-data table; the service role key is server-side only.
- **Supabase Edge Functions (Deno)** — latency-sensitive real-time work: streaming AI chat, RAG queries, Telegram `initData` validation (`validate-telegram`), embedding generation.
- **n8n workflows** (self-hosted at `https://n8n.erasmus.casa`) — async/batch/scheduled work: Telegram message router, command handler, onboarding agent, program generator, error trigger, batch embeddings. Workflow JSON lives in `n8n/workflows/`.

**AI gateway**: OpenRouter (`https://openrouter.ai/api/v1/chat/completions`) for all models with a three-tier routing strategy (HARD=program generation, MEDIUM=coaching/RAG, EASY=classification/logging, TRIVIAL=pure logic). Embeddings are OpenAI `text-embedding-3-small` (1536 dim). Models are configurable via env vars — never hardcode a provider.

**Hybrid search** (exercises/KB): pgvector cosine similarity + pg_trgm full-text, fused with Reciprocal Rank Fusion. HNSW index on embeddings; verify with `EXPLAIN ANALYZE` when tuning.

**Frontends** (not yet built): Telegram Mini App = React + Vite on Cloudflare Pages, auth via Telegram `initData`. Web app = Next.js 15 on Vercel, Supabase Auth, account-linked to Telegram via `user_telegram_accounts`.

## Repository Layout

- `supabase/migrations/` — ordered SQL (`001_initial_schema.sql` → `005_seed_knowledge_base.sql`). Apply in order via `supabase db push`. Migration 001 defines the full ~20-table schema; 002 is RLS; 003 is functions (TDEE, hybrid search, etc.); 004/005 are seed data.
- `supabase/functions/` — Deno Edge Functions. `_shared/supabase-client.ts` is the shared client helper; `validate-telegram/` validates Telegram `initData` and mints a Supabase JWT using a deterministic password derived from `TELEGRAM_USER_SECRET`.
- `supabase/seed/` — `exercises.json` (2,500+ exercises) and `knowledge_base.json`. These are the input for the `generate-*-sql.js` scripts which emit the migrations.
- `n8n/workflows/` — exported workflow JSON. Phase 2 set: `phase2-message-router`, `phase2-command-handler`, `phase2-onboarding-agent`, `phase2-program-generator`, `phase2-error-trigger`. Plus `batch-embeddings` (Phase 1).
- `scripts/` — deployment and test runners (see commands below).
- `.planning/` — GSD phase workflow: `PROJECT.md`, `ROADMAP.md`, `REQUIREMENTS.md`, `STATE.md`, and `phases/NN-name/` subdirectories with `NN-CONTEXT.md`, `NN-RESEARCH.md`, `NN-NN-PLAN.md`, `NN-NN-SUMMARY.md`, `NN-VERIFICATION.md`, `NN-VALIDATION.md`. Use `/gsd:*` slash commands to drive this workflow.

## Commands

**Deploy Phase 1 (schema + Edge Functions)**:
```bash
bash scripts/deploy-phase-1.sh
```
Requires env: `SUPABASE_PROJECT_REF`, `DATABASE_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_USER_SECRET`, `OPENROUTER_API_KEY`. Regenerates seed SQL, links the project, pushes migrations, and deploys the `validate-telegram` function.

**Regenerate seed SQL from JSON** (required before migrations 004/005):
```bash
node scripts/generate-seed-sql.js    # exercises
node scripts/generate-kb-sql.js      # knowledge base
node scripts/generate-exercises.js   # source exercise data
```

**Phase 1 validation** (requires `DATABASE_URL`):
```bash
bash scripts/verify-phase-1.sh                # full verification
bash scripts/test-rls.sh                       # RLS enforcement
bash scripts/test-exercise-seed.sh             # EXDB-01
bash scripts/test-hnsw-index.sh                # EXDB-02 (EXPLAIN ANALYZE)
bash scripts/test-hybrid-search.sh             # EXDB-03 (RRF fusion)
bash scripts/test-kb-search.sh                 # EXDB-04
```

**Phase 2 tests** (pure Node, no DB):
```bash
bash scripts/test-phase2-full.sh         # runs all three below
node scripts/test-tdee.js                # BMR/TDEE/macro math
node scripts/test-input-validation.js    # onboarding validation
node scripts/test-volume-validator.js    # MEV-MRV weekly volume bounds
bash scripts/test-phase2-quick.sh        # fast subset
bash scripts/test-phase2-integration.sh  # end-to-end (needs live n8n + Supabase)
```

To run a single Phase 2 unit test, invoke the `node scripts/test-*.js` file directly — each is standalone.

**Edge Function tests** (Deno):
```bash
cd supabase/functions/validate-telegram && deno test
```

## Working With n8n

n8n is the project's async orchestration layer, not just a helper. Workflows are the source of truth for bot behavior (message routing, onboarding state machine, program generation). Modify workflow JSON through n8n MCP tools or the UI, then export to `n8n/workflows/`.

- Follow the rules in `~/.claude/rules/n8n.md` (Loop Node output ordering, connection `"type": "main"`, `=` prefix for expressions, partial-update dot notation, etc.).
- Large workflow fetches (`n8n_get_workflow` full mode, `n8n_executions` with data) MUST go through the code-sandbox helper at `~/.claude/scripts/n8n_sandbox_helper.py` — never return raw execution data to the main context.
- Tier 3 keywords (payment, contract, tenant mutations, lease) trigger the full security review process. FitCoach doesn't currently have payment flows, but the rule stands if they're added.

## GSD Phase Workflow

This project uses the GSD phase-based planning system. Phases 1 (Foundation) and 2 (Bot + Program Generation) are complete; phases 3 (Mini App + Workout Loop) and 4 (Nutrition, Progress, Intelligence) are not started. Each phase lives under `.planning/phases/NN-name/` with a fixed document set (CONTEXT → RESEARCH → PLAN → SUMMARY → VERIFICATION → VALIDATION).

When working on a phase, read the corresponding `NN-CONTEXT.md` and latest `NN-NN-PLAN.md` first — they define goals, success criteria, and the current execution state. Use `/gsd:progress` to see what's next, `/gsd:plan-phase` to plan a new phase, `/gsd:execute-phase` to run it.

## Key Constraints

- **Cost ceiling**: AI spend must stay under ~$2/user/month. This drives the three-tier OpenRouter routing and aggressive caching — don't route everything to the flagship model.
- **Security**: RLS on every user-data table; service role key server-side only; never return it to a client. The `validate-telegram` function is the only supported Telegram auth path.
- **Nutrition facts**: meal macros resolve against USDA FoodData Central API — do NOT let the LLM estimate them.
- **Multi-user from day one**: even though Pablo is user #1, no code paths may assume a single-user system.

## MCP Servers Available

- **postgres** — direct DB access to `ai_coach` (host via `POSTGRES_HOST`). Prefer this over shelling to `psql` for reads.
- **n8n-mcp** — workflow CRUD, validation, execution inspection. See sandbox rule above for large payloads.
- **context7** — up-to-date library docs (Supabase, n8n nodes, OpenRouter, Deno).
- **sequential-thinking** — step-by-step reasoning for architectural or debugging work with 3+ interdependent steps.
- **lean-ctx** — mandatory for reads/searches/shell per the global CLAUDE.md; see `.claude/CLAUDE.md`.
