# FitCoach AI

## What This Is

An intelligent AI fitness coach and nutritionist delivered through a Telegram bot + Mini App (Phase 1) with a standalone Next.js web app added later (Phase 2). It provides personalized workout programming, real-time exercise guidance with video demos, natural language nutrition tracking with recipes, and adaptive progress analysis. Built for Pablo initially, but multi-user ready from day one.

## Core Value

Users get a personalized, science-based workout program that adapts weekly based on their logged performance, RPE feedback, and recovery signals — replacing the need for a human personal trainer.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Conversational onboarding collecting goals, experience, equipment, schedule, dietary needs, and limitations (9 sections)
- [ ] AI-generated personalized workout programs using a flagship model with exercise-level detail
- [ ] Real-time workout guidance with exercise demos, form cues, set/rep logging, and RPE tracking
- [ ] Natural language meal logging with macro calculation via USDA FoodData Central API
- [ ] Recipe system (browsing, AI generation, saving, logging as meal)
- [ ] Daily nutrition summary showing progress vs. macro targets
- [ ] Weight tracking, body measurements, strength benchmarks, and progress photos
- [ ] Progress charts and trend analysis in Mini App
- [ ] Weekly AI-powered check-ins with program adjustment recommendations
- [ ] RAG system against 2,500+ exercise database and training science knowledge base
- [ ] Telegram bot with intent classification and command routing
- [ ] Telegram Mini App (React + Vite) for rich UI: dashboard, exercise library, nutrition, progress, recipes
- [ ] Supabase backend with PostgreSQL + pgvector, RLS, Edge Functions, Auth, Storage
- [ ] Three-tier AI model routing via OpenRouter (Hard/Medium/Easy/Trivial)
- [ ] Auto-progression logic based on RPE and performance trends
- [ ] Scheduled reminders (workout, nutrition summary, weekly check-in, deload)
- [ ] Standalone Next.js web app with streaming AI chat, PWA support, and Telegram account linking

### Out of Scope

- Video form analysis — future capability, high complexity
- Wearable/fitness tracker integration — future, API dependency
- Payment processing or subscription billing — not needed for personal use
- Social features (leaderboards, sharing) — not aligned with core value
- Native mobile app — PWA covers mobile use case

## Context

- **Owner**: Pablo (user #1, building for personal use first)
- **Architecture**: Staged hybrid — Telegram Mini App first (fast to market), standalone web app second (richer UX)
- **Training methodology**: Science-based following Schoenfeld (hypertrophy), Helms (programming), Nuckols (strength)
- **Existing assets**: 2,500+ exercise database ready to seed with embeddings
- **AI strategy**: Model-agnostic via OpenRouter with three-tier routing (~$1-2/user/month AI costs). Models configurable via env variables.
- **n8n instance**: Self-hosted at https://n8n.erasmus.casa for async workflows
- **Database**: Supabase (PostgreSQL + pgvector) with comprehensive schema already designed (20+ tables, RLS policies, hybrid search functions)
- **Nutrition data**: USDA FoodData Central API (free)
- **Hosting**: Cloudflare Pages (Mini App), Vercel (Web App)
- **Household mode**: Nutrition system supports both individual and household meal coordination

## Constraints

- **Cost**: AI costs must stay under $2/user/month — drives three-tier model routing and aggressive caching
- **Tech stack**: Supabase (managed backend), OpenRouter (AI gateway), n8n (async automation), React+Vite (Mini App), Next.js 15 (Web App)
- **Auth**: Telegram initData validation for Mini App, Supabase Auth for Web App, account linking between both
- **Security**: Row Level Security on every user-data table, service role key server-side only
- **Embeddings**: OpenAI text-embedding-3-small (1536 dimensions) via OpenRouter
- **Performance**: Edge Functions for latency-sensitive AI chat/streaming, n8n for async batch workflows

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Supabase as single backend | Managed DB, auth, storage, edge functions, realtime — all in one service at $25/mo | — Pending |
| OpenRouter as AI gateway | Model-agnostic, 400+ models, pass-through pricing, automatic fallbacks, no vendor lock-in | — Pending |
| Telegram Mini App first | Zero-friction auth, 1B+ users, rich WebView features, fast to market | — Pending |
| Three-tier AI routing | Cost control: HARD for program gen, MEDIUM for coaching, EASY for classification, TRIVIAL for math | — Pending |
| Hybrid search (vector + full-text) | Exercises need both semantic search and exact name matching | — Pending |
| n8n for async, Edge Functions for real-time | Clear separation: n8n handles batch/scheduled workflows, Edge Functions handle streaming AI chat | — Pending |

---
*Last updated: 2026-03-20 after initialization*
