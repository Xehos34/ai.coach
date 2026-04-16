# Phase 6: In-Session AI Coach - Research

**Researched:** 2026-04-16
**Domain:** Streaming AI chat in Active Workout + UX redesign (set rows, rest timer, tabs)
**Confidence:** HIGH

## Summary

Phase 6 transforms the Active Workout page into a three-tab experience (Log / Timer / Coach) and redesigns the set-logging UX. The technical surface spans three layers: (1) a new `coach-chat` Supabase Edge Function that streams MEDIUM-tier OpenRouter completions via SSE, bundling current session + history + profile + KB RAG as context; (2) a React client that renders streaming text in a chat UI with quick-action chips; (3) a schema migration to add `workout_session_id` and `program_id` FK columns to `conversation_history` since the existing `session_id VARCHAR(100)` is a Telegram chat session string, not a workout session FK.

The existing codebase provides strong foundations: the `generate-program` Edge Function establishes the Deno + OpenRouter pattern, the `_shared/llm/transport.ts` defines the tier routing, `useSession.ts` already fetches the full exercise + sets graph, and the v2 theme tokens are deployed in `globals.css`. The v2 mockup (`tg-active-workout.jsx`) defines the exact UI structure for all three tabs including SetInput, RestTimer, and Coach chat components.

**Primary recommendation:** Build the `coach-chat` Edge Function first (streaming SSE with context bundle), then rebuild the ActiveWorkout page with tabs and new set-row components, wiring them together. Use `ReadableStream` + `TextEncoder` for Deno-side streaming (not Supabase Realtime channels) to keep the architecture simple and avoid an extra subscription.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Three tabs: Log / Timer / Coach. Log is default. Tab bar below header, teal bottom border on active tab.
- Single set row per set with inline inputs: # | weight (kg) | reps | check checkbox. Weight step = 2.5, reps step = 1.
- Checked state: teal checkbox, row dims opacity 0.5, line-through on exercise name. Next set indicator: left teal border.
- "+ Add set" button below each exercise's sets (dashed border).
- Auto-progression pre-fill preserved from get_recommended_weight.
- RPE optional with info icon (i). Appears AFTER checking a set. Slider or segmented control (6-10 range).
- Science-based rest timer: compound heavy 180s, compound medium 120s, isolation 75s. Classification from exercises table fields.
- Timer auto-starts after completing a set. Visual: circular countdown with color transition teal -> orange (<=30s) -> red (<=10s). Preset buttons: 1m/1.5m/2m/2.5m/3m.
- Next set preview below timer.
- Exercise history link (clock icon) on each exercise card header.
- Video handling: hide section if video_url is null or 404; lazy-load if exists.
- Coach chat UI: message bubbles (coach=left/raised, user=right/teal-muted). Streaming with typing indicator.
- Quick-action chips: "Adjust my weight", "Form check tip", "Am I recovered enough?", "Swap this exercise".
- Context bundle: current session state, last 5 completed sessions, active program summary, user profile, KB RAG top-k.
- Streaming via Supabase Edge Function. MEDIUM-tier model via OpenRouter.
- Persistence: save messages to conversation_history with session_id and program_id FKs.
- Cost control: MEDIUM tier (~$0.002/message), truncate older session summaries.

### Claude's Discretion
- Whether to use a sheet/modal for RPE or inline segment control
- Exact mapping table from exercise attributes to rest duration tiers
- Whether Coach tab shows conversation history from previous sessions or starts fresh each session
- Whether to implement SSE streaming via EventSource or fetch with ReadableStream
- Internal component file organization (one file per tab vs shared components)
- Whether exercise history is a new route or a sheet/modal on the exercise card

### Deferred Ideas (OUT OF SCOPE)
- Voice input for coach chat
- Coach proactively interrupting with advice (push notifications mid-workout)
- Video recording for form check
- Coach learning user preferences over time
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| COACH-01 | Coach chat UI with streaming responses in Coach tab | Streaming architecture (SSE from Edge Function), React streaming UI pattern, v2 mockup reference |
| COACH-02 | Context bundle sent with every coach message (session, history, program, profile, KB RAG) | Context assembly pattern, hybrid_kb_search RPC, get_dashboard_summary RPC, session query |
| COACH-03 | Quick-action chips wired to behaviors (adjust weight, form tip, swap exercise, recovery check) | Chip-to-prompt template mapping, n8n coach-swap handler integration |
| COACH-04 | Chat persistence to conversation_history with session/program FKs | Schema migration for workout_session_id UUID + program_id UUID columns |
| COACH-05 | MEDIUM-tier streaming via OpenRouter | OpenRouter stream:true SSE format, transport.ts extension for streaming |
| COACH-06 | Cost control (~$0.002/message via context truncation) | Token budget analysis, context window management strategy |
| AW-V2-01 | Set-row redesign: inline weight + reps inputs with steppers, clear checked state | v2 mockup SetInput component, existing WeightStepper/RepsStepper to adapt |
| AW-V2-02 | Science-based rest timer with exercise classification lookup | exercises table fields (category, movement_pattern, muscle_group_primary, equipment_required), lookup table design |
| AW-V2-03 | Active Workout tab toggle (Log/Timer/Coach) with persistent state | React tab state management, v2 mockup tab bar |
</phase_requirements>

## Standard Stack

### Core (already installed)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React | 18.3.1 | UI framework | Locked in Phase 3 CONTEXT [VERIFIED: package.json] |
| @tanstack/react-query | ^5.97.0 | Server state + cache | Already used for all data fetching [VERIFIED: package.json] |
| @supabase/supabase-js | ^2.103.0 | Supabase client (auth, DB, RPC) | Project standard [VERIFIED: package.json] |
| zustand | ^5.0.12 | Client state management | Already in deps, good for tab state + chat state [VERIFIED: package.json] |
| zod | ^3.24.0 | Schema validation | Already in deps [VERIFIED: package.json] |
| Tailwind CSS | ^3.4.14 | Styling | v2 theme tokens already deployed [VERIFIED: package.json] |
| lucide-react | ^1.8.0 | Icons | Already in deps, use for clock/info/send icons [VERIFIED: package.json] |

### Supporting (no new dependencies needed)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| date-fns | ^3.6.0 | Date formatting in chat timestamps | Already installed [VERIFIED: package.json] |
| class-variance-authority | ^0.7.1 | Component variants for set row states | Already installed [VERIFIED: package.json] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| fetch + ReadableStream (for SSE) | EventSource API | EventSource is simpler but doesn't support POST requests or custom headers (needed for auth Bearer token). fetch + ReadableStream is the correct choice for authenticated SSE. |
| Supabase Realtime channels | Direct SSE from Edge Function | Realtime channels add unnecessary complexity (extra subscription, channel management) when the Edge Function can stream directly via HTTP response. |
| New npm SSE library | Native fetch API | No library needed - ReadableStream + TextDecoder handles SSE parsing in <30 lines. Don't add a dependency for this. |

**Installation:**
```bash
# No new packages needed - everything is already installed
```

## Architecture Patterns

### Recommended Project Structure
```
mini-app/src/
  features/
    session/           # Existing - extend with tab state
      useSession.ts    # Existing - no changes needed
      useLogSet.ts     # Existing - modify to accept rest duration param
      useRestTimer.ts  # Existing - extend for science-based durations
      useFinishSession.ts  # Existing - no changes
      useAutoProgression.ts  # Existing - no changes
      sessionStore.ts  # Existing - extend for tab state
    coach/             # NEW
      useCoachChat.ts  # Streaming chat hook (fetch + ReadableStream)
      coachStore.ts    # Zustand store for chat messages + streaming state
      promptTemplates.ts  # Quick-action chip prompt builders
      contextBundle.ts    # Assemble context for coach-chat Edge Function
  components/
    ActiveWorkout/     # NEW directory - decompose the page
      TabBar.tsx       # Log / Timer / Coach toggle
      LogTab.tsx       # Exercise cards with new set rows
      TimerTab.tsx     # Circular rest timer with presets
      CoachTab.tsx     # Chat UI with streaming + chips
      ExerciseCardV2.tsx   # Redesigned exercise card (accordion, inline sets)
      SetInputRow.tsx      # New inline set row (# | kg | reps | check)
      RpeInput.tsx         # Post-check RPE segment control with info tooltip
      CircularTimer.tsx    # SVG circular countdown
      NextSetPreview.tsx   # Preview card below timer
      ChatBubble.tsx       # Coach/user message bubble
      QuickActionChips.tsx # Suggestion chips row
  pages/
    ActiveWorkout.tsx  # Simplified: just tab routing + header
supabase/functions/
  coach-chat/
    index.ts           # NEW Edge Function - streaming SSE
  _shared/llm/
    transport.ts       # Extend with streaming transport
    streaming.ts       # NEW - streaming-specific OpenRouter helper
```

### Pattern 1: Streaming SSE from Deno Edge Function
**What:** The `coach-chat` Edge Function receives a POST with auth + context bundle, calls OpenRouter with `stream: true`, and pipes the SSE chunks back to the client as a streaming HTTP response.
**When to use:** Every coach chat message.
**Example:**
```typescript
// Source: OpenRouter streaming docs + Deno standard patterns [VERIFIED: openrouter.ai/docs]
// supabase/functions/coach-chat/index.ts

Deno.serve(async (req: Request) => {
  // Auth + body parsing (same pattern as generate-program/index.ts)
  const { messages, context } = await req.json();
  
  // Build system prompt with context bundle
  const systemPrompt = buildSystemPrompt(context);
  
  // Call OpenRouter with stream: true
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('OPENROUTER_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash', // MEDIUM tier
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
      stream: true,
      max_tokens: 1000,
      temperature: 0.7,
    }),
  });

  // Pipe the SSE stream directly to the client
  return new Response(response.body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, content-type',
    },
  });
});
```

### Pattern 2: React Streaming Consumer with fetch + ReadableStream
**What:** The client uses `fetch()` with a `ReadableStream` reader to consume SSE chunks and update React state incrementally.
**When to use:** In the `useCoachChat` hook when sending a message.
**Example:**
```typescript
// Source: Standard Web Streams API [ASSUMED - well-known pattern]
// mini-app/src/features/coach/useCoachChat.ts

async function streamChat(
  url: string,
  body: object,
  token: string,
  onChunk: (text: string) => void,
  onDone: (fullText: string, usage?: { prompt_tokens: number; completion_tokens: number }) => void,
) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let fullText = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop()!; // keep incomplete line in buffer

    for (const line of lines) {
      if (line.startsWith('data: [DONE]')) {
        onDone(fullText);
        return;
      }
      if (line.startsWith('data: ')) {
        try {
          const json = JSON.parse(line.slice(6));
          const content = json.choices?.[0]?.delta?.content;
          if (content) {
            fullText += content;
            onChunk(fullText); // pass accumulated text for re-render
          }
          // Check for usage in final chunk
          if (json.usage) {
            // Will be available in onDone
          }
        } catch { /* ignore SSE comments or malformed chunks */ }
      }
    }
  }
  onDone(fullText);
}
```

### Pattern 3: Exercise Classification Lookup Table for Rest Timer
**What:** A static mapping from exercise attributes to rest duration tiers. Uses `exercises.category` + `exercises.movement_pattern` + `exercises.equipment_required` as inputs.
**When to use:** When auto-setting rest timer duration after a set is completed.
**Example:**
```typescript
// Source: 06-CONTEXT.md specifics section [VERIFIED: CONTEXT.md]
// Tier rules derived from exercises table fields:
//   category: 'compound' | 'isolation' | 'cardio' | 'flexibility' | 'plyometric'
//   movement_pattern: 'push' | 'pull' | 'hinge' | 'squat' | 'carry' | 'rotate' | 'gait'
//   equipment_required: TEXT[] (e.g., ['barbell'], ['dumbbell'], ['cable'])

type RestTier = 'compound_heavy' | 'compound_medium' | 'isolation';

const REST_SECONDS: Record<RestTier, number> = {
  compound_heavy: 180,   // 3 min - squat, deadlift, bench, OHP
  compound_medium: 120,  // 2 min - rows, lunges, RDL
  isolation: 75,         // 75s - curls, flyes, laterals
};

const COMPOUND_HEAVY_PATTERNS = new Set(['squat', 'hinge', 'push']); // barbell only
const HEAVY_PRIMARY_MUSCLES = new Set(['chest', 'quads', 'glutes', 'hamstrings', 'back']);

function getRestTier(exercise: {
  category: string;
  movement_pattern: string | null;
  muscle_group_primary: string;
  equipment_required: string[] | null;
}): RestTier {
  if (exercise.category !== 'compound') return 'isolation';
  
  const hasBarbell = exercise.equipment_required?.some(e => 
    e.toLowerCase().includes('barbell')
  ) ?? false;
  
  const isHeavyPattern = COMPOUND_HEAVY_PATTERNS.has(exercise.movement_pattern ?? '');
  const isHeavyMuscle = HEAVY_PRIMARY_MUSCLES.has(exercise.muscle_group_primary.toLowerCase());
  
  if (hasBarbell && isHeavyPattern && isHeavyMuscle) return 'compound_heavy';
  if (isHeavyMuscle) return 'compound_medium';
  return 'isolation';
}

export function getRestSeconds(exercise: Parameters<typeof getRestTier>[0]): number {
  return REST_SECONDS[getRestTier(exercise)];
}
```

### Pattern 4: Context Bundle Assembly
**What:** Assemble the context payload for the coach-chat Edge Function from existing data already loaded in the Mini App.
**When to use:** Before every coach message send.
**Example:**
```typescript
// Source: Project architecture [VERIFIED: useSession.ts, get_dashboard_summary RPC]
interface CoachContext {
  currentSession: {
    exercises: Array<{
      name: string;
      sets_completed: number;
      target_sets: number;
      logged_sets: Array<{ weight_kg: number; reps: number; rpe: number | null }>;
    }>;
    elapsed_minutes: number;
  };
  recentSessions: Array<{
    date: string;
    exercises: string[];
    total_volume_kg: number;
    avg_rpe: number | null;
  }>;
  programSummary: {
    split: string;
    week_number: number;
    frequency: number;
  };
  userProfile: {
    experience: string;
    goals: string;
    injuries: string[];
    equipment: string[];
  };
  // KB RAG results injected server-side by the Edge Function
  query: string; // user's message - used for KB search
}
```

### Anti-Patterns to Avoid
- **Sending full exercise/set data to the LLM:** Only send summaries. A full session with 6 exercises and 24 sets would be thousands of tokens. Summarize: "Barbell Bench Press: 3/4 sets done (95kg x 8, 95kg x 8, 95kg x 7 @ RPE 9)".
- **Using Supabase Realtime for streaming:** The coach-chat Edge Function can stream directly via HTTP SSE. Adding a Realtime channel creates unnecessary complexity (channel creation, subscription management, cleanup) for a request/response pattern.
- **Embedding generation in the Edge Function:** The KB RAG search needs an embedding of the user's query. Use `text-embedding-3-small` via OpenAI API inside the Edge Function (same pattern as n8n batch-embeddings), not client-side.
- **Blocking the UI during context assembly:** The session data is already in React Query cache. Don't re-fetch it. Pass it from the existing `useSession` data.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| SSE parsing | Custom SSE parser | `ReadableStream` + line splitting on `data: ` prefix | SSE format is trivially parseable; a library adds unnecessary dependency |
| Embedding generation | Custom embedding endpoint | OpenAI `text-embedding-3-small` API call in Edge Function | Already used in n8n batch-embeddings workflow; 1536-dim matches HNSW index [VERIFIED: 001_initial_schema.sql] |
| KB hybrid search | Custom search logic | `hybrid_kb_search` RPC (already exists in migration 003) | Handles NULL embeddings, RRF fusion, all indexed [VERIFIED: 003_functions.sql] |
| Session history summary | Custom aggregation query | `get_dashboard_summary` RPC (migration 013) | Already returns stat_tiles, volume data [VERIFIED: 013_phase5_dashboard_rpcs.sql] |
| Exercise swap | Custom swap logic | Existing `phase3-coach-swap-handler.json` n8n workflow | Already wired with Realtime subscription in ActiveWorkout [VERIFIED: n8n/workflows/] |
| Circular timer SVG | Custom SVG math | Reuse v2 mockup `RestTimer` component pattern | Mockup has exact SVG arc + color transition logic [VERIFIED: tg-active-workout.jsx] |

**Key insight:** The project already has most of the backend primitives (hybrid search, dashboard summary, coach-swap handler, transport layer). Phase 6 is primarily a UI rebuild + a new streaming Edge Function + a schema migration. No new database tables are needed -- just two new columns on `conversation_history`.

## Common Pitfalls

### Pitfall 1: conversation_history.session_id is VARCHAR, Not UUID FK
**What goes wrong:** Attempting to use `conversation_history.session_id` as a foreign key to `workout_sessions.id` will fail because it's `VARCHAR(100)` designed for Telegram chat session strings, not a UUID.
**Why it happens:** The schema was designed in Phase 1 for Telegram bot conversations, not in-workout coaching.
**How to avoid:** Migration must add `workout_session_id UUID REFERENCES workout_sessions(id)` and `program_id UUID REFERENCES workout_programs(id)` as new columns. Do NOT alter the existing `session_id` column -- it's used by Phase 2 bot workflows.
**Warning signs:** Foreign key constraint errors when inserting coach messages.

### Pitfall 2: Supabase Edge Function CORS for Streaming
**What goes wrong:** The streaming response is blocked by CORS because the Edge Function doesn't set CORS headers, or the browser rejects the response because `Content-Type` isn't `text/event-stream`.
**Why it happens:** Supabase Edge Functions need explicit CORS headers. The existing `generate-program` function sets them but doesn't stream.
**How to avoid:** Set `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Headers: authorization, content-type`, and `Content-Type: text/event-stream` on the streaming response. Handle OPTIONS preflight separately.
**Warning signs:** Browser console shows CORS error on the streaming fetch.

### Pitfall 3: EventSource Cannot Send POST with Auth
**What goes wrong:** Developer tries to use the `EventSource` API for SSE, but discovers it only supports GET requests and doesn't allow custom headers (no `Authorization: Bearer` header).
**Why it happens:** EventSource is designed for simple server-push scenarios, not authenticated POST requests.
**How to avoid:** Use `fetch()` with `ReadableStream` reader instead. This supports POST, custom headers, and streaming.
**Warning signs:** Can't figure out how to send the context bundle or auth token with EventSource.

### Pitfall 4: OpenRouter SSE Comment Payloads
**What goes wrong:** The SSE parser crashes or renders garbage because OpenRouter sends `: OPENROUTER PROCESSING` comment lines between data chunks.
**Why it happens:** OpenRouter sends keep-alive comments (lines starting with `:`) to prevent connection timeouts.
**How to avoid:** Only process lines starting with `data: `. Ignore all lines starting with `:` or empty lines. [VERIFIED: openrouter.ai/docs]
**Warning signs:** Unexpected text appearing in the chat stream, or JSON parse errors.

### Pitfall 5: Tab State Reset on Re-render
**What goes wrong:** Switching from Coach tab to Log tab and back resets the chat scroll position, loses the streaming response, or re-fetches messages.
**Why it happens:** React unmounts the tab content when switching tabs if using conditional rendering.
**How to avoid:** Use `display: none` / `display: block` to hide/show tab content instead of conditional rendering (`{view === 'coach' && <CoachTab />}`). Or use zustand store to persist chat messages across tab switches.
**Warning signs:** Chat messages disappear when switching tabs.

### Pitfall 6: Token Budget Explosion
**What goes wrong:** The context bundle (session state + 5 historical sessions + profile + KB results) exceeds the model's context window or costs too much per message.
**Why it happens:** Naive serialization of full session data with all sets, RPE values, form cues, etc.
**How to avoid:** Budget: system prompt ~500 tokens, current session summary ~300 tokens, 5 historical session summaries ~250 tokens, program summary ~100 tokens, profile ~150 tokens, KB results ~500 tokens, user message ~50 tokens, buffer ~150 tokens. Total target: ~2000 input tokens. At MEDIUM tier pricing, 2000 input tokens = ~$0.002. Truncate historical sessions to just exercise names + total volume + avg RPE.
**Warning signs:** Responses cost more than $0.005/message, or the model starts ignoring context.

### Pitfall 7: Optimistic Updates Conflict with New Set Row Design
**What goes wrong:** The new inline set row design conflicts with the existing optimistic update pattern in `useLogSet.ts`.
**Why it happens:** The current `useLogSet` pushes an optimistic `workout_sets` entry into the cache. The new design has inline editable inputs per set, meaning the data flow is different.
**How to avoid:** Keep the optimistic update pattern but adapt it to the new design where each set row has its own weight/reps state. The check button triggers the mutation, not a separate "Log set" button.
**Warning signs:** Ghost duplicate sets, stale data after check, or inputs resetting.

## Code Examples

### Deno Edge Function: Streaming SSE Proxy to OpenRouter
```typescript
// Source: OpenRouter docs + Deno.serve pattern [VERIFIED: openrouter.ai/docs/api/reference/streaming]
// supabase/functions/coach-chat/index.ts

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  // Auth (dual: user JWT or service_role, matching generate-program pattern)
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.toLowerCase().startsWith('bearer ')) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), {
      status: 401,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }
  const token = auth.slice(7).trim();

  // Verify JWT and get user_id (same pattern as generate-program)
  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !user) {
    return new Response(JSON.stringify({ error: 'invalid_token' }), {
      status: 401,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }

  const body = await req.json();
  const { messages, context, workout_session_id, program_id } = body;

  // 1. Generate embedding for user's latest message (for KB RAG)
  const userMessage = messages[messages.length - 1]?.content ?? '';
  const embeddingRes = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'text-embedding-3-small',
      input: userMessage,
    }),
  });
  const embData = await embeddingRes.json();
  const embedding = embData.data?.[0]?.embedding;

  // 2. KB RAG search
  let kbResults: Array<{ title: string; content: string }> = [];
  if (embedding) {
    const { data } = await supabase.rpc('hybrid_kb_search', {
      query_embedding: embedding,
      query_text: userMessage,
      match_count: 3,
    });
    kbResults = data ?? [];
  }

  // 3. Build system prompt with full context
  const systemPrompt = buildCoachSystemPrompt(context, kbResults);

  // 4. Stream from OpenRouter
  const orResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('OPENROUTER_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash', // MEDIUM tier
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.slice(-10), // Keep last 10 messages for conversation context
      ],
      stream: true,
      max_tokens: 800,
      temperature: 0.7,
    }),
  });

  // 5. Pipe SSE stream, persist on completion
  // Use TransformStream to intercept the final chunk for persistence
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  
  // Background: read OpenRouter stream, forward to client, persist on done
  (async () => {
    const reader = orResponse.body!.getReader();
    const decoder = new TextDecoder();
    let fullContent = '';
    let usage: { prompt_tokens: number; completion_tokens: number } | null = null;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const chunk = decoder.decode(value, { stream: true });
        // Forward raw SSE to client
        await writer.write(encoder.encode(chunk));
        
        // Parse for content accumulation + usage
        for (const line of chunk.split('\n')) {
          if (line.startsWith('data: ') && line !== 'data: [DONE]') {
            try {
              const json = JSON.parse(line.slice(6));
              const delta = json.choices?.[0]?.delta?.content;
              if (delta) fullContent += delta;
              if (json.usage) usage = json.usage;
            } catch { /* ignore */ }
          }
        }
      }
    } finally {
      await writer.close();
    }

    // Persist messages (fire-and-forget, don't block the stream)
    // Save user message
    await supabase.from('conversation_history').insert({
      user_id: user.id,
      role: 'user',
      content: userMessage,
      workout_session_id,
      program_id,
      intent: 'coach_session',
    });
    // Save assistant response
    await supabase.from('conversation_history').insert({
      user_id: user.id,
      role: 'assistant',
      content: fullContent,
      workout_session_id,
      program_id,
      model_used: 'google/gemini-2.5-flash',
      tokens_input: usage?.prompt_tokens,
      tokens_output: usage?.completion_tokens,
      cost_usd: usage
        ? (usage.prompt_tokens * 0.075 + usage.completion_tokens * 0.30) / 1_000_000
        : null,
      intent: 'coach_session',
    });
  })();

  return new Response(readable, {
    headers: {
      ...CORS,
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
});
```

### Schema Migration: Add Coach Columns to conversation_history
```sql
-- Source: 001_initial_schema.sql conversation_history table [VERIFIED]
-- Migration 014: Add workout_session_id and program_id to conversation_history

ALTER TABLE public.conversation_history
  ADD COLUMN workout_session_id UUID REFERENCES public.workout_sessions(id) ON DELETE SET NULL,
  ADD COLUMN program_id UUID REFERENCES public.workout_programs(id) ON DELETE SET NULL;

CREATE INDEX idx_conversation_history_workout_session
  ON public.conversation_history(workout_session_id)
  WHERE workout_session_id IS NOT NULL;

CREATE INDEX idx_conversation_history_program
  ON public.conversation_history(program_id)
  WHERE program_id IS NOT NULL;
```

### React: Zustand Store for Coach Chat State
```typescript
// Source: zustand pattern already used in project [VERIFIED: package.json]
import { create } from 'zustand';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  isStreaming?: boolean;
}

interface CoachStore {
  messages: ChatMessage[];
  isStreaming: boolean;
  addUserMessage: (content: string) => void;
  startStreaming: () => void;
  updateStreamingMessage: (content: string) => void;
  finishStreaming: () => void;
  reset: () => void;
}

export const useCoachStore = create<CoachStore>((set) => ({
  messages: [],
  isStreaming: false,
  addUserMessage: (content) =>
    set((s) => ({
      messages: [
        ...s.messages,
        { id: `user-${Date.now()}`, role: 'user', content, timestamp: Date.now() },
      ],
    })),
  startStreaming: () =>
    set((s) => ({
      isStreaming: true,
      messages: [
        ...s.messages,
        { id: `asst-${Date.now()}`, role: 'assistant', content: '', timestamp: Date.now(), isStreaming: true },
      ],
    })),
  updateStreamingMessage: (content) =>
    set((s) => ({
      messages: s.messages.map((m) =>
        m.isStreaming ? { ...m, content } : m
      ),
    })),
  finishStreaming: () =>
    set((s) => ({
      isStreaming: false,
      messages: s.messages.map((m) =>
        m.isStreaming ? { ...m, isStreaming: false } : m
      ),
    })),
  reset: () => set({ messages: [], isStreaming: false }),
}));
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| RestTimerSheet (bottom sheet) | Circular timer in dedicated Timer tab | Phase 6 | Rest timer moves from overlay to its own tab with circular SVG + presets |
| Single ExerciseCard with separate input section | Accordion exercise cards with inline set rows | Phase 6 | All exercises visible as a list; individual set rows with inline weight/reps |
| One monolithic ActiveWorkout page | Three-tab ActiveWorkout (Log/Timer/Coach) | Phase 6 | Page decomposed into independent tab views |
| No in-workout AI assistance | Streaming coach chat with context bundle | Phase 6 | New Edge Function + React streaming UI |

**Deprecated/outdated after Phase 6:**
- `RestTimerSheet.tsx` — replaced by CircularTimer in Timer tab
- `ExerciseCard.tsx` — replaced by ExerciseCardV2 with inline set rows
- `SetRow.tsx` — replaced by SetInputRow with editable inputs
- `WeightStepper.tsx` / `RepsStepper.tsx` — adapted into SetInputRow inline steppers
- `RpeButtonRow.tsx` — replaced by RpeInput with info tooltip + post-check appearance

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | MEDIUM tier model `google/gemini-2.5-flash` costs ~$0.075/M input, $0.30/M output tokens | Code Examples, Pitfall 6 | Cost estimate could be off; verify against current OpenRouter pricing page |
| A2 | Supabase Edge Functions support `TransformStream` and background async work after returning the response | Code Examples | If background persistence doesn't fire, messages won't be saved; fallback to client-side save |
| A3 | The v2 mockup's SVG circular timer can be converted to Tailwind + React without a library | Architecture Patterns | Low risk; SVG math is simple (stroke-dashoffset) |
| A4 | `ReadableStream` API works correctly in Telegram Mini App's WebView (both iOS and Android) | Architecture Patterns | If WebView doesn't support ReadableStream, need polyfill or fall back to non-streaming |
| A5 | OpenAI embeddings API (`text-embedding-3-small`) is accessible from Supabase Edge Functions | Code Examples | If blocked, need alternative embedding endpoint or pre-compute embeddings client-side |

## Open Questions (RESOLVED)

1. **Coach tab: fresh per session or show history?** **RESOLVED:** Plan 03 implements fresh-per-session via `coachStore.reset(sessionId)` on mount; no history carry-over.
   - What we know: CONTEXT.md lists this as Claude's discretion.
   - What's unclear: Whether Pablo wants to see past coaching conversations or start fresh.
   - Recommendation: Start fresh each session (simpler, avoids loading old context). Show a small "Previous session coach tips" summary at the top if any exist.

2. **RPE input style: slider vs segment control?** **RESOLVED:** Plan 02 implements segmented control (pill buttons) for values [6, 7, 7.5, 8, 8.5, 9, 9.5, 10] in `RpeInput.tsx`.
   - What we know: CONTEXT.md says slider or segmented control, range 6-10 with 0.5 increments.
   - What's unclear: Which feels better on mobile.
   - Recommendation: Use segmented control (pill buttons) for 6/6.5/7/7.5/8/8.5/9/9.5/10 -- discrete taps are faster than drag-to-value on mobile during a workout.

3. **Exercise history: new route or sheet?** **RESOLVED:** Plan 02 uses navigation to `/exercises?highlight=${exercise.exercise.id}` via clock icon in `ExerciseCardV2.tsx` header.
   - What we know: CONTEXT.md leaves this to Claude's discretion. Two options: `/exercise/:exerciseId/history` route or a sheet/modal.
   - What's unclear: How much data to show.
   - Recommendation: Use a sheet/modal (bottom sheet). Keeps the user in the workout flow. Show last 5 sessions for that exercise with weight x reps progression.

4. **Migration numbering** **RESOLVED:** Plan 01 creates `014_coach_chat_columns.sql` as the next migration after 013.
   - What we know: Latest migration is 013_phase5_dashboard_rpcs.sql.
   - Recommendation: Next migration is `014_coach_chat_columns.sql`.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 2.1.8 + jsdom + @testing-library/react 16.1.0 |
| Config file | `mini-app/vitest.config.ts` |
| Quick run command | `cd mini-app && npx vitest run --pool=forks` |
| Full suite command | `cd mini-app && npx vitest run --pool=forks` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| COACH-01 | Chat UI renders streaming text | unit | `npx vitest run src/components/ActiveWorkout/CoachTab.test.tsx` | Wave 0 |
| COACH-02 | Context bundle assembles correctly from session data | unit | `npx vitest run src/features/coach/contextBundle.test.ts` | Wave 0 |
| COACH-03 | Quick-action chips trigger correct prompt templates | unit | `npx vitest run src/features/coach/promptTemplates.test.ts` | Wave 0 |
| COACH-04 | Messages persist with session/program FKs | integration | Manual (requires live Supabase) | manual-only |
| COACH-05 | OpenRouter streaming via Edge Function | integration | `deno test supabase/functions/coach-chat/` | Wave 0 |
| COACH-06 | Context token count stays under budget | unit | `npx vitest run src/features/coach/contextBundle.test.ts` | Wave 0 |
| AW-V2-01 | Set row renders inline inputs, check toggles state | unit | `npx vitest run src/components/ActiveWorkout/SetInputRow.test.tsx` | Wave 0 |
| AW-V2-02 | Rest tier lookup returns correct seconds for exercise types | unit | `npx vitest run src/features/session/restTierLookup.test.ts` | Wave 0 |
| AW-V2-03 | Tab toggle switches views, state persists across switches | unit | `npx vitest run src/pages/ActiveWorkout.test.tsx` | Wave 0 (rewrite existing) |

### Sampling Rate
- **Per task commit:** `cd mini-app && npx vitest run --pool=forks`
- **Per wave merge:** Full suite + manual Telegram Mini App verification
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `src/components/ActiveWorkout/CoachTab.test.tsx` -- covers COACH-01
- [ ] `src/features/coach/contextBundle.test.ts` -- covers COACH-02, COACH-06
- [ ] `src/features/coach/promptTemplates.test.ts` -- covers COACH-03
- [ ] `src/features/session/restTierLookup.test.ts` -- covers AW-V2-02
- [ ] `src/components/ActiveWorkout/SetInputRow.test.tsx` -- covers AW-V2-01
- [ ] `supabase/functions/coach-chat/index.test.ts` -- covers COACH-05
- [ ] Rewrite `src/pages/ActiveWorkout.test.tsx` -- covers AW-V2-03

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | Supabase JWT verification in Edge Function (same as generate-program) |
| V3 Session Management | no | N/A (JWT-based, no server sessions) |
| V4 Access Control | yes | RLS on conversation_history (user_id match), Edge Function verifies JWT user_id |
| V5 Input Validation | yes | zod schema for chat message body, max message length, sanitize user input before LLM |
| V6 Cryptography | no | N/A (no custom crypto) |

### Known Threat Patterns for This Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Prompt injection via user message | Tampering | System prompt instructs model to stay in coaching role; input length limit (500 chars); do NOT return raw KB content |
| Cost abuse (spam messages) | Denial of Service | Rate limit in Edge Function (max 20 messages/session or 60/hour); per-user daily cost circuit breaker (AUTO-05 already exists) |
| Cross-user data leak via context | Information Disclosure | JWT user_id verification; all DB queries filtered by user_id; RLS enforced |
| XSS via coach response rendering | Tampering | Render coach responses as plain text, not dangerouslySetInnerHTML; if markdown needed, use a sanitizer |

## Sources

### Primary (HIGH confidence)
- `supabase/migrations/001_initial_schema.sql` -- conversation_history table schema, exercises table fields
- `supabase/migrations/003_functions.sql` -- hybrid_kb_search, hybrid_exercise_search RPCs
- `supabase/migrations/013_phase5_dashboard_rpcs.sql` -- get_dashboard_summary RPC
- `supabase/functions/_shared/llm/transport.ts` -- tier routing, OpenRouter call pattern
- `supabase/functions/generate-program/index.ts` -- Edge Function auth, Deno.serve pattern
- `mini-app/src/pages/ActiveWorkout.tsx` -- current page structure
- `mini-app/src/components/ExerciseCard.tsx` -- current exercise card
- `mini-app/src/features/session/useLogSet.ts` -- optimistic update pattern
- `mini-app/src/features/session/useRestTimer.ts` -- current rest timer implementation
- `mini-app/src/styles/globals.css` -- v2 theme tokens
- `C:\Users\Administrator\Downloads\tg-active-workout.jsx` -- v2 mockup with all UI patterns

### Secondary (MEDIUM confidence)
- [OpenRouter streaming docs](https://openrouter.ai/docs/api/reference/streaming) -- SSE format, stream:true, usage metadata
- [Supabase Edge Functions docs](https://supabase.com/docs/guides/functions) -- streaming response support

### Tertiary (LOW confidence)
- OpenRouter MEDIUM tier pricing ($0.075/M input, $0.30/M output for gemini-2.5-flash) -- needs verification against current pricing page

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- all libraries already installed, no new deps
- Architecture: HIGH -- patterns proven in existing codebase (generate-program Edge Function, React Query hooks, v2 theme)
- Pitfalls: HIGH -- schema mismatch verified, CORS pattern known from existing functions
- Streaming: MEDIUM -- SSE proxy pattern is well-known but untested in this specific Supabase Edge Function environment

**Research date:** 2026-04-16
**Valid until:** 2026-05-16 (30 days -- stable stack, no fast-moving dependencies)
