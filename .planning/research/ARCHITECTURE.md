# Architecture Research

**Domain:** AI Fitness Coaching System (Telegram Bot + Mini App + Web App)
**Researched:** 2026-03-20
**Confidence:** HIGH (architecture validated against official docs and established patterns)

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                          CLIENT LAYER                               │
├──────────────────┬──────────────────────┬───────────────────────────┤
│  Telegram Bot    │  Telegram Mini App   │   Next.js Web App         │
│  (chat UI)       │  React + Vite        │   (SSR + streaming chat)  │
│                  │  Cloudflare Pages    │   Vercel                  │
└───────┬──────────┴──────────┬───────────┴────────────┬──────────────┘
        │  Bot API             │  initData + REST        │  Supabase JWT
        ↓  webhook             ↓  to Edge Functions       ↓  + API Routes
┌─────────────────────────────────────────────────────────────────────┐
│                         ENTRY POINTS                                │
├──────────────────┬──────────────────────┬───────────────────────────┤
│  n8n Webhook     │  Supabase Edge Fns   │  Next.js API Routes       │
│  (async handler) │  (Deno, streaming)   │  (server-side only)       │
└───────┬──────────┴──────────┬───────────┴────────────┬──────────────┘
        │                     │                         │
        ↓                     ↓                         ↓
┌─────────────────────────────────────────────────────────────────────┐
│                      INTELLIGENCE LAYER                             │
├──────────────────────────────────────────────────────────────────────┤
│  OpenRouter AI Gateway                                               │
│  ┌────────────┐  ┌────────────┐  ┌─────────────┐  ┌─────────────┐  │
│  │ HARD tier  │  │MEDIUM tier │  │  EASY tier  │  │TRIVIAL tier │  │
│  │(program    │  │(coaching   │  │(intent      │  │(math/macros)│  │
│  │generation) │  │ chat)      │  │ classify)   │  │             │  │
│  └────────────┘  └────────────┘  └─────────────┘  └─────────────┘  │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
                               ↓
┌─────────────────────────────────────────────────────────────────────┐
│                         DATA LAYER                                  │
├──────────────────────────────────────────────────────────────────────┤
│  Supabase (PostgreSQL + pgvector)                                    │
│  ┌───────────────┐  ┌───────────────┐  ┌──────────────────────────┐ │
│  │ User Data     │  │ Exercise KB   │  │ Training Science KB      │ │
│  │ (RLS)         │  │ (pgvector)    │  │ (pgvector embeddings)    │ │
│  └───────────────┘  └───────────────┘  └──────────────────────────┘ │
│  ┌───────────────┐  ┌───────────────┐  ┌──────────────────────────┐ │
│  │ Workout Logs  │  │ Nutrition     │  │ Supabase Storage         │ │
│  │ (time-series) │  │ (USDA data)   │  │ (progress photos)        │ │
│  └───────────────┘  └───────────────┘  └──────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Implementation |
|-----------|----------------|----------------|
| Telegram Bot (n8n) | Receive messages, route intents, send responses | n8n Telegram Trigger → Switch node → sub-workflows |
| Telegram Mini App | Rich UI: dashboard, exercise library, nutrition, progress | React + Vite, Cloudflare Pages, Supabase client SDK |
| Next.js Web App | Streaming chat, full-featured web experience, PWA | Next.js 15 App Router, Vercel, Supabase SSR client |
| n8n Workflows | Async batch jobs: onboarding, program gen, weekly check-ins, reminders | Self-hosted n8n at n8n.erasmus.casa |
| Supabase Edge Functions | Real-time AI streaming chat, RAG retrieval, auth token exchange | Deno runtime, runs globally at edge |
| OpenRouter Gateway | Model-agnostic AI routing, automatic failover, cost control | Single API endpoint, tiered by task complexity |
| Supabase Auth | Multi-user identity, JWT issuance, RLS enforcement | Supabase Auth + custom Telegram JWT exchange |
| pgvector + tsvector | Hybrid search on exercise database and knowledge base | HNSW index (vector) + GIN index (full-text) + RRF merge |
| USDA FoodData API | Nutrition data for meal logging | External REST API, called from Edge Functions or n8n |

## Recommended Project Structure

```
ai-coach/
├── telegram-bot/                # n8n workflows (exported JSON)
│   ├── main-router.json         # Single webhook entry, intent switch
│   ├── onboarding.json          # 9-section onboarding flow
│   ├── workout-guidance.json    # Real-time workout logging
│   ├── nutrition-logging.json   # NL meal input + USDA lookup
│   └── scheduled/               # Cron-triggered workflows
│       ├── weekly-checkin.json
│       ├── daily-reminder.json
│       └── deload-detection.json
│
├── mini-app/                    # Telegram Mini App (React + Vite)
│   ├── src/
│   │   ├── components/          # Reusable UI (charts, cards, forms)
│   │   ├── pages/               # Route-level views
│   │   │   ├── Dashboard.tsx
│   │   │   ├── ExerciseLibrary.tsx
│   │   │   ├── Nutrition.tsx
│   │   │   ├── Progress.tsx
│   │   │   └── Recipes.tsx
│   │   ├── hooks/               # Supabase data hooks
│   │   ├── lib/
│   │   │   ├── supabase.ts      # Supabase client (anon key)
│   │   │   └── telegram.ts      # initData validation + JWT exchange
│   │   └── store/               # Client state (Zustand or Jotai)
│   └── vite.config.ts
│
├── web-app/                     # Next.js 15 Web App
│   ├── app/
│   │   ├── (auth)/              # Login, signup, Telegram linking
│   │   ├── (dashboard)/         # Authed routes
│   │   │   ├── chat/            # Streaming AI chat
│   │   │   ├── workouts/        # Program view + logging
│   │   │   └── nutrition/       # Nutrition dashboard
│   │   └── api/                 # Server-only API routes
│   │       ├── chat/route.ts    # Proxies to Edge Functions
│   │       └── auth/route.ts    # Supabase Auth callbacks
│   └── lib/
│       ├── supabase-server.ts   # Server-side Supabase client
│       └── supabase-client.ts   # Browser Supabase client
│
├── supabase/
│   ├── functions/               # Edge Functions (Deno)
│   │   ├── chat/                # Streaming AI chat with RAG
│   │   ├── telegram-auth/       # initData → Supabase JWT exchange
│   │   ├── program-gen/         # Async program generation trigger
│   │   └── hybrid-search/       # Reusable RRF search function
│   ├── migrations/              # Database schema migrations
│   └── seed/                    # Exercise DB + knowledge base seed
│
└── shared/
    ├── types/                   # TypeScript interfaces shared across apps
    └── constants/               # Model tier config, feature flags
```

### Structure Rationale

- **telegram-bot/**: n8n workflows stored as versioned JSON — single source of truth, can be imported/exported via n8n API.
- **mini-app/**: Fully separate Vite app — deployed to Cloudflare Pages, uses Supabase anon key with RLS as auth boundary. No server needed.
- **web-app/**: Next.js App Router for SSR + streaming. API routes act as a thin proxy to Edge Functions, keeping service-role key server-side only.
- **supabase/functions/**: Edge Functions colocated with DB schema — tight coupling intentional, they access DB via service role in same Supabase project.
- **shared/**: TypeScript types prevent drift between Mini App and Web App that both consume the same Supabase schema.

## Architectural Patterns

### Pattern 1: Dual-Path Authentication (Telegram vs. Web)

**What:** Two separate auth flows that converge to the same Supabase user identity. Telegram Mini App uses initData HMAC validation to exchange for a Supabase custom JWT. Web App uses standard Supabase Auth (email/password or OAuth).

**When to use:** Any system supporting both a Telegram entry point and a standalone web app against the same data.

**Trade-offs:** Adds `telegram-auth` Edge Function complexity, but enables full RLS on all tables regardless of entry point.

```typescript
// Edge Function: telegram-auth
// Validates Telegram initData, creates/finds user, issues custom JWT
const hmac = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
if (hmac !== hash) throw new Error('Invalid initData');
const { data: { user } } = await supabase.auth.admin.createUser({
  user_metadata: { telegram_id: userId }
});
const token = await supabase.auth.admin.createCustomToken(user.id);
return new Response(JSON.stringify({ token }));
```

### Pattern 2: Single Webhook Router → Sub-Workflow Dispatch (n8n)

**What:** Telegram allows exactly one webhook URL per bot. n8n's single Telegram Trigger workflow receives all messages, classifies intent via an EASY-tier LLM call, then routes to specialized sub-workflows via HTTP request or n8n Execute Workflow node.

**When to use:** Any Telegram bot built on n8n. Non-negotiable given the single-webhook constraint.

**Trade-offs:** Adds one LLM call per message (cheap with EASY tier model). Avoids the critical pitfall of activating multiple Telegram Trigger workflows (only last one receives messages).

```
Telegram Trigger
    → Intent Classifier (EASY model, ~$0.0001/call)
    → Switch Node
        ├── "log_workout"     → Workout Logging Sub-workflow
        ├── "log_meal"        → Nutrition Logging Sub-workflow
        ├── "question"        → RAG Chat Edge Function (webhook call)
        └── "unknown"         → Fallback Handler
```

### Pattern 3: Edge Function Streaming with RAG Context Injection

**What:** For real-time AI chat, Supabase Edge Function performs hybrid search on pgvector + tsvector, prepends top-K results as system context, then streams the LLM response back via Server-Sent Events.

**When to use:** Any feature requiring sub-second perceived latency for AI responses.

**Trade-offs:** Edge Functions have execution time limits (50ms CPU, not wall clock). Long RAG + LLM calls work because wall-clock time is what matters for streaming.

```typescript
// Edge Function: chat
const [vectorResults, ftResults] = await Promise.all([
  db.rpc('match_exercises', { embedding, limit: 20 }),
  db.rpc('search_exercises_fts', { query, limit: 20 })
]);
const reranked = reciprocalRankFusion(vectorResults, ftResults).slice(0, 5);
const stream = await openrouter.chat.completions.create({
  model: 'MEDIUM_TIER_MODEL',
  messages: [{ role: 'system', content: buildContext(reranked) }, ...history],
  stream: true
});
return new Response(stream.toReadableStream());
```

### Pattern 4: Three-Tier AI Cost Routing

**What:** Map task complexity to model cost tier. All calls go through one OpenRouter endpoint; model selection is determined by the calling code.

**When to use:** Any AI product with $-/user/month constraints.

| Tier | Tasks | Model Profile | Approx Cost |
|------|-------|---------------|-------------|
| HARD | Program generation, weekly analysis | Flagship (Claude Opus / GPT-4o) | ~$0.01-0.05/call |
| MEDIUM | Coaching chat, form cues, recipe gen | Mid-tier (Claude Sonnet / GPT-4o-mini) | ~$0.001-0.005/call |
| EASY | Intent classification, slot extraction | Fast/cheap (Llama 3, Mistral) | ~$0.0001/call |
| TRIVIAL | Macro math, unit conversion | Formula-based or nano models | ~$0.00001/call |

### Pattern 5: n8n for Async, Edge Functions for Real-Time

**What:** Hard separation of concerns. n8n owns all scheduled, batch, and multi-step background jobs. Edge Functions own all synchronous user-facing requests requiring streaming or low latency.

**When to use:** Whenever you have both scheduled automation and real-time user interaction in the same system.

**Trade-offs:** Two execution environments to maintain, but the boundary is clean and both excel at their role.

## Data Flow

### Telegram Bot Message Flow

```
User sends message to Telegram
    ↓
Telegram Bot API → POST to n8n Webhook URL
    ↓
n8n: Intent Classification (EASY model via OpenRouter)
    ↓
n8n: Switch Node routes by intent
    ├── Log workout → Update workout_sets table → Confirm reply
    ├── Log meal → USDA API lookup → Insert nutrition_logs → Summary reply
    ├── Question → POST to Supabase Edge Function (chat)
    │       ↓
    │   Edge Fn: Hybrid search (pgvector + tsvector + RRF)
    │       ↓
    │   Edge Fn: OpenRouter MEDIUM model (streaming)
    │       ↓
    │   n8n: Receives streamed response → Sends Telegram message
    └── /start or unknown → Onboarding workflow or fallback
```

### Telegram Mini App Data Flow

```
User opens Mini App (Telegram WebView)
    ↓
Frontend: Extract window.Telegram.WebApp.initData
    ↓
POST initData to Supabase Edge Function: telegram-auth
    ↓
Edge Fn: HMAC validate initData using bot token
Edge Fn: Upsert user in Supabase Auth (custom JWT)
    ↓
Frontend: Store JWT → Supabase client authenticates
    ↓
Frontend: All subsequent reads/writes go directly to Supabase
(RLS policies enforce user data isolation)
```

### Program Generation Flow (Async)

```
Trigger: Onboarding complete OR weekly check-in due
    ↓
n8n workflow begins
    ↓
n8n: Fetch user profile, workout history, RPE logs from Supabase
    ↓
n8n: RAG search — training science KB for methodology
    ↓
n8n: OpenRouter HARD model (full program generation prompt)
    ↓
n8n: Parse structured program JSON
    ↓
n8n: Upsert mesocycles + sessions + sets tables in Supabase
    ↓
n8n: Notify user via Telegram message
```

### Hybrid Search Data Flow

```
Query: "Romanian deadlift hamstring" (user exercise search)
    ↓
Parallel execution:
├── pgvector cosine search (top 20 by embedding similarity)
└── tsvector full-text search (top 20 by BM25 rank)
    ↓
Reciprocal Rank Fusion: score = 1/(60 + rank_vector) + 1/(60 + rank_fts)
    ↓
Return top 5 merged results (precision: ~84% vs ~62% vector-only)
```

### State Management (Mini App)

```
Supabase Realtime (subscription on user's active workout)
    ↓ (subscribe)
React components ←→ Zustand store ←→ Supabase client mutations
                                          ↓
                                    PostgreSQL (RLS enforced)
```

## Build Order (Dependency Graph)

The component dependencies impose a specific build sequence:

```
1. Database Schema + RLS Policies
       ↓
2. Supabase Auth + telegram-auth Edge Function
       ↓
3. Exercise DB Seeding + Embeddings (pgvector)
       ↓
4. Hybrid Search Edge Function (reusable)
       ↓
5. Telegram Bot: Single webhook router + intent classification
       ↓ (parallel after step 5)
6a. n8n Onboarding Workflow          6b. Mini App (React + Vite)
       ↓                                     ↓
7a. n8n Program Generation           7b. Mini App workout logging UI
       ↓                                     ↓
8a. n8n Weekly Check-in              8b. Mini App nutrition + progress UI
       ↓
9. Next.js Web App (streaming chat + full feature parity)
       ↓
10. Scheduled n8n workflows (reminders, deload detection)
```

**Rationale:** Database and auth must exist before any client can connect. Exercise embeddings must exist before RAG-dependent features can work. The bot router (step 5) gates all n8n workflows. Mini App and async n8n workflows can be built in parallel once bot router and auth exist.

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 1-10 users | Current architecture is fine. Supabase free tier, n8n single instance. |
| 10-500 users | Monitor OpenRouter spend. Add embedding cache (store embeddings per user query in Redis or Supabase). Program gen is the cost spike — batch during off-hours. |
| 500-5k users | Supabase Pro tier for connection pooling (PgBouncer). n8n queue mode (Redis-backed) for async workflow concurrency. Add pgvector HNSW index tuning (increase ef_search). |
| 5k+ users | Consider dedicated PostgreSQL for write volume. Separate read replica for RAG queries. Edge Function regional routing already handled by Supabase infra. |

### Scaling Priorities

1. **First bottleneck:** OpenRouter API costs — mitigate via aggressive EASY/TRIVIAL routing and response caching in Supabase.
2. **Second bottleneck:** n8n concurrent workflow execution — mitigate via queue mode and job prioritization.
3. **Third bottleneck:** pgvector query time under load — mitigate via HNSW index tuning and pre-computed embeddings for common queries.

## Anti-Patterns

### Anti-Pattern 1: Multiple Telegram Trigger Workflows in n8n

**What people do:** Create one n8n workflow per feature, each with a Telegram Trigger node.

**Why it's wrong:** Telegram allows exactly one webhook URL per bot. Only the most recently activated workflow receives messages. All others are silently ignored.

**Do this instead:** Single webhook-entry workflow with intent classification and Switch node routing. One workflow owns the Telegram connection; all others are called as sub-workflows or via Execute Workflow node.

### Anti-Pattern 2: Calling Supabase Service Role Key from Frontend

**What people do:** Embed the Supabase service role key in the Mini App or Web App frontend to bypass RLS.

**Why it's wrong:** Service role bypasses all Row Level Security. Any user who inspects the network tab owns all users' data.

**Do this instead:** Frontend always uses anon key. RLS policies enforce access. Server-side code (Next.js API Routes, Edge Functions) uses service role key only where necessary.

### Anti-Pattern 3: Streaming LLM Calls Inside n8n Workflows

**What people do:** Try to stream AI responses within n8n to achieve real-time feel in Telegram chat.

**Why it's wrong:** n8n workflows execute synchronously per node. Streaming responses requires server-sent events with persistent connections — not how n8n processes data. This creates latency spikes and execution timeouts.

**Do this instead:** n8n sends a "typing..." indicator, then POSTs to a Supabase Edge Function for the actual LLM call. Edge Function streams back a complete response. n8n sends the completed response as a Telegram message.

### Anti-Pattern 4: Storing User Conversation History in n8n Memory

**What people do:** Use n8n's built-in memory nodes for AI conversation context.

**Why it's wrong:** n8n memory is workflow-scoped and ephemeral across executions. Multi-turn coaching conversations need persistent, queryable history per user.

**Do this instead:** Store all messages in a `messages` table in Supabase. Edge Functions and n8n fetch recent message history via Supabase RPC at the start of each AI call.

### Anti-Pattern 5: Vector-Only Search for Exercise Database

**What people do:** Embed exercise names and descriptions, use cosine similarity for all queries.

**Why it's wrong:** Users search for "Romanian deadlift" (exact name) as often as "hip hinge hamstring exercise" (semantic). Vector search alone achieves ~62% precision. Users doing exact searches get wrong results.

**Do this instead:** Hybrid search — pgvector cosine similarity + tsvector full-text search + Reciprocal Rank Fusion merge. Achieves ~84% precision with zero additional infrastructure.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Telegram Bot API | n8n Telegram Trigger (webhook) + Telegram Send Message nodes | Single webhook URL per bot — critical constraint |
| Telegram Mini App | WebApp.initData passed to telegram-auth Edge Function | HMAC validated server-side using bot token |
| OpenRouter | HTTP REST (OpenAI-compatible) from Edge Functions and n8n | Store model names in env vars for tier swapping |
| USDA FoodData Central | HTTP GET from n8n (nutrition logging workflow) | Free API, no auth required, rate limit 1000/hr/key |
| Supabase Storage | Direct client SDK upload from Mini App (with auth) | For progress photos; RLS-protected storage buckets |
| Cloudflare Pages | Git-based deploy from mini-app/ directory | Mini App is a pure static SPA — no server needed |
| Vercel | Git-based deploy from web-app/ directory | Next.js SSR + Edge Runtime supported natively |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| n8n ↔ Supabase Edge Functions | HTTP webhook POST — n8n calls Edge Fn URL with service role key in header | Used when n8n needs real-time AI response |
| n8n ↔ Supabase DB | Supabase node (REST) or HTTP with anon/service key | Use service key for admin writes (program upsert) |
| Mini App ↔ Supabase | Supabase client SDK, user JWT from telegram-auth exchange | RLS enforces isolation, no Edge Fn proxy needed |
| Web App ↔ Supabase | Supabase SSR client (server components) + browser client (client components) | Service role only in Next.js API Routes, never browser |
| Web App ↔ OpenRouter | Via Next.js API Route proxy — never direct from browser | Keeps OpenRouter API key server-side only |
| Edge Functions ↔ DB | Service role client (bypasses RLS by design) | Only for system-level writes; user-scoped reads still use RLS |

## Sources

- [Supabase Edge Functions Architecture](https://supabase.com/docs/guides/functions/architecture) — MEDIUM confidence (official docs, streaming details sparse)
- [Supabase Edge Functions Auth](https://supabase.com/docs/guides/functions/auth) — HIGH confidence (official docs)
- [Telegram Mini Apps Init Data](https://docs.telegram-mini-apps.com/platform/init-data) — HIGH confidence (official Telegram docs)
- [Building Hybrid Search with pgvector + RRF](https://dev.to/lpossamai/building-hybrid-search-for-rag-combining-pgvector-and-full-text-search-with-reciprocal-rank-fusion-6nk) — HIGH confidence (verified SQL patterns, 62%→84% precision improvement documented)
- [n8n Telegram Single Webhook Constraint](https://community.n8n.io/t/2-active-telegram-workflows/79256) — HIGH confidence (n8n community, confirmed limitation)
- [OpenRouter Provider Routing Docs](https://openrouter.ai/docs/guides/routing/provider-selection) — HIGH confidence (official docs)
- [Agentic RAG n8n + Supabase + pgvector Pipeline](https://github.com/anshwysmcbel2710/agentic-rag-n8n-ingestion-pipeline) — MEDIUM confidence (community implementation)
- [RAG in n8n with Supabase](https://michalpele.medium.com/the-missing-manual-rag-in-n8n-with-supabase-b827a0e7f1b1) — MEDIUM confidence (community article, patterns verified)

---
*Architecture research for: AI Fitness Coaching System (FitCoach AI)*
*Researched: 2026-03-20*
