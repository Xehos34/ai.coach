---
phase: 01-foundation
plan: "06"
subsystem: infra
tags: [n8n, openrouter, embeddings, supabase, pgvector, deployment]

requires:
  - phase: 01-foundation plan 04
    provides: exercises table with HNSW index, generate-seed-sql.js script
  - phase: 01-foundation plan 05
    provides: knowledge_base table with HNSW index, generate-kb-sql.js script, validate-telegram edge function

provides:
  - n8n/workflows/batch-embeddings.json — importable n8n workflow that generates embeddings for all exercises and knowledge_base rows via OpenRouter text-embedding-3-small
  - scripts/deploy-phase-1.sh — one-command deployment script that links Supabase, applies all 5 migrations, deploys validate-telegram Edge Function, and runs full verification suite

affects: [phase-02, phase-03, phase-04]

tech-stack:
  added:
    - n8n workflow (self-hosted at n8n.erasmus.casa) for batch embedding orchestration
    - OpenRouter API (openai/text-embedding-3-small, 1536 dimensions, ~$0.02/1M tokens)
    - Supabase CLI (supabase db push, supabase functions deploy)
  patterns:
    - n8n loop pattern: SELECT WHERE embedding IS NULL LIMIT 100 → batch embed → UPDATE → loop back until none remain
    - HTTP Request node with retry (maxTries=3, waitBetweenTries=2000ms) wrapping external API calls
    - Embedding input construction: concatenate name + description + muscle_group_primary + form_cues with pipe separator for richer semantic content
    - deploy-phase-1.sh prerequisite guard pattern: check all 4 required env vars before any remote operation

key-files:
  created:
    - n8n/workflows/batch-embeddings.json
    - scripts/deploy-phase-1.sh
  modified: []

key-decisions:
  - "n8n loop uses noOp nodes as explicit 'done' branch connectors rather than splitInBatches to avoid off-by-one count issues with the IF node output indexing"
  - "Embedding input for exercises concatenates name + description + muscle_group_primary + form_cues (pipe-separated) for richer semantic representation vs description alone"
  - "Embedding input for knowledge_base concatenates title + content (truncated to 2000 chars) + category + subcategory — content truncated to stay within OpenRouter token limits per item"
  - "deploy-phase-1.sh uses --no-verify-jwt flag on supabase functions deploy validate-telegram so the function can handle its own auth validation without Supabase JWT pre-check"

patterns-established:
  - "n8n batch embedding loop: SELECT (LIMIT 100) → IF (any rows?) → build batch → HTTP POST → map response → UPDATE per row → noOp → loop back to SELECT"
  - "Two-credential pattern for n8n workflows touching Supabase+OpenRouter: 'Supabase Account' (project URL + service_role key) and 'OpenRouter API Key' (Header Auth)"

requirements-completed: [EXDB-02]

duration: 3min
completed: "2026-03-21"
---

# Phase 1 Plan 06: Deploy & Batch Embeddings Summary

**n8n batch embedding workflow (OpenRouter text-embedding-3-small) and one-command Supabase deploy script completing Phase 1 infrastructure**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-21T00:18:04Z
- **Completed:** 2026-03-21T00:21:18Z
- **Tasks:** 1 auto + 1 auto-approved checkpoint
- **Files modified:** 2

## Accomplishments
- Created importable n8n workflow JSON with dual loop for exercises + knowledge_base — each loop batches 100 rows, calls OpenRouter with 3-retry HTTP Request, maps embeddings back to row IDs, updates Supabase
- Created deploy-phase-1.sh covering all 6 deployment steps: prerequisite check, seed SQL generation, Supabase link, db push, Edge Function deploy, verification suite
- Auto-approved human-verify checkpoint (auto_advance mode) — manual steps documented below for user execution

## Task Commits

Each task was committed atomically:

1. **Task 1: Create n8n batch embedding workflow and deploy script** - `c1f735d` (feat)

**Plan metadata:** _(see final commit below)_

## Files Created/Modified
- `n8n/workflows/batch-embeddings.json` — n8n workflow with exercises + knowledge_base embedding loops via OpenRouter; credential slots: "Supabase Account" + "OpenRouter API Key"
- `scripts/deploy-phase-1.sh` — deployment orchestrator: env var guards + generate-seed-sql.js + generate-kb-sql.js + supabase link + db push + secrets set + functions deploy + verify-phase-1.sh

## Decisions Made
- Used noOp nodes as loop-back connectors instead of splitInBatches — the IF node output 0 (true branch) feeds the embedding pipeline, output 1 (false branch) advances to the next section; this avoids splitInBatches counting semantics interfering with the IF condition
- Embedding text for exercises concatenates name + description + muscle_group_primary + muscle_groups_secondary + form_cues with pipe separators for better semantic richness than description alone
- knowledge_base content truncated to first 2000 chars in the Code node to prevent individual items from exceeding OpenRouter's per-input token limit while preserving the most relevant leading content

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required

The following steps require manual execution. The deploy script (`scripts/deploy-phase-1.sh`) and n8n workflow (`n8n/workflows/batch-embeddings.json`) are ready — user must supply credentials and trigger them.

### Step 1 — Set Environment Variables

```bash
export SUPABASE_PROJECT_REF=your-project-ref          # Supabase Dashboard > Project Settings > General > Reference ID
export DATABASE_URL=postgresql://postgres:...@...      # Supabase Dashboard > Project Settings > Database > Connection string (URI mode)
export TELEGRAM_BOT_TOKEN=123456:ABC...               # BotFather > /token
export OPENROUTER_API_KEY=sk-or-v1-...                # OpenRouter Dashboard > Keys > Create Key
```

### Step 2 — Run Deployment Script

```bash
bash scripts/deploy-phase-1.sh
```

Expected output:
```
=== FitCoach AI Phase 1 Deployment ===
[1/6] Checking prerequisites...  Prerequisites OK
[2/6] Generating seed SQL from JSON files...  Seed SQL generated
[3/6] Linking Supabase project...  Supabase project linked
[4/6] Applying migrations (001-005)...  Migrations applied
[5/6] Deploying Edge Functions...  Edge Functions deployed
[6/6] Running verification suite...
=== ALL CHECKS PASSED ===
=== DEPLOYMENT COMPLETE ===
```

### Step 3 — Import n8n Workflow

1. Go to https://n8n.erasmus.casa
2. Workflows > **Import from file** > select `n8n/workflows/batch-embeddings.json`
3. Add **Supabase Account** credential:
   - URL: `https://<project-ref>.supabase.co`
   - Service role key: (from Supabase Dashboard > Project Settings > API > service_role)
4. Add **OpenRouter API Key** credential (Header Auth):
   - Header name: `Authorization`
   - Header value: `Bearer <your OPENROUTER_API_KEY>`
5. Save and **Trigger Manually**
6. Expected runtime: 5-10 minutes for ~2,987 exercises + 53 KB articles
7. Estimated cost: ~$0.05

### Step 4 — Re-run Verification After n8n Completes

```bash
bash scripts/verify-phase-1.sh
```

Expected: `=== ALL CHECKS PASSED ===` including HNSW index scan confirmation.

### Step 5 — Test validate-telegram Edge Function

```bash
curl -X POST https://${SUPABASE_PROJECT_REF}.supabase.co/functions/v1/validate-telegram \
  -H "Content-Type: application/json" \
  -d '{"initDataRaw":"hash=FAKEHASH&auth_date=123&user={\"id\":1}"}'
# Expected: HTTP 401, body: {"error": "Invalid initData"}
```

### Step 6 — Supabase Dashboard Config

- Authentication > Providers > Email > **Enable** (for future web app auth)

## Next Phase Readiness

Phase 1 infrastructure is fully defined and ready to deploy. After running the deploy script and n8n workflow:
- PostgreSQL schema (001-005 migrations) is live with RLS, functions, indexes
- ~2,987 exercises have 1536-dimension HNSW-indexed embeddings
- 53 knowledge base articles have embeddings
- HNSW indexes confirm Index Scan (not Seq Scan) for vector queries
- validate-telegram Edge Function is live for Phase 2 bot auth
- hybrid_exercise_search and hybrid_kb_search functions ready for Phase 2 RAG

No blockers for Phase 2 once deploy steps above are complete.

---
*Phase: 01-foundation*
*Completed: 2026-03-21*
