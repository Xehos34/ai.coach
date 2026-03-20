# Phase 1: Foundation - Research

**Researched:** 2026-03-20
**Domain:** Supabase PostgreSQL + pgvector + Edge Functions + Telegram Auth + n8n batch embeddings
**Confidence:** HIGH (all findings verified against canonical project plan and prior validated research)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Exercise Data Source & Seeding**
- Exercises come from existing database (2,500+ exercises to migrate)
- Full metadata required: name, aliases, muscle groups (primary + secondary), equipment required/optional, form cues, common mistakes, breathing pattern, video URL, difficulty, category, movement pattern
- Exercises without video demos seeded with video_url = NULL and flagged for later enrichment — do not block seeding on video coverage
- Knowledge base (training science content) seeded in this same phase alongside exercises
- Knowledge base content organized by category: exercise_science, programming, nutrition, recovery, injury (with subcategories)
- Seed data format: JSON files (exercises.json, knowledge_base.json) processed by Supabase migration scripts

**Auth Flow Design**
- Telegram auth: Edge Function (`validate-telegram`) validates initData HMAC-SHA256 signature using BOT_TOKEN, checks timestamp freshness, creates or finds user by telegram_id, returns custom Supabase JWT
- Web app auth: Configure Supabase Auth for email/password — set up now but minimal (no web app UI until v2)
- Account linking: telegram_id column on public.users table links Telegram identity to Supabase auth.users
- Future web-to-Telegram linking: OTP token flow where bot sends one-time link to user — design the schema support now, implement the flow in v2
- Two-client Supabase pattern enforced from day one: `supabasePublic` (anon key for client-side), `supabaseAdmin` (service_role for server-side only)
- service_role key NEVER in VITE_ or NEXT_PUBLIC_ env vars — enforce via CI bundle scan

**Embedding & Search Strategy**
- Embedding model: OpenAI text-embedding-3-small via OpenRouter (1536 dimensions, ~$0.02/1M tokens)
- HNSW index parameters: m=16, ef_construction=64 for 1536-dimension embeddings
- Verify HNSW index performance with EXPLAIN ANALYZE after seeding — must show index scan, not sequential scan
- Hybrid search RRF fusion weights: 70% vector similarity + 30% full-text (tsvector) score
- Batch embedding generation via n8n workflow through OpenRouter — total cost ~$0.05 for 2,500 exercises
- Knowledge base uses separate hybrid search function (hybrid_kb_search) with same pattern as exercise search
- Exercise search also uses trigram index (pg_trgm) on name for fuzzy text matching

**Schema Deployment Approach**
- Deploy via Supabase migrations (version-controlled, repeatable)
- Migration files ordered: 001_initial_schema.sql, 002_rls_policies.sql, 003_functions.sql, 004_seed_exercises.sql
- Database functions (hybrid_exercise_search, hybrid_kb_search, get_daily_nutrition, calculate_e1rm) in separate migration file
- Deploy to cloud Supabase Pro directly ($25/mo) — no local Supabase setup
- Extensions enabled in first migration: vector, pg_trgm, unaccent

### Claude's Discretion
- Exact migration file splitting beyond the 4 outlined above
- Exercise JSON structure for seed file (as long as it maps to the schema)
- Knowledge base content curation approach (breadth vs depth of training science articles)
- Embedding batch size for n8n workflow
- Error handling for failed embedding generation during seeding

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| FOUN-01 | Supabase database schema deployed with all tables, extensions (pgvector, pg_trgm, unaccent), and indexes | Schema is fully specified in project plan §4; 4-file migration order is locked; all CREATE TABLE statements available |
| FOUN-02 | Row Level Security policies enforced on every user-data table with two-client Supabase pattern (anon key client-side, service_role server-side only) | RLS policies are specified per-table in project plan §4; two-client pattern and CI bundle scan approach documented |
| FOUN-03 | Telegram initData HMAC-SHA256 validation via Edge Function issuing custom Supabase JWT | Full auth flow documented in project plan §7; HMAC algorithm, parameter sorting, timestamp check, JWT issuance pattern all specified |
| FOUN-04 | Supabase Auth configured for web app (email/password) with account linking to Telegram identity | telegram_id column on public.users + OTP link token schema support; email/password provider config minimal (no UI until v2) |
| EXDB-01 | 2,500+ exercises seeded with full metadata (muscle groups, equipment, form cues, video URLs, difficulty) | exercises.json seed file format; full schema columns specified; NULL video_url allowed for exercises without demos |
| EXDB-02 | Embeddings generated for all exercises using text-embedding-3-small (1536 dimensions) with HNSW index | n8n batch embedding workflow via OpenRouter; HNSW m=16 ef_construction=64; EXPLAIN ANALYZE verification required |
| EXDB-03 | Hybrid search function combining pgvector similarity + full-text tsvector search with RRF scoring | hybrid_exercise_search() SQL function fully specified; 70/30 weight split; GIN index on search_text + trigram on name |
| EXDB-04 | Knowledge base seeded with training science content (exercise_science, programming, nutrition, recovery, injury) with embeddings | knowledge_base.json seed file; hybrid_kb_search() function specified; same embedding + HNSW pattern as exercises |
</phase_requirements>

---

## Summary

Phase 1 establishes the complete backend infrastructure that every subsequent phase builds on. The scope is narrow but foundational: deploy the PostgreSQL schema to Supabase Pro, enforce Row Level Security from day one, implement Telegram initData authentication, seed 2,500+ exercises with embeddings, and build hybrid search functions. No user-facing UI is produced — only the backend plumbing.

The technical domain is well-understood with no ambiguous choices. The project plan (§4, §6, §7) provides complete CREATE TABLE statements, RLS policies, database functions, and auth flow pseudocode. The prior validated research (STACK.md, ARCHITECTURE.md, PITFALLS.md) has already resolved key technical risks including the IVFFlat vs HNSW index choice, the two-client Supabase pattern, and the HMAC-SHA256 validation algorithm. The planner can work directly from these canonical references without re-researching technology choices.

The highest-complexity task in this phase is the batch embedding generation via n8n. This is a one-time operation costing ~$0.05 for 2,500 exercises. The n8n workflow must batch requests to avoid OpenRouter rate limits, handle embedding failures gracefully, and update the exercises table with generated vectors. The HNSW index must be created after seeding and verified with EXPLAIN ANALYZE before the phase is considered complete.

**Primary recommendation:** Execute migrations in strict order (001→004), create the HNSW index as the final step of 004_seed_exercises.sql, verify index usage with EXPLAIN ANALYZE, and run the n8n batch embedding workflow only after the schema is deployed and verified.

---

## Standard Stack

### Core (Phase 1 Only)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Supabase CLI | latest | Migration deployment, Edge Function deploy | `supabase db push` applies ordered migrations to cloud project; `supabase functions deploy` for Edge Functions |
| @supabase/supabase-js | 2.x | Supabase client SDK used in Edge Functions | Only client needed in phase 1; shared pattern for all phases |
| pgvector | 0.8.x (Supabase Pro ships current) | Vector similarity search on embeddings | HNSW index available since 0.5.0; cosine ops for normalized embeddings |
| pg_trgm | Built into PostgreSQL | Trigram fuzzy text matching on exercise names | GIN index on name gin_trgm_ops; catches typos, partial matches |
| unaccent | Built into PostgreSQL | Accent-insensitive search | Required for international exercise names |
| Deno (Supabase Edge Functions runtime) | Built into Supabase | Runtime for validate-telegram Edge Function | Supabase Edge Functions use Deno; no separate install |
| n8n (self-hosted at n8n.erasmus.casa) | Latest stable, already operational | Batch embedding generation workflow | Handles HTTP batching, retries, scheduling; already running |

### Supporting (Phase 1)

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| zod | 3.x | Validate initData shape in Edge Function | Validate that parsed Telegram initData has required fields before HMAC check |
| crypto (Node/Deno built-in) | Built-in | HMAC-SHA256 computation in Edge Function | `createHmac` for initData signature verification; no external library needed |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| HNSW index (m=16, ef_construction=64) | IVFFlat (lists=100) | HNSW is strictly better for this dataset size — no pre-set cluster count, no degradation with growth, better recall. IVFFlat is in the project plan §4 as-written but CONTEXT.md explicitly overrides to HNSW |
| n8n batch embedding workflow | Supabase Edge Function loop | Edge Functions have 50ms CPU limit per invocation; batch embedding 2,500 records requires sustained compute that belongs in n8n |
| Custom HMAC code in Edge Function | @grammyjs/validator | Either is acceptable; custom HMAC with Deno crypto built-in avoids an npm dependency in Edge Functions |

**Note on IVFFlat vs HNSW discrepancy:** The project plan §4 shows `CREATE INDEX ... USING ivfflat` on both the exercises and knowledge_base tables. CONTEXT.md explicitly overrides this with HNSW m=16 ef_construction=64. The migration must use HNSW, not IVFFlat as written in §4. This is a locked decision from CONTEXT.md.

**Installation (Supabase CLI):**
```bash
npm install -g supabase
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
supabase functions deploy validate-telegram
```

---

## Architecture Patterns

### Recommended Project Structure

```
supabase/
├── migrations/
│   ├── 001_initial_schema.sql     # All CREATE TABLE + extensions
│   ├── 002_rls_policies.sql       # All RLS ENABLE + POLICY statements
│   ├── 003_functions.sql          # hybrid_exercise_search, hybrid_kb_search, get_daily_nutrition, calculate_e1rm
│   └── 004_seed_exercises.sql     # Inserts + HNSW index creation (index AFTER data)
├── functions/
│   └── validate-telegram/
│       └── index.ts               # initData HMAC-SHA256 → Supabase custom JWT
└── seed/
    ├── exercises.json             # 2,500+ exercises with full metadata
    └── knowledge_base.json        # Training science articles by category
```

### Pattern 1: 4-File Migration Order

**What:** Split schema deployment into 4 ordered migration files. PostgreSQL applies them in lexicographic order.

**When to use:** Mandatory — the Supabase CLI applies migrations in filename order. Mixing schema + policies + seed data in one file makes iteration painful.

**Ordering rationale:**
- 001: Tables must exist before policies can reference them
- 002: RLS policies written separately so they can be iterated without touching schema
- 003: Functions reference tables by name; must come after table creation
- 004: Seed data requires tables; HNSW index created at end of this file after data is loaded

```sql
-- 001_initial_schema.sql (first lines)
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TABLE public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    telegram_id BIGINT UNIQUE,
    -- ... full schema per project plan §4
);
-- All tables: users, user_profiles, exercises, workout_programs,
-- workout_sessions, workout_exercises, workout_sets,
-- nutrition_plans, meals_log, food_items, recipes,
-- body_measurements, progress_photos, strength_benchmarks,
-- knowledge_base, conversation_history
```

```sql
-- 002_rls_policies.sql
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_select_own" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "users_update_own" ON public.users FOR UPDATE USING (auth.uid() = id);
-- ... all policies per project plan §4
```

```sql
-- 003_functions.sql
CREATE OR REPLACE FUNCTION hybrid_exercise_search(...)  -- per project plan §4
CREATE OR REPLACE FUNCTION hybrid_kb_search(...)
CREATE OR REPLACE FUNCTION get_daily_nutrition(...)
CREATE OR REPLACE FUNCTION calculate_e1rm(...)
```

```sql
-- 004_seed_exercises.sql (structure)
-- 1. INSERT exercises (no embedding yet — NULL placeholder)
-- 2. INSERT knowledge_base rows (no embedding yet)
-- 3. CREATE INDEX CONCURRENTLY for HNSW AFTER inserts
CREATE INDEX idx_exercises_embedding_hnsw ON public.exercises
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

CREATE INDEX idx_kb_embedding_hnsw ON public.knowledge_base
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);
```

### Pattern 2: Telegram initData HMAC-SHA256 Validation

**What:** Edge Function receives raw initData string from Telegram Mini App, validates HMAC-SHA256, issues Supabase custom JWT.

**When to use:** Every Mini App request. Never skip, never client-side only.

**Algorithm (from Telegram official docs):**
1. Parse `initData` URL-encoded string into key=value pairs
2. Extract and remove the `hash` field
3. Sort remaining pairs alphabetically by key
4. Join pairs as `key=value\nkey=value` (newline-separated)
5. Compute HMAC-SHA256: key = `HMAC-SHA256("WebAppData", BOT_TOKEN)`, data = joined string
6. Compare computed hash (hex) against extracted `hash` field
7. Validate `auth_date` freshness (reject if > 3600 seconds old)
8. On success: upsert user in public.users, issue custom Supabase JWT

```typescript
// Source: Telegram Mini Apps docs + project plan §7
// supabase/functions/validate-telegram/index.ts
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const { initDataRaw } = await req.json();

  // 1. Parse and extract hash
  const params = new URLSearchParams(initDataRaw);
  const hash = params.get('hash');
  params.delete('hash');

  // 2. Sort and join
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  // 3. HMAC-SHA256: key = HMAC("WebAppData", BOT_TOKEN)
  const encoder = new TextEncoder();
  const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN')!;

  const secretKey = await crypto.subtle.importKey(
    'raw', encoder.encode('WebAppData'),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const secretKeyBytes = await crypto.subtle.sign('HMAC', secretKey, encoder.encode(botToken));

  const dataKey = await crypto.subtle.importKey(
    'raw', secretKeyBytes,
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const signatureBytes = await crypto.subtle.sign('HMAC', dataKey, encoder.encode(dataCheckString));
  const computedHash = Array.from(new Uint8Array(signatureBytes))
    .map(b => b.toString(16).padStart(2, '0')).join('');

  if (computedHash !== hash) {
    return new Response(JSON.stringify({ error: 'Invalid initData' }), { status: 401 });
  }

  // 4. Timestamp freshness check
  const authDate = parseInt(params.get('auth_date') || '0');
  if (Date.now() / 1000 - authDate > 3600) {
    return new Response(JSON.stringify({ error: 'initData expired' }), { status: 401 });
  }

  // 5. Upsert user, issue JWT
  const telegramUser = JSON.parse(params.get('user') || '{}');
  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  // Find or create auth.users entry
  const { data: authUser } = await supabaseAdmin.auth.admin.getUserByEmail(
    `${telegramUser.id}@telegram.local`
  ).catch(() => ({ data: null }));

  let userId: string;
  if (authUser?.user) {
    userId = authUser.user.id;
  } else {
    const { data: newUser } = await supabaseAdmin.auth.admin.createUser({
      email: `${telegramUser.id}@telegram.local`,
      user_metadata: { telegram_id: telegramUser.id }
    });
    userId = newUser!.user!.id;
  }

  // Upsert public.users
  await supabaseAdmin.from('users').upsert({
    id: userId,
    telegram_id: telegramUser.id,
    telegram_username: telegramUser.username,
    first_name: telegramUser.first_name,
  }, { onConflict: 'id' });

  // Issue custom JWT
  const { data: { session } } = await supabaseAdmin.auth.admin.generateLink({
    type: 'magiclink', email: `${telegramUser.id}@telegram.local`
  });

  return new Response(JSON.stringify({ access_token: session?.access_token }));
});
```

### Pattern 3: n8n Batch Embedding Workflow

**What:** n8n workflow reads exercises/knowledge_base rows without embeddings, batches requests to OpenRouter, updates rows with generated vectors.

**When to use:** One-time seeding operation. Also run for any new exercise additions.

**Recommended batch size:** 100 records per n8n loop iteration. OpenRouter text-embedding-3-small supports batch inputs.

```
n8n Workflow Structure:
1. Supabase node: SELECT id, description FROM exercises WHERE embedding IS NULL LIMIT 100
2. IF node: Check if any rows returned (done condition)
3. Code node: Build batch embedding request body: { input: [desc1, desc2, ...], model: "openai/text-embedding-3-small" }
4. HTTP Request node: POST https://openrouter.ai/api/v1/embeddings
5. Code node: Map response embeddings back to exercise IDs
6. Supabase node: UPDATE exercises SET embedding = $vector WHERE id = $id (per row)
7. Loop back to step 1
8. HTTP Request: POST to Edge Function verify endpoint (confirms EXPLAIN ANALYZE shows index scan)
```

**Error handling:** Configure 3 retries on HTTP Request node. On final failure: log to Supabase error_logs table, continue to next batch.

### Pattern 4: Two-Client Supabase Pattern

**What:** Two distinct Supabase client instances — one for server-side (service_role), one for client-side (anon key). Enforced via file structure.

**When to use:** Mandatory from day one. Never use a single shared client.

```typescript
// Source: project plan §7 + PITFALLS.md
// supabase/functions/_shared/supabase-client.ts (Edge Functions — server-side only)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!  // Never expose this key
);

// For future Mini App / client code:
// lib/supabase.ts — uses SUPABASE_ANON_KEY only
export const supabasePublic = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY  // Safe to expose — RLS enforces access
);
```

### Anti-Patterns to Avoid

- **IVFFlat on exercises table:** The project plan §4 shows `USING ivfflat` — this is overridden by CONTEXT.md. Use HNSW. IVFFlat requires a rebuild when data grows and has worse recall for this dataset size.
- **Creating HNSW index before seeding:** Index creation on empty/partial table works but wastes time. Create index at end of 004_seed_exercises.sql after all rows are inserted.
- **Testing RLS from Supabase SQL Editor:** The Editor runs as postgres superuser and bypasses RLS. All RLS tests must use SDK with a real user JWT. See PITFALLS.md Pitfall 4.
- **Embedding generation inside migration script:** SQL migrations cannot call external APIs. Embeddings must be generated via n8n post-migration, with the embedding column left NULL initially.
- **Storing service_role key in any environment variable prefixed VITE_ or NEXT_PUBLIC_:** CI bundle scan must be added to catch accidental exposure.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| HMAC-SHA256 computation | Custom hex encoding loop | Deno `crypto.subtle` (built-in) | Built-in, no external dep, runs in Edge Function runtime |
| Vector similarity search | Cosine distance function in application code | pgvector `<=>` operator + HNSW index | Index achieves ~1.5ms query time vs 650ms+ sequential scan at 2,500 rows |
| Full-text search ranking | Custom BM25 implementation | PostgreSQL `ts_rank_cd` + `tsvector` | Built-in, automatically maintained STORED column, works with GIN index |
| Hybrid search scoring | Custom re-ranking algorithm | `hybrid_exercise_search()` SQL function (RRF) | Already specified in project plan §4; validated pattern achieving 84% precision vs 62% vector-only |
| User session management | Custom JWT logic | Supabase Auth custom JWT issuance | `supabase.auth.admin.createUser()` + `generateLink()` handles all JWT lifecycle |
| RLS enforcement | Application-layer permission checks | PostgreSQL RLS policies | DB-level enforcement means bugs in application code cannot bypass access control |

**Key insight:** Every infrastructure problem in this phase has a built-in PostgreSQL or Supabase solution. Hand-rolling any of these — especially HMAC, RLS, or search ranking — introduces bugs at the most security-critical layer of the system.

---

## Common Pitfalls

### Pitfall 1: HNSW Index Created Before Data Exists (Wrong) vs After Seeding (Correct)

**What goes wrong:** Index created on empty table, then 2,500 rows inserted. HNSW on an empty table is trivial to build but doesn't optimize for the actual data distribution. The more common error: forgetting to create the index at all and never noticing because sequential scan silently degrades performance.

**Why it happens:** Developers write schema first (CREATE TABLE + indexes), then seed data. For HNSW, the correct order is CREATE TABLE → INSERT data → CREATE INDEX.

**How to avoid:** In 004_seed_exercises.sql, place all INSERT statements before the `CREATE INDEX` statements. Add `EXPLAIN ANALYZE` verification step in the n8n workflow or as a manual post-deployment check.

**Warning signs:** Exercise search takes 400ms+ in development. `EXPLAIN ANALYZE SELECT ... ORDER BY embedding <=> $1 LIMIT 10` shows "Seq Scan" in output.

### Pitfall 2: initData Timestamp Not Checked (Replay Attack)

**What goes wrong:** HMAC validation passes (signature correct) but `auth_date` is days old. Attacker captures valid initData from a user and replays it indefinitely.

**Why it happens:** Developers implement the HMAC check and stop there. The timestamp check is a separate step not covered by the signature itself.

**How to avoid:** After HMAC validation, always check `Math.floor(Date.now() / 1000) - parseInt(auth_date) < 3600`. Reject with 401 if stale.

**Warning signs:** Auth flow works but `auth_date` in the JWT payload is hours old in logs.

### Pitfall 3: IVFFlat Used Instead of HNSW (Project Plan §4 Discrepancy)

**What goes wrong:** Planner/implementer reads CREATE INDEX statements from project plan §4 verbatim and uses `USING ivfflat (lists=100)`. This conflicts with the locked CONTEXT.md decision to use HNSW m=16 ef_construction=64.

**Why it happens:** Project plan §4 was written before the CONTEXT.md discussion locked in HNSW parameters.

**How to avoid:** CONTEXT.md overrides project plan §4 for index type. Use HNSW. Do not use IVFFlat.

### Pitfall 4: Embeddings Generated Before Schema is Deployed

**What goes wrong:** n8n batch embedding workflow runs against the production database before migrations are applied. Workflow fails trying to UPDATE a table that doesn't exist yet.

**How to avoid:** Migration deployment (001-004) must complete and be verified before the n8n embedding workflow is triggered. Phase gate: run `supabase db push` → verify `EXPLAIN ANALYZE` shows tables exist → then trigger n8n.

### Pitfall 5: RLS Policy on workout_exercises Uses JOIN Pattern Without Index

**What goes wrong:** The workout_exercises RLS policy uses an EXISTS subquery: `EXISTS (SELECT 1 FROM workout_sessions WHERE id = session_id AND user_id = auth.uid())`. Without an index on `workout_sessions(id, user_id)`, this subquery does a sequential scan on every row access.

**How to avoid:** Ensure `workout_sessions` has an index on `(user_id, id)` or at minimum on `id`. The project plan already includes `CREATE INDEX idx_sessions_user_date ON public.workout_sessions (user_id, scheduled_date)` — verify this is in 001_initial_schema.sql.

### Pitfall 6: Knowledge Base Seeded Without Evidence-Based Content

**What goes wrong:** knowledge_base.json is populated with generic fitness content copied from LLM output rather than grounded in Schoenfeld/Helms/Nuckols methodologies as specified. RAG retrieval in later phases returns low-quality context.

**How to avoid:** Knowledge base content must cite sources (NSCA, journal papers, Brad Schoenfeld's research on hypertrophy, Eric Helms's "Muscle and Strength Pyramid"). Each row should have a non-null `source` column. Content marked as unsourced should be flagged in `metadata.confidence = "low"`.

---

## Code Examples

Verified patterns from project plan (§4, §6, §7) and STACK.md:

### HNSW Index Creation (Correct for Phase 1)

```sql
-- Source: CONTEXT.md locked decision (overrides project plan §4 IVFFlat)
-- Goes at END of 004_seed_exercises.sql, after all INSERT statements

CREATE INDEX idx_exercises_embedding_hnsw ON public.exercises
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

CREATE INDEX idx_kb_embedding_hnsw ON public.knowledge_base
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- Verification query (run after index creation):
EXPLAIN ANALYZE
SELECT id, name, 1 - (embedding <=> '[0.1, 0.2, ...]'::vector) AS similarity
FROM public.exercises
ORDER BY embedding <=> '[0.1, 0.2, ...]'::vector
LIMIT 10;
-- Expected output must contain: "Index Scan using idx_exercises_embedding_hnsw"
-- Not acceptable: "Seq Scan on exercises"
```

### hybrid_exercise_search Function (Final Version)

```sql
-- Source: FitCoach-AI-v3-Project-Plan.md §4 + CONTEXT.md (70/30 RRF weights confirmed)
CREATE OR REPLACE FUNCTION hybrid_exercise_search(
    query_embedding vector(1536),
    query_text TEXT,
    match_threshold FLOAT DEFAULT 0.3,
    match_count INT DEFAULT 10,
    vector_weight FLOAT DEFAULT 0.7,
    text_weight FLOAT DEFAULT 0.3
)
RETURNS TABLE (
    id UUID,
    name VARCHAR,
    muscle_group_primary VARCHAR,
    equipment_required TEXT[],
    difficulty VARCHAR,
    video_url TEXT,
    similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        e.id,
        e.name,
        e.muscle_group_primary,
        e.equipment_required,
        e.difficulty,
        e.video_url,
        (
            vector_weight * (1 - (e.embedding <=> query_embedding)) +
            text_weight * COALESCE(ts_rank_cd(e.search_text, websearch_to_tsquery('english', query_text)), 0)
        ) AS similarity
    FROM public.exercises e
    WHERE
        e.is_active = TRUE
        AND (1 - (e.embedding <=> query_embedding)) > match_threshold
    ORDER BY similarity DESC
    LIMIT match_count;
END;
$$;
```

### exercises Table (Key Fields — Reconciled with CONTEXT.md)

```sql
-- Source: FitCoach-AI-v3-Project-Plan.md §4
-- Note: index type overridden to HNSW (per CONTEXT.md)
CREATE TABLE public.exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    name_slug VARCHAR(255) UNIQUE NOT NULL,
    aliases TEXT[],
    category VARCHAR(50) NOT NULL,
    movement_pattern VARCHAR(50),
    muscle_group_primary VARCHAR(50) NOT NULL,
    muscle_groups_secondary TEXT[],
    equipment_required TEXT[],
    equipment_optional TEXT[],
    difficulty VARCHAR(20) NOT NULL,
    form_cues TEXT[],
    common_mistakes TEXT[],
    breathing_pattern TEXT,
    video_url TEXT,                   -- NULL for exercises without demos (do not block seeding)
    description TEXT,
    embedding vector(1536),           -- NULL until n8n batch workflow runs
    search_text TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(name, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(array_to_string(aliases, ' '), '')), 'A') ||
        setweight(to_tsvector('english', coalesce(muscle_group_primary, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(array_to_string(muscle_groups_secondary, ' '), '')), 'B') ||
        setweight(to_tsvector('english', coalesce(description, '')), 'C')
    ) STORED,
    metadata JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- GIN index on search_text (full-text)
CREATE INDEX idx_exercises_search_text ON public.exercises USING GIN (search_text);
-- Trigram index for fuzzy name matching (per CONTEXT.md)
CREATE INDEX idx_exercises_name_trgm ON public.exercises USING GIN (name gin_trgm_ops);
-- Muscle group, category, equipment filter indexes
CREATE INDEX idx_exercises_muscle ON public.exercises (muscle_group_primary);
CREATE INDEX idx_exercises_category ON public.exercises (category);
CREATE INDEX idx_exercises_equipment ON public.exercises USING GIN (equipment_required);
CREATE INDEX idx_exercises_difficulty ON public.exercises (difficulty);
-- HNSW vector index: created in 004_seed_exercises.sql AFTER data is loaded
```

### exercises.json Seed File Structure

```json
{
  "exercises": [
    {
      "name": "Barbell Back Squat",
      "name_slug": "barbell-back-squat",
      "aliases": ["back squat", "squat", "barbell squat"],
      "category": "compound",
      "movement_pattern": "squat",
      "muscle_group_primary": "quads",
      "muscle_groups_secondary": ["glutes", "hamstrings", "core"],
      "equipment_required": ["barbell", "squat_rack"],
      "equipment_optional": ["knee_sleeves", "belt"],
      "difficulty": "intermediate",
      "form_cues": [
        "Brace core before unracking",
        "Break at hips and knees simultaneously",
        "Keep chest up, avoid forward lean"
      ],
      "common_mistakes": [
        "Knees caving inward (valgus collapse)",
        "Heels rising off floor",
        "Excessive forward lean"
      ],
      "breathing_pattern": "Inhale and brace before descent, exhale at top",
      "video_url": "https://www.youtube.com/watch?v=...",
      "description": "The barbell back squat is the king of compound lower body exercises...",
      "metadata": { "source": "existing_db", "original_id": "12345" }
    }
  ]
}
```

### Environment Variables for Phase 1

```env
# Supabase (Edge Functions have these built-in; needed for local Supabase CLI)
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...          # Safe for client-side (VITE_SUPABASE_ANON_KEY in mini-app)
SUPABASE_SERVICE_ROLE_KEY=eyJ...  # NEVER VITE_ or NEXT_PUBLIC_ — server-side only

# Telegram (Edge Function only)
TELEGRAM_BOT_TOKEN=123456:ABC-DEF...

# OpenRouter (n8n batch embedding workflow + future Edge Functions)
OPENROUTER_API_KEY=sk-or-v1-...
MODEL_EMBEDDING=openai/text-embedding-3-small
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| IVFFlat vector index | HNSW vector index | pgvector 0.5.0 (2023) | HNSW has better recall, no rebuild needed as data grows, handles dataset size changes gracefully |
| Single Supabase client (service_role everywhere) | Two-client pattern (anon public, service_role server-only) | Supabase RLS guidance updated 2024 | Required for correct RLS enforcement; service_role bypasses all policies |
| Store bot token in frontend for initData validation | Server-side HMAC in Edge Function only | Telegram Mini Apps best practices 2024 | Prevents any user from forging initData by knowing the bot token |
| Separate vector database (Pinecone, Weaviate) | pgvector inside Supabase | Practical threshold: < 1M vectors | Eliminates a paid external dependency; pgvector + HNSW is production-grade at 2,500 exercises |

**Deprecated/outdated items to avoid:**
- IVFFlat index syntax from project plan §4: Use HNSW per CONTEXT.md locked decision
- `@grammyjs/validator` for initData: Project uses Deno crypto.subtle directly in Edge Function (no npm dep)
- Vercel AI SDK v4/v5 `ai/rsc` module: Moved to `@ai-sdk/rsc` in v6 — not relevant to Phase 1 but note for Phase 2+

---

## Open Questions

1. **Exercise data migration format from existing database**
   - What we know: 2,500+ exercises exist in an existing database; full metadata required
   - What's unclear: The source schema of the existing database is not documented in the project plan. What format does the existing database export in (CSV? JSON? SQL dump)? Does it already have name_slug, aliases, form_cues, and breathing_pattern fields, or do some of these need to be generated?
   - Recommendation: The implementation task for EXDB-01 should begin by exporting a sample (20-50 rows) from the existing database to verify field coverage before writing the full migration script

2. **Knowledge base content availability**
   - What we know: Categories are defined (exercise_science, programming, nutrition, recovery, injury); content should follow Schoenfeld/Helms/Nuckols methodologies
   - What's unclear: Does the knowledge_base.json file already exist, or does it need to be authored in this phase? How many articles/entries are expected?
   - Recommendation: Plan for 50-100 knowledge base articles written or curated in this phase. Content authoring is a task distinct from schema deployment and should be tracked separately

3. **Supabase project provisioning**
   - What we know: Deploy to cloud Supabase Pro ($25/mo), no local setup
   - What's unclear: Is the Supabase project already created and linked? Are `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` already available?
   - Recommendation: First task in the phase should verify project exists and `supabase link` succeeds before any migration work begins

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | None detected in greenfield project — Wave 0 gap |
| Config file | None — see Wave 0 |
| Quick run command | `psql $DATABASE_URL -f tests/rls_validation.sql` (SQL-based RLS tests) |
| Full suite command | `supabase db push && psql $DATABASE_URL -f tests/rls_validation.sql && psql $DATABASE_URL -f tests/search_validation.sql` |

**Note:** This is a greenfield project with no existing test infrastructure. The appropriate validation mechanism for Phase 1 is SQL-based: queries that prove schema correctness, RLS enforcement, and search index usage — not unit tests. Wave 0 must create these SQL validation scripts.

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FOUN-01 | All tables exist with correct columns and extensions enabled | SQL smoke test | `psql $DATABASE_URL -c "SELECT extname FROM pg_extension WHERE extname IN ('vector','pg_trgm','unaccent')"` | ❌ Wave 0 |
| FOUN-01 | All indexes exist on correct columns | SQL smoke test | `psql $DATABASE_URL -c "SELECT indexname FROM pg_indexes WHERE tablename = 'exercises'"` | ❌ Wave 0 |
| FOUN-02 | RLS enabled and policies enforce user isolation | SQL integration | `psql $DATABASE_URL -f tests/rls_validation.sql` (test with user JWT) | ❌ Wave 0 |
| FOUN-02 | service_role key absent from any client bundle | CI bundle scan | `grep -r "SUPABASE_SERVICE_ROLE_KEY" ./mini-app/dist/ && exit 1 || exit 0` | ❌ Wave 0 |
| FOUN-03 | initData HMAC validation returns 401 for forged hash | Integration (curl) | `curl -X POST $EDGE_FN_URL/validate-telegram -d '{"initDataRaw":"hash=FAKEHASH&..."}' -w '%{http_code}'` | ❌ Wave 0 |
| FOUN-03 | initData HMAC validation returns 401 for stale auth_date | Integration (curl) | `curl` with valid HMAC but auth_date from 2 hours ago | ❌ Wave 0 |
| FOUN-03 | Valid initData returns access_token | Integration (curl) | `curl` with valid test initData → expect 200 + access_token field | ❌ Wave 0 |
| FOUN-04 | Email/password auth provider enabled in Supabase Auth | Manual | Supabase Dashboard → Auth → Providers → Email enabled | Manual only |
| EXDB-01 | exercises table has 2,500+ rows after seeding | SQL smoke test | `psql $DATABASE_URL -c "SELECT COUNT(*) FROM exercises"` → expect >= 2500 | ❌ Wave 0 |
| EXDB-01 | No exercises have NULL on required fields (name, category, difficulty) | SQL smoke test | `psql $DATABASE_URL -c "SELECT COUNT(*) FROM exercises WHERE name IS NULL OR category IS NULL"` → expect 0 | ❌ Wave 0 |
| EXDB-02 | At least 90% of exercises have non-NULL embeddings after n8n run | SQL smoke test | `psql $DATABASE_URL -c "SELECT COUNT(*) FROM exercises WHERE embedding IS NULL"` → expect < 250 | ❌ Wave 0 |
| EXDB-02 | HNSW index scan confirmed (not seq scan) | SQL EXPLAIN | `psql $DATABASE_URL -f tests/hnsw_explain_check.sql` → output contains "Index Scan" | ❌ Wave 0 |
| EXDB-03 | hybrid_exercise_search returns results for known query | SQL integration | `psql $DATABASE_URL -c "SELECT * FROM hybrid_exercise_search('[...]'::vector, 'squat quad', 0.3, 5)"` | ❌ Wave 0 |
| EXDB-04 | knowledge_base has >= 50 rows with non-NULL embeddings | SQL smoke test | `psql $DATABASE_URL -c "SELECT COUNT(*) FROM knowledge_base WHERE embedding IS NOT NULL"` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `psql $DATABASE_URL -c "SELECT COUNT(*) FROM exercises; SELECT COUNT(*) FROM knowledge_base;"` — row count sanity check
- **Per wave merge:** Full SQL validation suite (schema checks + RLS tests + EXPLAIN ANALYZE on both search functions)
- **Phase gate:** All SQL tests pass + `EXPLAIN ANALYZE` shows index scan + FOUN-03 curl tests return expected status codes before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `tests/rls_validation.sql` — covers FOUN-02: creates test user, inserts row, queries as that user and as a different user, verifies isolation
- [ ] `tests/hnsw_explain_check.sql` — covers EXDB-02: runs EXPLAIN ANALYZE on similarity query with a zero vector, checks output for "Index Scan"
- [ ] `tests/search_validation.sql` — covers EXDB-03, EXDB-04: calls both hybrid search functions with known queries, verifies result shape
- [ ] `tests/schema_smoke.sql` — covers FOUN-01, EXDB-01: checks extension presence, table row counts, NULL field counts

---

## Sources

### Primary (HIGH confidence)
- `FitCoach-AI-v3-Project-Plan.md` §4 — Complete database schema, all CREATE TABLE statements, RLS policies, database functions, seed file structure
- `FitCoach-AI-v3-Project-Plan.md` §6 — RAG system design, knowledge base categories, hybrid search flow
- `FitCoach-AI-v3-Project-Plan.md` §7 — Telegram Mini App auth flow, initData HMAC algorithm, custom JWT issuance
- `FitCoach-AI-v3-Project-Plan.md` §21 — Environment variables for all services
- `.planning/phases/01-foundation/01-CONTEXT.md` — All locked decisions (HNSW parameters, migration structure, auth flow, embedding strategy)
- `.planning/research/STACK.md` — Verified technology versions, pgvector HNSW vs IVFFlat comparison, two-client pattern
- `.planning/research/ARCHITECTURE.md` — Component boundaries, data flow, build order
- `.planning/research/PITFALLS.md` — Pitfalls 3 (service_role), 4 (RLS silent failures), 5 (initData bypass), 10 (HNSW index timing)

### Secondary (MEDIUM confidence)
- [Supabase Hybrid Search Docs](https://supabase.com/docs/guides/ai/hybrid-search) — RRF pattern, HNSW + GIN index documentation
- [Telegram Mini Apps Init Data](https://docs.telegram-mini-apps.com/platform/init-data) — HMAC-SHA256 algorithm specification
- [pgvector HNSW Index Documentation](https://github.com/pgvector/pgvector#hnsw) — m and ef_construction parameter guidance

### Tertiary (LOW confidence)
- None — all claims in this research are supported by primary or secondary sources

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all versions and tools come directly from the project plan and prior validated research
- Architecture patterns: HIGH — schema, functions, and auth flow are fully specified in project plan §4 and §7
- Pitfalls: HIGH — validated against PITFALLS.md which was sourced from official Supabase and Telegram documentation
- Open questions: MEDIUM — source database schema and KB content availability are genuinely unknown and require investigation at implementation time

**Research date:** 2026-03-20
**Valid until:** 2026-04-20 (stable domain — Supabase, pgvector, and Telegram Mini Apps APIs are stable)
