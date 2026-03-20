# Pitfalls Research

**Domain:** AI Fitness Coaching System (Telegram Mini App + n8n + Supabase + OpenRouter)
**Researched:** 2026-03-20
**Confidence:** HIGH (most pitfalls verified against official docs and post-mortems)

---

## Critical Pitfalls

### Pitfall 1: LLM Generates Exercise IDs That Don't Exist in the Database

**What goes wrong:**
The flagship model generates a workout program with exercise references (names, IDs, or slugs) that do not match actual rows in the 2,500+ exercise database. Users receive programs with broken links, missing demos, or silently substituted exercises. The program looks valid but contains phantom exercises.

**Why it happens:**
LLMs are trained on general fitness content and will confidently produce plausible exercise names that are slight variations of real ones ("Incline Dumbbell Press" vs "Incline DB Chest Press"). Without grounding, the model fabricates IDs or names from its training data rather than from the actual exercise table.

**How to avoid:**
- Never ask the LLM to produce exercise IDs directly. Instead, use a two-step approach: (1) LLM generates exercise intent ("compound push, horizontal, dumbbell"), (2) RAG lookup resolves intent to verified exercise IDs from the database.
- After program generation, run a database JOIN validation pass on all exercise references before saving the program. Reject or flag any exercise_id that does not resolve.
- Include a sample of real exercise names/IDs from the database in the system prompt context window during generation (few-shot grounding).
- Use structured output (JSON schema) with `exercise_id` typed as a foreign key, and validate against the DB before committing.

**Warning signs:**
- "Exercise not found" errors in the workout UI.
- Programs generate successfully but workout sessions fail to load exercise demos.
- AI-generated program references exercises by slightly different names each time.
- Unit tests for program generation pass but manual spot-checks fail on exercise resolution.

**Phase to address:** Program generation phase (AI workout builder). Must be addressed before any user-facing program generation is enabled.

---

### Pitfall 2: Training Volume Outside Safe MEV-MRV Bounds Without Guardrails

**What goes wrong:**
The AI generates programs with training volume (sets per muscle group per week) that is either dangerously low (below MEV, no adaptation) or dangerously high (above MRV, overtraining/injury risk), or inappropriate for the user's stated experience level. A beginner gets an advanced powerlifter's volume; an intermediate gets beginner volume. Auto-progression compounds this — the system can ratchet volume upward without a ceiling check.

**Why it happens:**
LLMs understand training science concepts but do not apply mathematical constraints reliably. Without explicit volume range tables injected into context, the model interpolates from training data and produces plausible-sounding but out-of-range numbers. Auto-progression logic that lacks hard caps will drift to unsafe values over weeks.

**How to avoid:**
- Encode MEV/MRV/MAV ranges per muscle group per experience level as a constants table in the database or system prompt. Always inject the relevant row for the user's profile into generation context.
- Post-generation: run a programmatic validator that checks all muscle group weekly set counts against the bounds table. Reject programs that exceed limits; retry generation with explicit constraint in the prompt.
- Auto-progression must include hard cap enforcement at the application layer (not prompt layer). Store current volume per muscle per user; block progression calls that would exceed MRV.
- Implement a deload trigger: when total weekly volume exceeds 80% of MRV for 3 consecutive weeks, flag for deload. This is non-negotiable for safety.

**Warning signs:**
- Programs with more than 25 sets per muscle group per week for any experience level.
- Beginners (< 6 months) receiving more than 4 exercises per session or 3+ sets of isolation work.
- Weekly check-in shows volume trending upward with no deload flags triggered.
- User reports joint pain or excessive fatigue in early weeks.

**Phase to address:** Program generation phase. Volume constraint logic must be a hard requirement, not a nice-to-have.

---

### Pitfall 3: Supabase service_role Key Leaking to Client

**What goes wrong:**
The service_role key gets exposed in the client bundle — in a Next.js NEXT_PUBLIC_ env var, in a Vite VITE_ env var, or shipped in Telegram Mini App JavaScript bundles. This bypasses all RLS policies and gives every user (and any attacker) full read/write/delete access to the entire database.

**Why it happens:**
Developers conflate server-side and client-side Supabase client initialization. In Next.js, it is easy to accidentally initialize a Supabase admin client in a file that gets bundled for the client. In Vite/React (the Mini App), any env variable not explicitly excluded ends up in the bundle.

**How to avoid:**
- Never use `NEXT_PUBLIC_` or `VITE_` prefix for the service_role key. Period.
- The service_role client must only be instantiated inside: Supabase Edge Functions, Next.js API routes (server-only), or n8n workflow HTTP nodes.
- Establish a two-client pattern from day one: `supabasePublic` (anon key, for client-side) and `supabaseAdmin` (service_role, for server-side only). Keep them in separate files with explicit import boundaries.
- Add a CI check that scans bundle output for the service_role key string.
- In the Mini App (Vite), validate at build time that no env var containing `service_role` is present in the output.

**Warning signs:**
- Service_role key appears in browser network tab response headers or JS bundle source map.
- Supabase dashboard shows API calls from browser user-agents with service_role authentication.
- Any file in `/src` or `/app` that is not under `/api/` imports from a Supabase admin client module.

**Phase to address:** Foundation/auth phase. Zero tolerance — must be enforced from project initialization.

---

### Pitfall 4: RLS Policies That Silently Return Empty Instead of Erroring

**What goes wrong:**
RLS is enabled on tables but policies are missing or misconfigured. Queries return empty results with no error. The application appears to work (no exceptions thrown), but users see no data, no workouts, no nutrition logs. This is particularly dangerous during development — the app looks "broken" but the cause is invisible.

**Why it happens:**
PostgreSQL RLS with no matching policy denies access silently. Developers test in the Supabase SQL Editor (which bypasses RLS as postgres superuser) and see data, then deploy to the client SDK and see nothing. The gap between Editor testing and SDK testing catches many teams off guard.

**How to avoid:**
- Always test RLS policies using the Supabase "Test policies" feature or by impersonating user JWTs in the SQL Editor — never trust SQL Editor results as proof of RLS correctness.
- Write an automated RLS test suite that creates test users, inserts rows, and verifies visibility using the anon/authenticated role. Run as part of CI.
- Enable `statement_timeout` and use `EXPLAIN` to verify policy expressions hit indexes.
- For every new table: create RLS policy immediately, not as a follow-up task.
- Add a startup health check that queries each major table with a test user JWT and verifies expected row counts.

**Warning signs:**
- Query returns 0 rows but you know data exists in the database.
- No error thrown, just empty array/null response.
- Feature works when tested from Supabase Dashboard but fails in the app.
- `auth.uid()` is not used in policy expressions for user-owned tables.

**Phase to address:** Foundation/auth phase. RLS policies should be written alongside schema migration, not after.

---

### Pitfall 5: Telegram initData Not Validated Server-Side (Auth Bypass)

**What goes wrong:**
The bot or Mini App backend trusts `initData` from the Telegram client without verifying the HMAC-SHA256 signature server-side. Attackers can forge `initData` to impersonate any user, gaining access to their workouts, nutrition logs, and health data.

**Why it happens:**
The initData validation is non-obvious — it requires HMAC with a derived key (`WebAppData` + bot token), alphabetical sorting of parameters, and timestamp freshness checks. Many developers implement only partial validation or skip it entirely during prototyping and never harden it before launch.

**How to avoid:**
- Implement full server-side initData validation from the first Mini App endpoint. Use a well-tested library (e.g., `@grammyjs/validator` or equivalent) rather than rolling custom HMAC logic.
- Validate three things: HMAC signature correctness, timestamp freshness (reject if older than 1 hour), and that the `user.id` in initData matches the database user record.
- Never trust `user.id` from the client payload alone — always derive it from the server-validated initData.
- Generate a short-lived Supabase JWT from validated initData via an Edge Function, so subsequent requests use Supabase Auth rather than raw initData.

**Warning signs:**
- Backend endpoint accepts any `user_id` parameter without cross-referencing the initData signature.
- initData validation is only performed in the frontend JavaScript (client-side validation is meaningless).
- HMAC validation is done but timestamp expiry is not checked (allows replay attacks).
- The bot token is hardcoded in frontend code anywhere.

**Phase to address:** Auth/Telegram integration phase. Must be complete before any user data is stored.

---

### Pitfall 6: Supabase Edge Function Cold Starts Breaking Streaming Chat

**What goes wrong:**
The first AI chat request after a period of inactivity hits a cold Edge Function and the user experiences 400–600ms+ of pre-response latency before the stream begins. For a conversational AI coach, this feels broken. Worse, streaming responses from LLMs via OpenRouter can hit the 200-second wall-clock limit, cutting off long program generation responses mid-stream.

**Why it happens:**
Edge Functions are ephemeral — they spin down after periods of inactivity. The documented cold start median is 400ms but user-reported real-world latency is higher. The 200-second wall-clock limit for streaming (documented as 400s but reported as 200s in practice) is a hard constraint that interacts poorly with large program generation requests.

**How to avoid:**
- Separate streaming chat (real-time conversational, Edge Functions) from heavy async operations (program generation, weekly check-ins, n8n). Never attempt to stream a 3,000-token program generation through a single Edge Function call.
- Implement a keep-alive ping: a lightweight cron (n8n or Supabase scheduled function) that hits the Edge Function every 5 minutes during active hours to keep it warm.
- For program generation: use the async pattern — Edge Function queues the job to n8n, returns a job ID immediately, n8n executes the heavy generation, client polls or receives a Telegram notification when complete.
- Set explicit streaming timeouts in the client: if the first chunk is not received within 3 seconds, show a retry prompt rather than an infinite spinner.
- Cap token generation for streaming responses: coach messages should target under 500 tokens; program generation should never stream inline.

**Warning signs:**
- First chat message takes 3–5+ seconds but subsequent messages are fast.
- Program generation occasionally silently fails with no error (wall-clock limit hit).
- Edge Function logs show execution times approaching 200 seconds.
- Users report "spinning" with no response during program generation.

**Phase to address:** Chat/AI integration phase. Streaming architecture must be designed before implementation begins.

---

### Pitfall 7: Three-Tier AI Routing Misclassification Causing Cost Blowout

**What goes wrong:**
The intent classifier (EASY/Trivial tier) misroutes requests to the HARD or MEDIUM tier. A simple "how many calories should I eat?" question triggers a flagship model call instead of a fast/cheap model. At $0.015/1K tokens for flagship vs $0.0003 for cheap models, misrouting 20% of requests destroys the $2/user/month budget constraint.

**Why it happens:**
Intent classification is imprecise at the boundary between tiers. Ambiguous requests ("give me a workout") could be tier 2 (coaching suggestion) or tier 1 (new program generation). Without explicit classification logging and budget tracking, cost overruns are invisible until an OpenRouter bill arrives.

**How to avoid:**
- Log every routing decision: store `{user_id, request_hash, classified_tier, model_used, input_tokens, output_tokens, cost_usd}` for every AI call.
- Implement per-user daily cost accumulator in the database. When a user's daily AI spend exceeds a threshold (e.g., $0.10), automatically downgrade subsequent requests one tier.
- Build a circuit breaker: if hourly AI spend across all users exceeds a budget cap (e.g., $5/hour), halt HARD-tier requests and queue them, or switch all routing to MEDIUM tier.
- Set OpenRouter per-key credit limits as a hard ceiling so a bug cannot exceed the monthly budget.
- Review classification accuracy weekly during early operation — compare sampled requests against the intended tier.

**Warning signs:**
- OpenRouter dashboard shows HARD-tier model usage (Opus/GPT-4) accounting for more than 15% of total calls.
- A single user's daily cost exceeds $0.20.
- Monthly AI spend growing faster than user count.
- Classification logs show coaching questions routed as program generation.

**Phase to address:** AI routing phase. Cost logging must be implemented before public access.

---

### Pitfall 8: Natural Language Meal Logging Hallucinating Macros

**What goes wrong:**
The LLM estimates macros for loosely described meals ("I had some chicken and rice") without grounding against the USDA FoodData Central API. Research shows LLMs systematically underestimate large portions and have high variance in macronutrient estimation. Users tracking calories for fitness goals receive inaccurate data, undermining the entire nutrition feature.

**Why it happens:**
General-purpose LLMs have nutrition knowledge from training data, but that knowledge is inconsistent, biased toward common foods, and lacks precision for portion sizes. Without RAG against a validated nutrition database, the model interpolates from training data rather than looking up actual values.

**How to avoid:**
- Always resolve food items against USDA FoodData Central before presenting macros to the user. The NLP pass (LLM) should extract food name, estimated quantity, and unit — then the app looks up actual nutritional data from the API.
- Implement a confidence signal: when the LLM cannot confidently extract a specific food item, ask the user a clarifying question ("Was that a 4oz chicken breast or closer to 8oz?") rather than guessing.
- Cache USDA lookups locally to handle the 1,000 req/hour rate limit and improve response speed.
- For multi-ingredient meals, decompose into components and look up each separately. Do not ask the LLM to sum macros — do the math programmatically after retrieving verified per-ingredient data.
- Show users the resolved food items and quantities before logging, so they can correct misidentifications.

**Warning signs:**
- Macro values for common foods differ by more than 20% from USDA data.
- Users report logged macros not matching their actual intake.
- LLM returns macro numbers without showing which database items were matched.
- Calorie estimates for the same meal description vary significantly between logging sessions.

**Phase to address:** Nutrition logging phase. USDA grounding is not optional — it is the core accuracy mechanism.

---

### Pitfall 9: n8n Workflow Failure Silently Drops Critical Onboarding or Program Generation Jobs

**What goes wrong:**
An n8n workflow that handles onboarding or program generation fails (webhook timeout, database connection error, OpenRouter rate limit) and the failure is silent. The user receives no response, no Telegram message, and no retry. The workflow fails without triggering a notification. From the user's perspective, the app is broken.

**Why it happens:**
n8n workflows fail silently by default — no error trigger node, no retry logic, no dead-letter handling. HTTP nodes fail on network blips. AI generation nodes time out when upstream APIs are slow. Without explicit error handling on every node that calls an external service, failures disappear into n8n execution logs that nobody monitors.

**How to avoid:**
- Add an "Error Trigger" workflow that catches all execution failures and sends a Telegram notification to the admin (Pablo) with the workflow name, user ID, and error message.
- Configure retry with exponential backoff on every OpenRouter and USDA API HTTP node (3 retries, 1s/2s/5s delays).
- For onboarding and program generation: implement idempotency. Store a `job_status` field in the database (`queued`, `processing`, `complete`, `failed`). If the job is in `queued` state for more than 10 minutes, a scheduled check workflow retries it.
- Never rely on n8n's default execution timeout for AI calls — set explicit timeouts on each HTTP node and handle the timeout case explicitly.
- Test failure scenarios explicitly: simulate OpenRouter returning 429, simulate database unavailability, verify the error path sends the right notification.

**Warning signs:**
- Onboarding completion rate is below 90% but error logs are empty.
- Users report "I completed onboarding but never got my program."
- n8n execution history shows failed executions but no alert was triggered.
- The Error Trigger workflow has zero executions (means it was never set up, not that there are no errors).

**Phase to address:** Onboarding and program generation phase. Error handling infrastructure must be built before these workflows go live.

---

### Pitfall 10: pgvector HNSW Index Not Created Before Seeding 2,500 Exercises

**What goes wrong:**
The exercise database is seeded with 2,500+ rows and their embeddings. The HNSW index is never created (or is created after seeding). Similarity searches during RAG fall back to sequential scan, taking 650ms+ per query instead of ~1.5ms. Every exercise lookup during workout generation and exercise browsing is slow.

**Why it happens:**
The pgvector HNSW index must be created after data is loaded (unlike IVFFlat which requires training data up front, HNSW can be created on an empty table but is typically created post-seed). Developers often create the schema, seed data, and forget the index creation step. Supabase's query planner will silently use a sequential scan without warning.

**How to avoid:**
- Include HNSW index creation as the final step of the seeding migration, not as an optional post-processing step.
- Use `CREATE INDEX CONCURRENTLY` to avoid table locks during the initial seeding.
- Verify index usage after seeding: run `EXPLAIN ANALYZE` on a sample similarity query and confirm the index is being used, not a seq scan.
- Set appropriate HNSW parameters for 1536-dimension embeddings: `m=16, ef_construction=64` as starting point, tune based on recall benchmarks.
- Add a startup health check that confirms the index exists before the app goes live.

**Warning signs:**
- Exercise search takes 500ms+ in development with a populated database.
- `EXPLAIN ANALYZE` output shows "Seq Scan" instead of "Index Scan" for similarity queries.
- Supabase "slow query" logs repeatedly flag the exercise search function.
- The seeding migration completes but no index creation log entry appears.

**Phase to address:** Data seeding phase. Create index immediately after seeding — do not defer.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Skip exercise ID validation in program gen | Faster initial implementation | Broken workout sessions, phantom exercises | Never — causes user-facing failures |
| Hard-code tier routing rules in code instead of DB config | Simpler initial setup | Cannot tune routing without redeployment | Only in very early prototyping |
| Use USDA API directly per-request without caching | Simpler code | Hit 1,000 req/hour rate limit under normal use | Never — always cache |
| Use SQL Editor to verify RLS instead of SDK | Faster testing | False confidence — SQL Editor bypasses RLS | Never for RLS verification |
| Single Supabase client (service_role) for all operations | Simpler client setup | Service_role exposed risk, RLS bypassed | Never |
| Generate macros via LLM without USDA lookup | Faster meal logging UX | Inaccurate nutrition data, broken trust | Never for production logging |
| Skip n8n error trigger nodes during initial build | Faster workflow building | Silent failures on critical user flows | Only in isolated test workflows |
| Inline program generation in Edge Function | Simpler architecture | Wall-clock timeout kills long generations | Never for full program generation |
| Store embeddings without HNSW index | Faster initial seeding | 650ms+ per RAG query, unusable at scale | Only if dataset < 100 rows |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Telegram initData | Validate only in frontend JS | Always validate HMAC server-side in Edge Function; generate Supabase JWT from there |
| OpenRouter streaming | Stream entire program gen response | Cap streaming to coach messages; async-queue program generation via n8n |
| USDA FoodData Central | Call per meal log request | Cache lookups in Supabase `food_items` table; only call API on cache miss |
| pgvector hybrid search | Use vector-only search | Combine with full-text (tsvector) using RRF fusion — pure vector misses exact exercise name matches |
| Supabase RLS | Test from SQL Editor | Test from SDK with impersonated JWT; use `SET LOCAL ROLE authenticated` in SQL with JWT |
| n8n + Supabase | Use service_role in n8n HTTP nodes | Yes — n8n is server-side; but scope tightly and rotate key periodically |
| OpenRouter cost tracking | Rely on dashboard monitoring alone | Store cost per call in Supabase; implement per-user circuit breakers in application layer |
| Telegram Mini App session | Assume session is persistent | Design for session interruption; save all progress state to DB immediately on each step |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| pgvector seq scan (no HNSW index) | Exercise search 500ms+ | Create HNSW index after seeding; verify with EXPLAIN ANALYZE | Immediately with 2,500+ rows |
| Edge Function cold starts on first chat | 400–600ms delay on session open | Keep-alive ping every 5 minutes during active hours | Every idle period > 5 minutes |
| USDA API rate limit (1,000 req/hour/IP) | 403 errors during busy meal logging | Cache all food lookups in `food_items` table; expire cache after 30 days | ~16 uncached meal logs per minute |
| Per-request embedding generation | 200–300ms added to every exercise search | Pre-generate embeddings during seeding; store in DB | Immediately on any live search |
| RLS policy without column index | Queries slow as user data grows | Index all `user_id` and `profile_id` columns referenced in policies | 10K+ rows per user |
| Unindexed workout_logs queries | Progress chart loads slowly | Composite index on (user_id, logged_at DESC) for time-series queries | ~1,000+ log entries per user |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| service_role key in NEXT_PUBLIC_ or VITE_ env var | Full database bypass — all RLS ineffective | Never prefix service_role key with public env prefixes; CI bundle scan |
| initData not validated server-side | Any user can impersonate any other user | Server-side HMAC-SHA256 validation on every Mini App API call |
| JWT user_metadata used in RLS policies | Authenticated users can modify their own metadata to bypass policies | Use `auth.uid()` only, or app_metadata (not modifiable by users) |
| Bot token in Mini App frontend bundle | Attacker can impersonate the bot, generate valid initData | Bot token only in server-side environment; never in Vite/React code |
| Views created without explicit security definer | Multi-tenant data leaks through views that bypass RLS | Always add `WITH CHECK OPTION` and test view access with non-owner JWT |
| Nutrition data accepted from client without server validation | Users can log false macros, manipulate nutrition history | Always resolve macros server-side from USDA; never trust client-supplied macro numbers |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Program generation blocks the UI (synchronous) | User waits 30–60 seconds with no feedback | Queue async via n8n; send Telegram notification when program is ready |
| Meal logging requires exact food names | Friction kills habit — users stop logging | Accept natural language; use LLM to extract + USDA to resolve; show confirmation |
| Workout session loses state on Mini App close/reopen | User loses in-progress set/rep data | Persist every set logged immediately to DB; restore state on session open |
| Weekly check-in requires manual initiation | Users forget; check-in cadence breaks | n8n scheduled trigger sends Telegram message with check-in button |
| Onboarding too long (9 sections in one session) | Drop-off before first program generated | Progressive disclosure: collect minimal data for first program; enrich over time |
| No feedback when AI is processing | User thinks app is broken and taps again | Show typing indicator within 500ms; explicit progress status for longer operations |
| Macro targets feel arbitrary | User distrust if calorie goal seems wrong | Show calculation method (TDEE formula, activity multiplier used) alongside target |

---

## "Looks Done But Isn't" Checklist

- [ ] **Program Generation:** Exercise IDs verified against database — not just exercise names present in response
- [ ] **RLS Policies:** Tested from SDK with real JWT, not only from SQL Editor
- [ ] **Telegram Auth:** Server-side HMAC validation + timestamp expiry check — not just frontend initData parsing
- [ ] **n8n Workflows:** Error trigger node added and tested by intentionally failing a workflow
- [ ] **Cost Tracking:** Per-call cost logged to DB + per-user daily accumulator active — not just OpenRouter dashboard
- [ ] **USDA Caching:** Food item cache table populated and cache-miss fallback tested at rate limit boundary
- [ ] **pgvector Index:** HNSW index confirmed via EXPLAIN ANALYZE on real similarity query — not just migration ran
- [ ] **Volume Guards:** MEV/MRV validation runs as post-generation step and rejects out-of-range programs
- [ ] **Auto-Progression:** Hard MRV cap enforced at application layer, not only in prompt
- [ ] **Edge Function streaming:** Wall-clock timeout tested; long-running requests routed to async pattern
- [ ] **Service Role Key:** Bundle scan confirms key not present in Mini App or Web App JS output
- [ ] **Deload Trigger:** Weekly check-in flow detects 3-week volume ramp and flags deload — not just recommends

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Phantom exercise IDs in generated programs | HIGH | Audit all generated programs; run JOIN against exercise table; regenerate programs with broken references; add retroactive validation job |
| service_role key exposed | CRITICAL | Immediately rotate key in Supabase dashboard; audit access logs for unauthorized calls; notify affected users if data accessed |
| RLS misconfiguration causing data leak | CRITICAL | Enable RLS immediately; audit access logs; patch policies; assess scope of exposure |
| n8n workflows losing jobs silently | MEDIUM | Replay failed executions from n8n execution history; add error trigger; implement job status tracking table |
| Cost overrun from routing misclassification | MEDIUM | Set OpenRouter credit limit; analyze misrouted calls; retrain/adjust classification prompt; retroactively bill or absorb cost |
| USDA API rate limit hit during peak | LOW | Enable caching layer immediately; contact USDA for limit increase (free process); fallback to estimated values with disclaimer |
| pgvector seq scan degrading search | MEDIUM | Create HNSW index (concurrent — no downtime); monitor rebuild progress; verify with EXPLAIN ANALYZE |
| Edge Function timeout on program generation | MEDIUM | Move generation to n8n async workflow immediately; update client to poll for completion status |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Phantom exercise IDs | Program generation phase | Run exercise_id JOIN validation test on sample generated programs |
| Volume outside MEV-MRV | Program generation phase | Automated validator rejects known-bad volume profiles |
| service_role key exposure | Foundation/auth phase (Phase 1) | CI bundle scan reports zero hits for service_role key in client output |
| RLS silent empty results | Foundation/auth phase (Phase 1) | RLS test suite passes with SDK-based queries from test user JWT |
| Telegram initData bypass | Auth/Telegram phase | Security test: forge initData without valid HMAC, verify 401 returned |
| Edge Function cold start / timeout | AI chat integration phase | Load test shows cold start < 600ms; program gen uses async pattern |
| AI routing cost blowout | AI routing phase | Cost log shows HARD tier usage < 15% of total calls; circuit breaker test passes |
| Meal logging macro hallucination | Nutrition phase | Spot-check 20 meal logs against USDA ground truth; variance < 10% |
| n8n silent workflow failures | Onboarding/program gen phase | Error trigger fires alert on intentional test failure |
| pgvector no HNSW index | Data seeding phase | EXPLAIN ANALYZE confirms index scan on similarity query |

---

## Sources

- [Building Bod.Coach: LLM Lessons Learned The Hard Way](https://dev.to/justinschroeder/building-bodcoach-llm-lessons-learned-the-hard-way-59kf) — hands-on post-mortem from an AI fitness coach builder
- [Using GPT-4 for Exercise Prescription - PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10955739/) — academic evaluation of LLM exercise recommendation accuracy
- [LLM Accuracy in Sports Nutrition - PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12165421/) — sports nutrition knowledge assessment showing moderate/inconsistent accuracy
- [Supabase Edge Functions Architecture](https://supabase.com/docs/guides/functions/architecture) — cold start metrics (400ms median)
- [Supabase Edge Function Wall Clock Limit Discussion](https://github.com/orgs/supabase/discussions/36497) — user-reported 200s streaming cutoff
- [Supabase RLS Best Practices - Makerkit](https://makerkit.dev/blog/tutorials/supabase-rls-best-practices) — production RLS patterns
- [Supabase Service Role Key Security](https://supabase.com/docs/guides/troubleshooting/performing-administration-tasks-on-the-server-side-with-the-servicerole-secret-BYM4Fa) — official guidance
- [Telegram Mini App Security Risks](https://www.nadcab.com/blog/security-risks-in-telegram-mini-apps) — initData vulnerabilities
- [Telegram Mini App Development Pitfalls - DEV Community](https://dev.to/dev_family/telegram-mini-app-development-and-testing-specifics-from-initialisation-to-launch-1ofh) — WebView limitations
- [Common Telegram Mini App Challenges](https://www.findmini.app/read/common-telegram-mini-app-development-challenges-solutions/) — session state, platform differences
- [n8n Scaling and Reliability Guide](https://medium.com/@orami98/the-n8n-scaling-reliability-guide-queue-mode-topologies-error-handling-at-scale-and-production-9f33b13d2be8) — error handling patterns
- [Why n8n Workflows Fail](https://www.aifire.co/p/why-your-n8n-automation-workflow-fails-how-to-fix-it) — common failure modes
- [Hybrid Search with pgvector and RRF - DEV Community](https://dev.to/lpossamai/building-hybrid-search-for-rag-combining-pgvector-and-full-text-search-with-reciprocal-rank-fusion-6nk) — hybrid search improves retrieval from 62% to 84%
- [pgvector HNSW vs IVFFlat - AWS](https://aws.amazon.com/blogs/database/optimize-generative-ai-applications-with-pgvector-indexing-a-deep-dive-into-ivfflat-and-hnsw-techniques/) — index performance comparison
- [USDA FoodData Central API Guide](https://fdc.nal.usda.gov/api-guide/) — rate limits and data freshness
- [OpenRouter Provider Routing Docs](https://openrouter.ai/docs/guides/routing/provider-selection) — cost routing and budget controls
- [DietAI24 Nutrition Estimation Framework](https://www.nature.com/articles/s43856-025-01159-0) — RAG + USDA grounding for nutrition accuracy

---
*Pitfalls research for: AI Fitness Coaching System (FitCoach AI)*
*Researched: 2026-03-20*
