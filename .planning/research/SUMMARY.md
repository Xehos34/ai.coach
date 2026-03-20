# Project Research Summary

**Project:** AI Coach (FitCoach AI)
**Domain:** AI Fitness Coaching — Telegram Bot + Mini App + Next.js Web App
**Researched:** 2026-03-20
**Confidence:** HIGH

## Executive Summary

This is a multi-surface AI fitness coaching system built to deliver personalized workout programming, nutrition tracking, and evidence-based coaching guidance through Telegram (bot + Mini App) as the primary channel, with a Next.js web app as a richer secondary surface. The consensus approach from research is to build on Supabase as a single managed backend (PostgreSQL + pgvector + Auth + Edge Functions), n8n for all async/scheduled automation, and OpenRouter as a model-agnostic AI gateway. The architecture separates concerns cleanly: Supabase Edge Functions handle real-time AI streaming, n8n handles everything batch or scheduled, and the dual-surface client layer (Telegram Mini App on Cloudflare Pages, Next.js on Vercel) consumes the same Supabase schema with RLS enforcing data isolation.

The recommended approach is to build foundationally first — schema, RLS, auth, and the 2,500-exercise database with HNSW-indexed pgvector embeddings — before any AI or client feature is attempted. Feature research confirms that the core loop (onboarding → program generation → daily workout logging with RPE → nutrition tracking) must be complete and working before any secondary feature adds value. Three-tier AI model routing (HARD/MEDIUM/EASY/TRIVIAL via OpenRouter) is a cross-cutting concern that must be built before individual AI features, not bolted on later. The natural language meal logging pipeline must ground all macros against the USDA FoodData Central API — LLM-only macro estimation is consistently inaccurate and represents a trust-destroying failure mode.

The primary risks are security (service_role key exposure, Telegram initData bypass), data integrity (phantom exercise IDs in AI-generated programs, LLM hallucinating macros), and cost (AI routing misclassification causing budget overrun). All three are fully preventable with patterns established at project initialization: two-client Supabase pattern, server-side initData HMAC validation before any user data is written, two-step exercise resolution (LLM intent → DB JOIN), and per-call cost logging with circuit breakers. Research confidence is HIGH across all four domains, with the only uncertainty being React 19 compatibility with the Telegram Mini App SDK (not a risk if React 18 is used as recommended).

## Key Findings

### Recommended Stack

The stack is validated and ready for implementation. Supabase Pro eliminates the need for separate PostgreSQL, vector database, auth, storage, and realtime services — pgvector 0.8.x with HNSW index handles the 2,500-exercise RAG dataset at ~1.5ms per query. grammY 1.41.1 is the correct TypeScript-first Telegram bot framework (not Telegraf). Vercel AI SDK v6 is current — breaking changes from v4/v5 require attention (`ai/rsc` moved to `@ai-sdk/rsc`, `Message.content` replaced with `parts` array). OpenRouter with `@openrouter/ai-sdk-provider` v2.3.1 provides model-agnostic routing at pass-through pricing.

A critical clarification verified in research: Supabase Edge Function's 2-second CPU limit does NOT block LLM streaming. Streaming awaits async I/O, not CPU — the relevant limit is the 400s wall-clock timeout on paid plans, which is never hit in practice for conversational AI.

**Core technologies:**
- Supabase Pro: Managed PostgreSQL + pgvector + Auth + Edge Functions + Storage — single backend, eliminates operational overhead
- grammY 1.41.1: Telegram Bot API 9.5, TypeScript-first, serverless-compatible — do not use Telegraf
- Vercel AI SDK v6 (`ai`): SSE streaming, `useChat`, `streamText` — read migration guide before coding
- OpenRouter + `@openrouter/ai-sdk-provider` v2.3.1: Model-agnostic gateway, automatic fallbacks, pass-through pricing
- n8n (self-hosted, already running): Scheduled workflows, batch operations, async program generation — existing instance at n8n.erasmus.casa
- React 18 + Vite 5.x: Telegram Mini App frontend — do not upgrade to React 19 (compatibility unverified with @telegram-apps/sdk-react)
- Next.js 15 + Vercel: Phase 2+ web app with App Router streaming
- `text-embedding-3-small` (1536 dims): Exercise RAG embeddings — 6.5x cheaper than large model, acceptable quality gap for this dataset size
- Zustand 4.x + TanStack Query 5.x: Client state + server state management pair

### Expected Features

Feature research is HIGH confidence and corroborated against competitor analysis (Fitbod, Hevy, Freeletics). The core differentiator is combining conversational LLM coaching with evidence-based programming methodology (Schoenfeld/Helms/Nuckols) and RAG over a grounded exercise database — no competitor does all three.

**Must have (table stakes) — v1:**
- Conversational onboarding (9 sections, under 90s to first value moment) — no program without this context
- AI workout program generation with LLM + RAG grounding — the core product promise
- Exercise database (2,500 exercises with embeddings + demos/form cues) — blocks all RAG-dependent features
- Workout session logging with sets/reps/weight/RPE + rest timer — primary daily interaction loop
- Auto-progression from RPE signals — differentiates from static plan apps
- Natural language meal logging grounded against USDA FoodData Central API — nutrition is 80% of body composition
- Daily macro summary vs targets — closes the daily nutrition feedback loop
- Weight tracking — simplest progress signal
- Workout history + PR tracking — motivational return driver
- Scheduled reminders (workout + nutrition) via n8n — behavior change requires prompts
- Three-tier AI model routing (cross-cutting) — must be built before any individual AI feature

**Should have (competitive) — v1.x:**
- Weekly AI check-in with program adjustment (requires 2+ weeks of logged data)
- Progress charts and trend analysis (requires 2–4 weeks of data before charts are informative)
- Body measurements tracking and progress photos
- RAG training science knowledge base (extends exercise DB RAG)
- Recipe system (after nutrition logging proves sticky)
- Deload detection via n8n RPE trend analysis (requires 3+ weeks RPE data)

**Defer (v2+):**
- Standalone Next.js web app — Telegram Mini App proves concept first
- Household meal coordination mode — validate individual nutrition flow first
- Strength benchmarks (Wilks/bodyweight ratios) — motivational polish
- Wearable integration — defined out of scope in PROJECT.md
- Native iOS/Android — Telegram Mini App covers mobile via WebView

**Anti-features to avoid:** Video form analysis (wrong-side complexity), full shopping list generation (scope creep), social/leaderboard features (dilutes coaching value), gamification with punishing streak resets, WebSocket infrastructure for things that work fine with optimistic UI.

### Architecture Approach

The architecture follows a clean three-layer pattern: Client Layer (Telegram Bot via n8n, Telegram Mini App on Cloudflare Pages, Next.js web app on Vercel) → Entry Points (n8n webhook handler, Supabase Edge Functions, Next.js API Routes) → Intelligence Layer (OpenRouter tiered routing) → Data Layer (Supabase PostgreSQL + pgvector + Storage). The hard boundary is n8n for async/scheduled vs Edge Functions for real-time streaming — this is non-negotiable given n8n's synchronous execution model. Conversation history is stored in Supabase, not n8n memory (which is ephemeral across executions).

**Major components:**
1. Telegram Bot (n8n) — single webhook router with intent classification Switch node; sub-workflow dispatch pattern is required because Telegram allows exactly one webhook URL per bot
2. Supabase Edge Functions — real-time AI streaming chat with RAG context injection; telegram-auth initData → JWT exchange
3. n8n Async Workflows — onboarding, program generation, weekly check-ins, scheduled reminders, deload detection
4. Telegram Mini App (React + Vite, Cloudflare Pages) — Zustand + TanStack Query, direct Supabase SDK with user JWT
5. Hybrid Search (pgvector + tsvector + RRF fusion) — improves exercise retrieval precision from ~62% (vector-only) to ~84%
6. OpenRouter Gateway — four-tier model routing: HARD (program gen) / MEDIUM (coaching chat) / EASY (intent classification) / TRIVIAL (math/lookups)
7. USDA FoodData Central API — mandatory grounding for all macro data; cached in `food_items` table

**Build order imposed by dependencies:**
1. Database schema + RLS policies
2. Supabase Auth + telegram-auth Edge Function
3. Exercise DB seeding + pgvector HNSW index
4. Hybrid search Edge Function (reusable)
5. Telegram Bot: single webhook router + intent classification
6. [Parallel] n8n onboarding workflow + Mini App shell
7. [Parallel] n8n program generation + Mini App workout logging UI
8. [Parallel] n8n weekly check-in + Mini App nutrition + progress UI
9. Next.js web app (streaming chat + full feature parity)
10. Scheduled n8n workflows (reminders, deload detection)

### Critical Pitfalls

1. **Phantom exercise IDs in AI-generated programs** — LLM generates exercise names/IDs that don't exist in the database. Prevention: two-step approach (LLM generates intent, RAG resolves to verified IDs), post-generation JOIN validation before saving, reject programs with unresolvable references. Must be addressed before any user-facing program generation.

2. **service_role key exposure to client** — service_role in `NEXT_PUBLIC_` or `VITE_` env var bypasses all RLS. Prevention: two-client pattern from day one (`supabasePublic` anon key for client-side, `supabaseAdmin` service_role for server-side only), CI bundle scan before every deployment. Zero tolerance — enforce at project initialization.

3. **Telegram initData not validated server-side** — allows any attacker to impersonate any user. Prevention: full HMAC-SHA256 validation + timestamp freshness check in `telegram-auth` Edge Function before issuing Supabase JWT. Must be complete before any user data is stored.

4. **LLM hallucinating macros without USDA grounding** — LLMs systematically underestimate portions and have high variance on macronutrients. Prevention: always resolve food items against USDA FoodData Central API; cache lookups in `food_items` table to avoid 1,000 req/hour rate limit; LLM extracts intent (food name + quantity + unit), app looks up actual nutritional data.

5. **n8n workflow silent failures on onboarding/program generation** — critical user flows fail with no notification. Prevention: Error Trigger workflow on all external-service nodes; retry with exponential backoff on OpenRouter and USDA HTTP nodes; idempotent `job_status` field in DB (`queued`/`processing`/`complete`/`failed`).

6. **Training volume outside MEV-MRV safety bounds** — AI generates programs with unsafe volume for user's experience level. Prevention: MEV/MRV/MAV constants table injected into generation context; post-generation programmatic validator rejects out-of-range programs; hard MRV cap at application layer (not prompt layer) for auto-progression.

7. **pgvector HNSW index not created before seeding** — sequential scan on 2,500+ rows takes 650ms+ per query instead of ~1.5ms. Prevention: HNSW index creation is the final step of seeding migration; verify with `EXPLAIN ANALYZE` after seeding; `m=16, ef_construction=64` for 1536-dimension embeddings.

## Implications for Roadmap

Based on research, the architecture imposes a clear build order. Foundation must precede everything. The exercise database must be seeded and indexed before any AI feature is built. Bot routing infrastructure must exist before any bot features are added. This suggests 6–7 phases.

### Phase 1: Foundation — Database, Auth, and Security
**Rationale:** Every subsequent phase depends on the database schema, RLS policies, and auth being correct from the start. The service_role key exposure and RLS silent-failure pitfalls are easiest to prevent at initialization and extremely costly to fix retroactively.
**Delivers:** Supabase schema with RLS, two-client Supabase pattern, telegram-auth Edge Function, Supabase Auth for web app, account linking (user_telegram_accounts), CI bundle scan for service_role key
**Addresses:** User profile, auth infrastructure, RLS on all tables
**Avoids:** service_role key exposure (Pitfall 3), RLS silent empty results (Pitfall 4), Telegram initData bypass (Pitfall 5)

### Phase 2: Exercise Database and RAG Infrastructure
**Rationale:** Exercise database with pgvector embeddings is required before workout program generation, exercise demos, and coaching responses can work. HNSW index must be created immediately after seeding — not deferred.
**Delivers:** 2,500 exercises seeded with embeddings, HNSW index created and verified via EXPLAIN ANALYZE, tsvector full-text search index, hybrid search Edge Function (RRF fusion), exercise API accessible to both bot and Mini App
**Addresses:** Exercise demos + form cues, RAG exercise retrieval
**Avoids:** pgvector no HNSW index (Pitfall 10), vector-only search precision problem
**Stack:** pgvector 0.8.x, `text-embedding-3-small`, Supabase Edge Functions, HNSW `m=16 ef_construction=64`

### Phase 3: Telegram Bot Core — Onboarding and Program Generation
**Rationale:** The bot is the primary delivery channel. Single webhook router pattern must be established first (Telegram only allows one webhook). Onboarding feeds program generation; program generation is the core product promise. n8n error handling infrastructure (Error Trigger workflow, job_status tracking) must be in place before these workflows go live.
**Delivers:** grammY bot deployed, n8n single webhook router + intent classification, conversational onboarding workflow (9 sections), AI workout program generation with exercise ID validation, three-tier model routing, n8n error trigger + retry infrastructure
**Addresses:** Conversational onboarding, AI workout program generation, three-tier AI routing (cross-cutting concern established here)
**Avoids:** Multiple Telegram Trigger workflows (anti-pattern), phantom exercise IDs (Pitfall 1), volume outside MEV-MRV bounds (Pitfall 2), n8n silent failures (Pitfall 9), AI routing cost blowout (Pitfall 7)
**Stack:** grammY 1.41.1, @grammyjs/conversations, n8n self-hosted, OpenRouter tiered routing, MEV/MRV constants table

### Phase 4: Telegram Mini App — Core Workout Experience
**Rationale:** The Mini App is the primary rich UI surface for the daily workout loop. Workout session logging with RPE is required before auto-progression, weekly check-ins, or progress charts can deliver value. Rest timer and exercise demos are table stakes for in-workout usability.
**Delivers:** React + Vite Mini App on Cloudflare Pages, Telegram initData auth flow, workout dashboard, workout session logging (sets/reps/weight/RPE), rest timer, exercise library with search + demos, workout history + PR tracking, auto-progression logic
**Addresses:** Workout session logging, RPE feedback, exercise demos, rest timer, workout history, auto-progression
**Avoids:** Telegram session state loss (save all progress to DB immediately on each step), Edge Function cold starts (keep-alive ping)
**Stack:** React 18 + Vite 5.x, @telegram-apps/sdk-react 2.x, Zustand 4.x, TanStack Query 5.x, Cloudflare Pages

### Phase 5: Nutrition Tracking
**Rationale:** Nutrition tracking is 80% of body composition results and is a major feature differentiator over competitors. Natural language meal logging via USDA API grounding must be implemented correctly from the start — LLM-only macro estimation is a trust-destroying failure mode. USDA caching must be in place before any production usage.
**Delivers:** Natural language meal logging, USDA FoodData Central API integration with local caching in `food_items` table, daily macro summary vs targets, weight tracking, scheduled nutrition reminders via n8n
**Addresses:** Natural language meal logging, daily nutrition summary, weight tracking, scheduled reminders
**Avoids:** Macro hallucination (Pitfall 8), USDA rate limit (1,000 req/hour) via caching
**Stack:** USDA FoodData Central API (free key, not DEMO_KEY), n8n for scheduled reminders, Supabase for food_items cache

### Phase 6: Progress Tracking and Weekly AI Check-ins
**Rationale:** Progress charts require 2–4 weeks of data before they are informative — this phase is correctly deferred until after phases 4 and 5 generate real data. Weekly AI check-in requires minimum 2 weeks of session data to produce meaningful analysis.
**Delivers:** Progress charts and trend analysis, weekly AI check-in via n8n (RPE trend analysis + program adjustment), body measurements tracking, deload detection, per-call AI cost logging + per-user circuit breaker
**Addresses:** Weekly AI check-in, progress visualization, deload detection, cost controls
**Avoids:** AI routing cost blowout (Pitfall 7 — cost logging must be active before Phase 6 increases HARD-tier usage)
**Stack:** recharts 2.x, n8n scheduled workflows, OpenRouter cost tracking in Supabase

### Phase 7: Next.js Web App (Phase 2)
**Rationale:** Telegram Mini App proves the concept and generates real usage data. The web app adds richer desktop UX and streaming AI chat. Defer until core loop (Phases 1–6) is validated.
**Delivers:** Next.js 15 web app on Vercel, streaming AI chat with RAG, full feature parity with Mini App, Supabase SSR auth, Telegram account linking
**Addresses:** Standalone web app, streaming chat experience, desktop UX
**Stack:** Next.js 15, Vercel AI SDK v6, @supabase/ssr, Vercel

### Phase Ordering Rationale

- **Foundation before clients:** RLS, auth, and the two-client Supabase pattern cannot be retrofitted — exposure of service_role is a critical security failure that requires schema and architecture changes to remediate.
- **Exercise DB before AI features:** All AI features (program generation, coaching Q&A, exercise search) require grounded exercise data. Building these in the wrong order produces phantom references and meaningless output.
- **Bot router before bot features:** Telegram's single-webhook constraint means the router architecture must exist before any individual bot feature can be added. Adding features to a wrongly-structured bot requires rearchitecting.
- **Workout logging before check-ins and charts:** Weekly check-ins and progress charts need real data to be meaningful. Building them before users have logged sessions is premature.
- **Nutrition after workout core:** Nutrition tracking is a major feature but is independent of the workout loop. Users need the workout experience first to establish the habit loop before adding a second major daily behavior (meal logging).
- **Web app last:** Telegram Mini App is the faster path to validation. Web app adds scope without resolving the core product question.

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 3 (Bot + Program Generation):** MEV/MRV constants table needs domain research to populate accurately for all muscle groups and experience levels. Program generation prompt engineering requires iteration — plan for 2–3 rounds of prompt refinement.
- **Phase 5 (Nutrition):** USDA FoodData Central API search quality for non-English food names and branded foods needs validation. LLM food name extraction accuracy on ambiguous inputs needs testing.
- **Phase 7 (Web App):** Vercel AI SDK v6 streaming patterns in Next.js 15 App Router — read migration guide before implementation; breaking changes from v4/v5 are significant.

Phases with standard patterns (skip additional research):
- **Phase 1 (Foundation):** Supabase RLS + auth patterns are well-documented; two-client pattern is established.
- **Phase 2 (Exercise DB + RAG):** pgvector HNSW + hybrid search (RRF) patterns are fully documented in official Supabase docs.
- **Phase 4 (Mini App):** Telegram Mini App + React + Vite + initData auth is well-documented via official SDK and community.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Core technologies verified against official docs; versions confirmed as of March 2026; only uncertainty is React 19 TMA compatibility (mitigated by using React 18) |
| Features | HIGH | Verified across competitor analysis, fitness app retention research, and PROJECT.md requirements; feature dependency graph is accurate |
| Architecture | HIGH | Architecture validated against official docs; n8n single-webhook constraint confirmed in community; streaming via Edge Functions CPU-limit clarification verified in official Supabase docs |
| Pitfalls | HIGH | Most pitfalls verified against post-mortems, academic research, and official documentation; LLM nutrition accuracy validated by PMC research papers |

**Overall confidence:** HIGH

### Gaps to Address

- **MEV/MRV constants table values:** Research identified the need for this safety mechanism but the actual per-muscle, per-experience-level values need to be sourced from training science literature (Schoenfeld/Helms/Nuckols) during Phase 3 planning. Not blocking for architecture decisions.
- **React 19 + @telegram-apps/sdk-react compatibility:** Unresolved as of March 2026. Mitigated by committing to React 18 for the Mini App until official compatibility is confirmed.
- **Edge Function wall-clock streaming cutoff:** Documented as 400s but user-reported as 200s in practice. Mitigated by design: coach messages capped at 500 tokens, program generation routed async via n8n. Verify empirically early in Phase 3.
- **USDA API food name matching quality:** Rate limit and caching strategy are clear; accuracy of free-text search for ambiguous or non-English food names needs validation during Phase 5 implementation.
- **OpenRouter per-key credit limit configuration:** Research recommends this as a hard ceiling; specific configuration UI/API needs verification against current OpenRouter dashboard during Phase 3.

## Sources

### Primary (HIGH confidence)
- [Supabase Edge Functions Limits](https://supabase.com/docs/guides/functions/limits) — CPU/wall-clock limits, streaming clarification
- [Supabase Hybrid Search Docs](https://supabase.com/docs/guides/ai/hybrid-search) — RRF pattern, HNSW + GIN indexes
- [Supabase pgvector Extension](https://supabase.com/docs/guides/database/extensions/pgvector) — setup and index configuration
- [Supabase Edge Functions Auth](https://supabase.com/docs/guides/functions/auth) — initData → JWT exchange patterns
- [grammY Official Site](https://grammy.dev/) — Bot API 9.5 support confirmed March 2026
- [grammy npm](https://www.npmjs.com/package/grammy) — Version 1.41.1 confirmed
- [OpenRouter Quickstart](https://openrouter.ai/docs/quickstart) — current integration patterns
- [OpenRouter AI SDK Provider GitHub](https://github.com/OpenRouterTeam/ai-sdk-provider) — v2.3.1
- [Vercel AI SDK v6 Introduction](https://ai-sdk.dev/docs/introduction) — v6 is current
- [AI SDK v6 Migration Guide](https://ai-sdk.dev/docs/migration-guides/migration-guide-6-0) — breaking changes
- [Telegram Mini Apps Init Data](https://docs.telegram-mini-apps.com/platform/init-data) — HMAC validation spec
- [USDA FoodData Central API Guide](https://fdc.nal.usda.gov/api-guide/) — 1,000 req/hour/key rate limit
- [Supabase RLS Best Practices](https://makerkit.dev/blog/tutorials/supabase-rls-best-practices) — production patterns
- [pgvector HNSW vs IVFFlat](https://aws.amazon.com/blogs/database/optimize-generative-ai-applications-with-pgvector-indexing-a-deep-dive-into-ivfflat-and-hnsw-techniques/) — index performance
- [Using GPT-4 for Exercise Prescription - PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10955739/) — LLM exercise recommendation accuracy
- [LLM Accuracy in Sports Nutrition - PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12165421/) — nutrition estimation variance

### Secondary (MEDIUM confidence)
- [Building Hybrid Search for RAG with RRF - DEV Community](https://dev.to/lpossamai/building-hybrid-search-for-rag-combining-pgvector-and-full-text-search-with-reciprocal-rank-fusion-6nk) — 62%→84% precision improvement
- [Telegram Mini Apps React Template](https://github.com/Telegram-Mini-Apps/reactjs-template) — React 18 + Vite 5.x confirmed; React 19 unverified
- [n8n Telegram Single Webhook Constraint](https://community.n8n.io/t/2-active-telegram-workflows/79256) — confirmed limitation
- [Building Bod.Coach: LLM Lessons Learned The Hard Way](https://dev.to/justinschroeder/building-bodcoach-llm-lessons-learned-the-hard-way-59kf) — AI fitness coach post-mortem
- [Supabase Edge Function Wall Clock Limit Discussion](https://github.com/orgs/supabase/discussions/36497) — user-reported 200s streaming cutoff
- [RAG in n8n with Supabase](https://michalpele.medium.com/the-missing-manual-rag-in-n8n-with-supabase-b827a0e7f1b1) — n8n + pgvector patterns

### Tertiary (LOW confidence / needs validation)
- WebSearch — Supabase Pro pricing $25/mo, Cloudflare Pages vs Vercel cost comparison — verify pricing before commitment
- OpenRouter per-key credit limit configuration — verify against current dashboard UI during Phase 3 implementation

---
*Research completed: 2026-03-20*
*Ready for roadmap: yes*
