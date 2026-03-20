# Feature Research

**Domain:** AI Fitness Coaching (Telegram Bot + Mini App + Web App)
**Researched:** 2026-03-20
**Confidence:** HIGH (verified across multiple sources, corroborated with PROJECT.md requirements)

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Conversational onboarding | Users won't fill out forms; they expect to talk their way into a plan | MEDIUM | Collect goals, experience, equipment, schedule, limitations, dietary needs. Under 90 seconds to first value moment |
| Personalized workout program generation | The entire premise of an AI coach; static plans are a 2015 feature | HIGH | Must use LLM (not template logic) — users immediately recognize generic output |
| Set/rep/weight logging during workout | Table stakes for any workout tracker since 2018 | LOW | Must be frictionless — 3 taps max per set |
| RPE/effort feedback per set | Expected by intermediate+ lifters; drives adaptation | LOW | RPE 1-10 scale; optional but absence signals unsophisticated product |
| Exercise video demos and form cues | Users won't attempt exercises they don't know; safety concern | MEDIUM | Need video or animation + written cues; 2,500-exercise database already exists |
| Progressive overload / auto-progression | Static programs plateau — users expect adaptation from an "AI" coach | MEDIUM | Based on RPE + performance trend; weekly or per-session |
| Macro/calorie tracking (nutrition) | Any fitness app without nutrition tracking is half a product | HIGH | Natural language input is now expected baseline (not manual lookup) |
| Daily nutrition summary vs targets | Users must see current-day progress to make decisions about next meal | LOW | Macro rings/bars — protein/carbs/fat/calories vs targets |
| Weight and body measurement tracking | Core progress signal; every fitness app has this | LOW | Weight trend matters more than single readings — trend line is key |
| Progress charts and trend analysis | Without visual feedback, progress feels invisible — leading cause of churn | MEDIUM | Weekly/monthly overlays, PRs highlighted |
| Scheduled reminders | Behavior change requires prompts; users expect nudges | LOW | Workout time, nutrition logging reminder, weekly check-in |
| Workout history and personal records | Users need to reference past sessions; PRs are motivational anchors | LOW | Log of all sessions + per-exercise PR display |
| Rest timer between sets | Expected during workout; manual timing kills flow | LOW | Configurable default, tap to start/stop |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required, but valued.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Weekly AI-powered check-ins with program adjustment | Most apps auto-adjust volume/weight mechanically; contextual reasoning (life stress, schedule changes, deload signals) is rare | HIGH | n8n async workflow; uses HARD/MEDIUM model tier; analyzes RPE trend + adherence + feedback |
| RAG over exercise + training science knowledge base | Answers "why" questions with grounded science — not hallucinated platitudes | HIGH | pgvector hybrid search (semantic + full-text) over 2,500 exercise DB + curated knowledge base |
| Three-tier AI model routing for cost control | Most apps use one LLM tier blowing up costs; intelligent routing keeps it under $2/user/month | HIGH | OpenRouter; HARD for program gen, MEDIUM for coaching, EASY for intent, TRIVIAL for math |
| Telegram-native delivery (no app download) | Zero-friction entry point — 1B+ Telegram users, no install barrier | MEDIUM | Telegram initData auth, bot + Mini App combo |
| Natural language meal logging via USDA FoodData Central | NLP logging with verified nutritional data (not user-entered garbage) | HIGH | USDA API free tier; fallback to GPT extraction for unrecognized foods |
| AI recipe generation + recipe-as-meal logging | Bridges the gap between "I cooked something" and accurate macro logging | HIGH | Generate recipe from ingredients, auto-calculate macros, log entire meal in one step |
| Deload detection and scheduling | Auto-detecting accumulated fatigue from RPE/volume data and recommending deload weeks is rare; most apps ignore recovery | MEDIUM | n8n scheduled analysis; based on RPE trend slope over rolling 3-week window |
| Science-based training methodology (Schoenfeld/Helms/Nuckols) | Most AI coaches are vibes-based; grounding in evidence-based programming is a credibility differentiator | HIGH | Embedded in system prompts + RAG knowledge base; cited in coaching responses |
| Strength benchmarks and milestone tracking | "You deadlifted 2x bodyweight" moments drive emotional engagement | LOW | Configurable standards (Wilks, simple bodyweight ratios); auto-detected PRs |
| Household meal coordination mode | Meal planning for couples/households is completely absent from most nutrition apps | MEDIUM | Shared meal logging, aggregate shopping context |
| Session photo + annotation timeline | Visual body composition change over months is more motivating than weight alone | MEDIUM | Supabase Storage + standardized photo dates + side-by-side view |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Video form analysis via camera | "AI should watch me lift and correct form" | Requires computer vision layer (MediaPipe/ARKit) + separate ML model; wrong-side complexity for backend-first product; adds latency and compute cost; accuracy is still poor for complex lifts | Curated form cue library per exercise + RPE as proxy for effort management |
| Wearable/fitness tracker sync (Apple Health, Garmin, WHOOP) | Users want HRV, sleep, and recovery data feeding their plan | API dependency hell; each platform has different OAuth, webhook, and permission models; data normalization is a project on its own; blocks MVP | Design data model to accept external signals; build integrations in v2 after core is validated |
| Social features (leaderboards, sharing, community) | Social accountability drives retention in general fitness apps | Shifts product focus from personal coaching to social platform; moderation burden; GDPR complications; dilutes core value proposition | Weekly check-in includes encouragement from AI coach as social substitute |
| Native iOS/Android apps | Users prefer native UX | PWA via Telegram Mini App covers 95% of mobile UX needs without App Store approval pipeline; native adds 3-6 months to timeline | PWA with Telegram Mini App; revisit native only after product-market fit |
| Real-time everything via WebSockets | Appealing for live workout feel | Most workout events (set logged, timer ticked) don't need server round-trips; WebSocket infrastructure adds operational complexity; Supabase Realtime can be bolt-on later | Optimistic UI updates client-side; Supabase Realtime subscriptions only where genuinely needed (e.g., coach message delivery) |
| Full meal planning with shopping lists auto-generation | Meal prep feature users always request | Enormous scope: recipe scaling, store inventory, dietary variety over weeks; produces a second product inside the first | AI recipe generation + nutrition targets; let user drive meal selection with macro guardrails |
| Payment processing and subscriptions | Monetization path | Unnecessary complexity for personal-use-first product; PCI compliance, Stripe integration, subscription lifecycle management add 2-3 weeks | Out of scope; personal use; revisit if multi-tenant SaaS pivot happens |
| Gamification (badges, XP, streaks with hard resets) | Engagement mechanics; users expect them | Streaks with punishing resets cause guilt and churn; badge systems become stale quickly; adds UI/UX complexity without improving coaching quality | "Accomplishments" based on PRs and consistency milestones without hard reset punishment; "Welcome back" messaging on return |

---

## Feature Dependencies

```
[User Profile + Onboarding]
    └──required by──> [Workout Program Generation]
                          └──required by──> [Workout Session Logging]
                                                └──required by──> [Auto-Progression Logic]
                                                └──required by──> [Weekly AI Check-in]
                                                └──required by──> [Progress Charts]

[Exercise Database + RAG]
    └──required by──> [Workout Program Generation]
    └──required by──> [Exercise Demos + Form Cues]
    └──required by──> [AI Coaching Responses]

[USDA FoodData Central API]
    └──required by──> [Natural Language Meal Logging]
                          └──required by──> [Daily Nutrition Summary]
                                                └──required by──> [Nutrition Trend Charts]

[Weight/Measurement Tracking]
    └──enhances──> [Weekly AI Check-in]

[RPE Logging]
    └──required by──> [Auto-Progression Logic]
    └──required by──> [Deload Detection]
    └──enhances──> [Weekly AI Check-in]

[Recipe System]
    └──requires──> [Natural Language Meal Logging] (uses same macro pipeline)
    └──enhances──> [Daily Nutrition Summary]

[Three-tier AI Model Routing]
    └──required by──> [All AI Features] (cost constraint: <$2/user/month)

[Telegram Auth (initData)]
    └──required by──> [Telegram Mini App]
    └──conflicts with──> [Supabase Auth] (handled via account linking layer)

[Supabase Auth]
    └──required by──> [Web App]
    └──linked to──> [Telegram Auth] via account linking

[n8n Async Workflows]
    └──required by──> [Weekly AI Check-in]
    └──required by──> [Scheduled Reminders]
    └──required by──> [Deload Detection]
    └──enhances──> [Nutrition Summary Push]

[pgvector + Embeddings]
    └──required by──> [RAG Exercise Database]
    └──required by──> [Hybrid Semantic Search]
```

### Dependency Notes

- **Workout Program Generation requires Exercise Database + RAG:** Programs reference specific exercises by ID — without seeded exercise data the program generator produces ungrounded output
- **Auto-Progression requires RPE Logging:** Without RPE or performance data there is no signal to adapt from; mechanical weight progression (add 5 lbs/week) is table stakes only
- **Weekly AI Check-in requires Workout Session Logging:** At minimum 1-2 weeks of session data needed before meaningful check-in analysis is possible
- **Three-tier AI routing is a cross-cutting concern:** Every AI feature must route through this layer or costs blow up; cannot be bolted on after individual AI features are built separately
- **Telegram Auth conflicts with Supabase Auth:** These are different identity systems; account linking (user_telegram_accounts table) bridges them but must be designed before building either auth flow
- **n8n handles async-only:** Real-time AI responses (workout coaching mid-session) must go through Supabase Edge Functions, not n8n; n8n is for scheduled/batch workflows only

---

## MVP Definition

### Launch With (v1)

Minimum viable product — validated with Pablo (user #1).

- [ ] Conversational onboarding (9 sections) — no program generation without this context
- [ ] AI workout program generation — the core promise; everything else is scaffolding
- [ ] Exercise database (2,500 exercises with embeddings) — required for program grounding
- [ ] Workout session logging with set/rep/weight/RPE — primary daily interaction loop
- [ ] Rest timer — required for a usable in-workout experience
- [ ] Exercise demos + form cues — safety baseline; 2,500 exercises exist already
- [ ] Workout history + PR tracking — feedback loop that drives return visits
- [ ] Auto-progression from RPE signals — differentiates from static plan apps
- [ ] Natural language meal logging via USDA API — nutrition is 80% of body composition
- [ ] Daily macro summary — closes the daily nutrition feedback loop
- [ ] Weight tracking — simplest progress signal; required for weekly check-in
- [ ] Scheduled reminders (workout + nutrition) — behavior change requires prompts
- [ ] Telegram bot + Mini App core shell — the delivery mechanism

### Add After Validation (v1.x)

Features to add once core loop is working and generating real data.

- [ ] Weekly AI check-in with program adjustment — requires 2+ weeks of logged data to be meaningful; build after base data exists
- [ ] Progress charts and trend analysis — requires 2-4 weeks of data before charts are informative
- [ ] Body measurements tracking — additive to weight; low complexity, defer until core is stable
- [ ] Progress photos — storage and comparison UI; defer until progress tracking is validated
- [ ] RAG training science knowledge base — exercise DB covers workout Q&A; deeper science docs enhance but don't block v1
- [ ] Recipe system — meaningful after nutrition logging proves sticky; adds complexity to meal pipeline
- [ ] Deload detection — requires 3+ weeks of RPE data; add when check-in system is live

### Future Consideration (v2+)

Features to defer until product-market fit is established.

- [ ] Standalone Next.js web app — Telegram Mini App proves concept first; web app adds richer UX for desktop users
- [ ] Household meal coordination — validated use case for Pablo's household; build after individual nutrition flow is solid
- [ ] Strength benchmarks (Wilks/bodyweight ratios) — motivational polish; defer until core tracking has adoption
- [ ] PWA offline support — complexity vs. benefit; Telegram Mini App is always online
- [ ] Wearable integration — defined as out of scope in PROJECT.md; revisit post-v1

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Conversational onboarding | HIGH | MEDIUM | P1 |
| AI workout program generation | HIGH | HIGH | P1 |
| Exercise database + RAG | HIGH | MEDIUM | P1 |
| Workout session logging (sets/reps/RPE) | HIGH | LOW | P1 |
| Exercise demos + form cues | HIGH | LOW | P1 |
| Natural language meal logging | HIGH | HIGH | P1 |
| Daily macro summary | HIGH | LOW | P1 |
| Weight tracking | MEDIUM | LOW | P1 |
| Scheduled reminders | MEDIUM | LOW | P1 |
| Auto-progression logic | HIGH | MEDIUM | P1 |
| Three-tier AI model routing | HIGH | MEDIUM | P1 (cross-cutting) |
| Weekly AI check-in + program adjustment | HIGH | HIGH | P2 |
| Progress charts and trend analysis | MEDIUM | MEDIUM | P2 |
| Body measurements tracking | MEDIUM | LOW | P2 |
| Progress photos | MEDIUM | MEDIUM | P2 |
| RAG training science knowledge base | MEDIUM | HIGH | P2 |
| Recipe system | MEDIUM | HIGH | P2 |
| Deload detection | HIGH | MEDIUM | P2 |
| Standalone Next.js web app | MEDIUM | HIGH | P3 |
| Household meal coordination | MEDIUM | MEDIUM | P3 |
| Strength benchmarks | LOW | LOW | P3 |
| Wearable integration | MEDIUM | HIGH | P3 (out of scope v1) |

**Priority key:**
- P1: Must have for launch
- P2: Should have, add when possible
- P3: Nice to have, future consideration

---

## Competitor Feature Analysis

| Feature | Fitbod | Hevy + Trainer | Freeletics | Our Approach |
|---------|--------|----------------|------------|--------------|
| Workout program gen | ML-based auto-generation | AI routine builder | AI-generated training plans | LLM with science-based methodology (Schoenfeld/Helms/Nuckols) + RAG |
| RPE tracking | No | Yes (RPE per set) | Subjective feedback | Yes — per set, feeds auto-progression |
| Nutrition tracking | No (workout-only) | No | No | Yes — NLP logging via USDA API |
| Weekly check-ins | No — auto-adjusts without explanation | No — mechanical progression | Weekly AI review | Yes — LLM explains reasoning, not just adjusts |
| Exercise database | Yes (~1,000) | Community-driven | ~900 exercises | 2,500 exercises with embeddings |
| RAG / knowledge base | No | No | No | Yes — pgvector hybrid search |
| Delivery channel | Native iOS/Android | Native iOS/Android | Native iOS/Android | Telegram Mini App (zero install) + Web App |
| AI coaching conversation | Basic Q&A | No | No | Full conversational LLM with context |
| Cost per user | $12.99/mo | Free + $9.99/mo Trainer | $12.99/mo | Personal use; AI cost target $1-2/month |
| Deload detection | No | No | No | Yes — RPE trend analysis via n8n |

---

## Sources

- [AI in Fitness Apps: 7 Features That Keep Users Hooked](https://www.vtnetzwelt.com/mobile-app-development/why-your-fitness-app-needs-these-10-ai-features-to-scale-in-2026/)
- [Best AI Fitness Apps 2026 — Fitbod Guide](https://fitbod.me/blog/best-ai-fitness-apps-2026-the-complete-guide-to-ai-powered-muscle-building-apps/)
- [Best AI Personal Trainer Apps 2026 — Forge](https://forgetrainer.ai/blog/best-ai-personal-trainer-apps-2026)
- [App Onboarding Best Practices to Skyrocket Retention 2026](https://semnexus.com/the-top-5-app-onboarding-best-practices-to-skyrocket-retention-in-2026/)
- [Fitness App Retention Metrics — Orangesoft](https://orangesoft.co/blog/strategies-to-increase-fitness-app-engagement-and-retention)
- [13 Best Workout Tracking Apps 2025 — Setgraph](https://setgraph.app/ai-blog/app-for-tracking-workouts-best-choices-2025)
- [Health-Focused Telegram Mini Apps: A Growing Trend](https://monetag.com/blog/fitness-telegram-mini-apps/)
- [Fitness App Development Challenges — DECODE](https://decode.agency/article/fitness-app-development-challenges/)
- [Top Nutrition Tracking Apps 2026 — Fitia](https://fitia.app/learn/article/top-12-nutrition-tracking-apps-2026/)
- [AI in Fitness Industry 2026 — Orangesoft](https://orangesoft.co/blog/ai-in-fitness-industry)
- [How to Take Progress Photos — Hevy App](https://www.hevyapp.com/features/progress-photos/)
- [Fitness App UX/UI Best Practices 2025 — Dataconomy](https://dataconomy.com/2025/11/11/best-ux-ui-practices-for-fitness-apps-retaining-and-re-engaging-users/)

---

*Feature research for: AI Fitness Coaching (Telegram Bot + Mini App + Web App)*
*Researched: 2026-03-20*
