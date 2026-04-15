<!-- GSD:project-start source:PROJECT.md -->
## Project

**FitCoach AI**

An intelligent AI fitness coach and nutritionist delivered through a Telegram bot + Mini App (Phase 1) with a standalone Next.js web app added later (Phase 2). It provides personalized workout programming, real-time exercise guidance with video demos, natural language nutrition tracking with recipes, and adaptive progress analysis. Built for Pablo initially, but multi-user ready from day one.

**Core Value:** Users get a personalized, science-based workout program that adapts weekly based on their logged performance, RPE feedback, and recovery signals — replacing the need for a human personal trainer.

### Constraints

- **Cost**: AI costs must stay under $2/user/month — drives three-tier model routing and aggressive caching
- **Tech stack**: Supabase (managed backend), OpenRouter (AI gateway), n8n (async automation), React+Vite (Mini App), Next.js 15 (Web App)
- **Auth**: Telegram initData validation for Mini App, Supabase Auth for Web App, account linking between both
- **Security**: Row Level Security on every user-data table, service role key server-side only
- **Embeddings**: OpenAI text-embedding-3-small (1536 dimensions) via OpenRouter
- **Performance**: Edge Functions for latency-sensitive AI chat/streaming, n8n for async batch workflows
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

## Verdict on Proposed Stack
## Recommended Stack
### Core Technologies
| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Supabase | Pro ($25/mo) | Managed PostgreSQL, Auth, Storage, Edge Functions, Realtime | Single backend service eliminates operational overhead; pgvector built-in; RLS enforced at DB layer; 2M Edge Function invocations/month included. [HIGH confidence] |
| pgvector | 0.8.x (latest) | Vector similarity search for RAG | HNSW index outperforms IVFFlat on fitness exercise DB of 2,500 records; handles hybrid search natively with tsvector; ships with Supabase Pro. [HIGH confidence] |
| OpenRouter | — | AI model gateway | Pass-through pricing (no markup), 400+ models, automatic fallbacks, model-agnostic — eliminates vendor lock-in. Official Vercel AI SDK provider package available (`@openrouter/ai-sdk-provider` v2.3.1). [HIGH confidence] |
| grammY | 1.41.1 | Telegram bot framework (Node.js/TypeScript) | TypeScript-first, modern middleware architecture, supports serverless/edge deployments, actively maintained (Telegram Bot API 9.5 support as of March 2026), lighter than Telegraf. [HIGH confidence] |
| React + Vite | React 18, Vite 5.x | Telegram Mini App frontend | Official Telegram Mini Apps React+Vite template uses React 18 + Vite 5.x. React 19 not yet widely adopted in TMA templates — use React 18 to avoid compatibility risks with tma.js SDK. [MEDIUM confidence] |
| @telegram-apps/sdk-react | 2.x | Telegram platform hooks | Official SDK providing `useSignal`, `useLaunchParams` and other React hooks for Mini App platform features. Install this instead of bare `@tma.js/sdk`. [HIGH confidence] |
| Next.js | 15.x | Phase 2 standalone web app | App Router with RSC, streaming via Suspense, Server Actions, Turbopack. Standard choice for React full-stack apps with AI streaming. [HIGH confidence] |
| Vercel AI SDK | 6.x (`ai`) | Streaming AI chat in Next.js | Current major version as of 2025. SSE-based streaming, `useChat` hook, `streamText`/`streamObject` APIs. Works with OpenRouter via `@openrouter/ai-sdk-provider`. [HIGH confidence] |
| n8n (self-hosted) | Latest stable | Async workflows and automation | Handles scheduled reminders, weekly check-ins, batch embedding generation, progress analysis — all tasks too slow or batch-oriented for Edge Functions. Instance at n8n.erasmus.casa already operational. [HIGH confidence] |
| Cloudflare Pages | — | Mini App hosting | Unlimited bandwidth on free tier, 300+ edge locations globally, superior cost efficiency for static SPA. Correct choice for React+Vite Mini App. [HIGH confidence] |
| Vercel | — | Next.js web app hosting | Deep Next.js integration for RSC, streaming, incremental static regeneration. Edge Network globally distributed. [HIGH confidence] |
### AI Model Routing (Three-Tier Strategy)
| Tier | Task Examples | Model Class | Rationale |
|------|--------------|-------------|-----------|
| HARD | Program generation, weekly analysis | GPT-4o / Claude Sonnet / Gemini 1.5 Pro | Complex multi-step reasoning; low frequency; cost tolerable |
| MEDIUM | Coaching conversation, meal analysis | GPT-4o-mini / Claude Haiku / Gemini Flash | Good reasoning at ~10x lower cost than HARD tier |
| EASY | Intent classification, slot extraction | Any fast small model | Millisecond latency; near-zero cost |
| TRIVIAL | Macro math, simple lookups | Rule-based / DB query | Skip LLM entirely |
### Embeddings
| Model | Dimensions | Cost | Recommendation |
|-------|------------|------|----------------|
| `text-embedding-3-small` | 1536 | $0.02/1M tokens | **Use this.** 6.5x cheaper than 3-large. 75.8% vs 80.5% accuracy on benchmarks — acceptable gap for exercise/nutrition RAG. Start here, upgrade only if retrieval quality is insufficient. [HIGH confidence] |
| `text-embedding-3-large` | 3072 | $0.13/1M tokens | Only if small model produces poor fitness-domain recall. |
### Supporting Libraries
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@openrouter/ai-sdk-provider` | 2.3.1 | OpenRouter adapter for Vercel AI SDK | Used in every Next.js AI route and Edge Function calling LLMs |
| `@supabase/supabase-js` | 2.x | Supabase client | Used everywhere — Mini App, Next.js, Edge Functions |
| `@supabase/ssr` | latest | Supabase SSR helpers | Required for Next.js App Router cookie-based auth sessions |
| `@grammyjs/conversations` | latest | Bot conversation state | Multi-step onboarding flow (9-section intake) — grammY's conversation plugin handles state across messages |
| `@grammyjs/menu` | latest | Interactive inline menus | Workout guidance UI in the bot (set logging, RPE selection) |
| `@grammyjs/files` | latest | File/photo handling | Progress photo uploads via bot |
| `zustand` | 4.x | Client-side state (Mini App) | UI state: active workout session, navigation state, transient form state. Minimal boilerplate. [HIGH confidence] |
| `@tanstack/react-query` | 5.x | Server state (Mini App + Web App) | Supabase data fetching, caching, background refresh. Pair with Zustand — each handles different layer. [HIGH confidence] |
| `recharts` | 2.x | Charts (Mini App + Web App) | Progress charts, macro pie charts, trend lines. Lightweight, works in Telegram WebView. [MEDIUM confidence] |
| `zod` | 3.x | Schema validation | Validate Telegram initData, OpenRouter responses, API request bodies. Use everywhere. [HIGH confidence] |
| `date-fns` | 3.x | Date manipulation | Workout scheduling, deload cycles, streak calculation. Tree-shakeable. [HIGH confidence] |
### Development Tools
| Tool | Purpose | Notes |
|------|---------|-------|
| TypeScript | Type safety across entire codebase | Strict mode on all packages |
| Supabase CLI | Local development, migrations, Edge Function deployment | `supabase db push` for migrations, `supabase functions deploy` |
| Vite | Mini App dev server and build | HMR works inside Telegram WebView via ngrok tunnel |
| ESLint + Prettier | Code quality | Share config across monorepo packages |
| Turborepo | Monorepo build orchestration | If Mini App, Next.js app, and bot share code; optional for small team |
## Installation
# Bot (Node.js service)
# Mini App (React + Vite)
# Next.js Web App (Phase 2)
# Dev
## Alternatives Considered
| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| grammY | Telegraf | Telegraf has wider tutorial coverage but slower TypeScript adoption and less elegant serverless support; choose grammY for new TypeScript projects |
| grammY | python-telegram-bot | Only if Python is your primary language; grammY is better for Node.js/TypeScript monorepos |
| Supabase Edge Functions | AWS Lambda / Vercel Functions | If you need more than 2s CPU time for compute-heavy tasks; for AI streaming, the 2s CPU limit does NOT apply (streaming is async I/O) |
| Vercel AI SDK v6 | LangChain.js | LangChain adds significant complexity and bundle size for what this project needs; Vercel AI SDK is sufficient for streaming chat + tool calls |
| Cloudflare Pages (Mini App) | Vercel (Mini App) | Use Vercel only if Mini App becomes SSR-heavy; Cloudflare wins for pure static SPA hosting cost |
| pgvector + Supabase | Pinecone / Weaviate / Qdrant | Purpose-built vector DBs make sense at 50M+ vectors; at 2,500 exercises this is massive overkill and adds a paid dependency |
| @tanstack/react-query | SWR | Both are valid; React Query has better devtools, offline support, and richer caching semantics |
| text-embedding-3-small | text-embedding-3-large | Only upgrade if retrieval quality is measurably insufficient — 6.5x cost difference is not justified for this domain size |
## What NOT to Use
| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Telegraf | Slower TypeScript support, heavier than grammY, less active maintenance in 2025 | grammY 1.41.1 |
| Vercel AI SDK v4/v5 `ai/rsc` module | Removed in v6; `Message.content` replaced with `parts` array; old tutorials are broken | Vercel AI SDK v6 with `@ai-sdk/rsc` package |
| LangChain.js | Bundle bloat, abstraction leakage, frequent breaking changes; 80% of its features are unused for a focused coaching bot | Vercel AI SDK v6 + direct OpenRouter calls |
| IVFFlat index for pgvector | Requires pre-set cluster count, degrades with data growth, must be rebuilt; HNSW is strictly better for this dataset size | HNSW index with `vector_cosine_ops` |
| React 19 for Telegram Mini App | Official TMA templates still on React 18 + Vite 5.x as of March 2026; React 19 compatibility with @telegram-apps/sdk-react is unverified | React 18.x + Vite 5.x |
| Native mobile app | Telegram Mini App covers mobile via WebView; native app duplicates the entire stack | PWA on Next.js web app |
| Redux Toolkit | Unnecessary complexity for this app; Zustand + React Query handles all state needs | Zustand (client state) + React Query (server state) |
| Direct OpenAI/Anthropic API | Vendor lock-in; separate billing accounts; no automatic fallback | OpenRouter with model env vars |
| `DEMO_KEY` for USDA FoodData Central | Rate limit of 30 req/hour, unsuitable for production | Sign up for free API key (1,000 req/hour) |
## Stack Patterns by Variant
- Use Supabase Edge Function → OpenRouter via `@openrouter/ai-sdk-provider`
- The 2-second CPU limit does NOT block streaming: streaming awaits async I/O, not CPU
- Use `streamText()` from `ai` package in Edge Function
- Wall clock limit is 400s on paid plans — sufficient for any LLM response
- Use n8n workflows, not Edge Functions
- Edge Functions are stateless per-request; n8n has built-in scheduling, retries, and workflow history
- Validate `initData` HMAC-SHA256 server-side in Edge Function (never in the client)
- Exchange valid initData for a custom Supabase JWT using `supabase.auth.admin.createUser()` + custom claims
- Store `telegram_id` in JWT claims for RLS policies
- Store both `embedding vector(1536)` and `fts tsvector` on the exercises table
- Use Supabase's documented RRF hybrid search stored procedure
- HNSW index on embedding (`vector_cosine_ops`), GIN index on fts column
- Route 90%+ of messages to EASY/MEDIUM tier models
- Only fire HARD tier for program generation (once per week per user at most)
- Cache embedding lookups aggressively in Postgres (exercise embeddings don't change)
## Version Compatibility
| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| `ai` v6 | `@openrouter/ai-sdk-provider` v2.3.1 | Official OpenRouter SDK provider; verified working |
| `ai` v6 | Next.js 15 App Router | Designed for App Router streaming patterns |
| `@telegram-apps/sdk-react` 2.x | React 18.x | Tested with React 18; React 19 compatibility unverified |
| `grammy` 1.41.1 | Telegram Bot API 9.5 | Current as of March 1, 2026 |
| `@supabase/supabase-js` 2.x | `@supabase/ssr` latest | Required pair for Next.js SSR auth |
| pgvector 0.8.x | PostgreSQL 15+ | HNSW index available since pgvector 0.5.0; Supabase ships current version |
| Vercel AI SDK v6 | NOT backward compatible with v4/v5 | `ai/rsc` moved to `@ai-sdk/rsc`; `Message.content` → `parts` array; migration guide available |
## Critical Implementation Notes
### Supabase Edge Functions CPU Limit — Not a Blocker for Streaming
### Telegram initData Authentication — Do Not Skip Validation
### Vercel AI SDK v6 Breaking Changes — Read Migration Guide Before Coding
- `ai/rsc` → `@ai-sdk/rsc` (separate package)
- `useChat` message `.content` → `.parts` array
- `StreamData` class removed (use UI message streams)
- `maxSteps` replaced with `stopWhen`
## Sources
- [Supabase Edge Functions Limits](https://supabase.com/docs/guides/functions/limits) — CPU/memory/wall clock limits, verified HIGH confidence
- [Supabase Hybrid Search Docs](https://supabase.com/docs/guides/ai/hybrid-search) — RRF pattern, HNSW + GIN indexes, HIGH confidence
- [Supabase pgvector Extension](https://supabase.com/docs/guides/database/extensions/pgvector) — pgvector setup, HIGH confidence
- [grammY Official Site](https://grammy.dev/) — Bot API 9.5 support confirmed March 2026, HIGH confidence
- [grammy npm](https://www.npmjs.com/package/grammy) — Version 1.41.1 confirmed, HIGH confidence
- [OpenRouter Quickstart](https://openrouter.ai/docs/quickstart) — Current integration patterns, HIGH confidence
- [OpenRouter AI SDK Provider GitHub](https://github.com/OpenRouterTeam/ai-sdk-provider) — v2.3.1, HIGH confidence
- [Vercel AI SDK Introduction](https://ai-sdk.dev/docs/introduction) — v6 is current, HIGH confidence
- [AI SDK v6 Migration Guide](https://ai-sdk.dev/docs/migration-guides/migration-guide-6-0) — Breaking changes documented, HIGH confidence
- [OpenAI text-embedding-3-small vs large](https://platform.openai.com/docs/models/text-embedding-3-small) — Cost/quality tradeoff, HIGH confidence
- [Telegram Mini Apps React Template](https://github.com/Telegram-Mini-Apps/reactjs-template) — React 18 + Vite 5.x confirmed, MEDIUM confidence (React 19 compatibility unverified)
- [USDA FoodData Central API Guide](https://fdc.nal.usda.gov/api-guide/) — 1,000 req/hour rate limit, HIGH confidence
- WebSearch — Supabase pricing $25/mo Pro, Cloudflare Pages vs Vercel, n8n self-hosted patterns — MEDIUM confidence
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, or `.github/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `$gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `$gsd-debug` for investigation and bug fixing
- `$gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `$gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
