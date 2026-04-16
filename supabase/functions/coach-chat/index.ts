// coach-chat Edge Function — streaming SSE AI coach for in-session workout guidance.
// Phase 6 (COACH-02, COACH-05, COACH-06)
//
// POST /coach-chat
// - Bearer auth via supabase.auth.getUser
// - KB RAG via hybrid_kb_search (text-embedding-3-small)
// - Streams MEDIUM-tier OpenRouter completions via SSE
// - Persists user + assistant messages to conversation_history with session/program FKs

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { streamFromOpenRouter } from '../_shared/llm/streaming.ts';

// ---------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...CORS },
  });
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface CoachContext {
  currentSession?: unknown;
  recentSessions?: unknown;
  programSummary?: unknown;
  userProfile?: unknown;
}

interface ChatMessage {
  role: string;
  content: string;
}

interface RequestBody {
  messages: ChatMessage[];
  context?: CoachContext;
  workout_session_id?: string;
  program_id?: string;
}

// ---------------------------------------------------------------------------
// Embedding helper (OpenAI text-embedding-3-small)
// ---------------------------------------------------------------------------
async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = Deno.env.get('OPENAI_API_KEY');
  if (!apiKey) throw new Error('OPENAI_API_KEY not set');

  const res = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'text-embedding-3-small',
      input: text.slice(0, 512), // truncate to save tokens
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI embeddings ${res.status}: ${errText}`);
  }

  const json = await res.json();
  return json.data[0].embedding;
}

// ---------------------------------------------------------------------------
// System prompt builder (COACH-06, kept under ~500 tokens)
// ---------------------------------------------------------------------------
function buildSystemPrompt(
  context: CoachContext | undefined,
  kbResults: Array<{ title: string; content: string }>,
): string {
  const parts: string[] = [
    `You are FitCoach, an expert strength coach helping during a live workout.
Keep answers short (2-3 sentences max), practical, and confident.
Never recommend exercises the user hasn't been prescribed.
If asked to swap an exercise, tell the user you'll handle it and describe the swap.`,
  ];

  if (context?.currentSession) {
    parts.push(`\nCURRENT SESSION:\n${JSON.stringify(context.currentSession).slice(0, 300)}`);
  }
  if (context?.recentSessions) {
    parts.push(`\nRECENT HISTORY (last 5 sessions):\n${JSON.stringify(context.recentSessions).slice(0, 400)}`);
  }
  if (context?.programSummary) {
    parts.push(`\nPROGRAM:\n${JSON.stringify(context.programSummary).slice(0, 200)}`);
  }
  if (context?.userProfile) {
    parts.push(`\nATHLETE:\n${JSON.stringify(context.userProfile).slice(0, 200)}`);
  }
  if (kbResults.length > 0) {
    const ref = kbResults
      .map((r) => `- ${r.title}: ${r.content.slice(0, 150)}`)
      .join('\n');
    parts.push(`\nREFERENCE:\n${ref}`);
  }

  return parts.join('\n');
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------
async function handleRequest(req: Request): Promise<Response> {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'method_not_allowed' });
  }

  // --- Auth ---
  const auth = req.headers.get('authorization') ?? req.headers.get('Authorization');
  if (!auth || !auth.toLowerCase().startsWith('bearer ')) {
    return jsonResponse(401, { error: 'missing_authorization' });
  }
  const token = auth.slice(7).trim();

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) {
    return jsonResponse(401, { error: 'unauthorized' });
  }
  const userId = user.id;

  // --- Parse body ---
  let body: RequestBody;
  try {
    body = await req.json();
  } catch {
    return jsonResponse(400, { error: 'invalid_json' });
  }

  // T-06-03: Validate messages array
  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return jsonResponse(400, { error: 'messages_required' });
  }
  for (const msg of body.messages) {
    if (
      typeof msg !== 'object' || msg === null ||
      typeof msg.role !== 'string' || typeof msg.content !== 'string'
    ) {
      return jsonResponse(400, { error: 'invalid_message_format' });
    }
  }

  const lastUserMessage = body.messages.filter((m) => m.role === 'user').pop();
  if (!lastUserMessage) {
    return jsonResponse(400, { error: 'no_user_message' });
  }

  // --- KB RAG (COACH-02) ---
  let kbResults: Array<{ title: string; content: string }> = [];
  try {
    const embedding = await generateEmbedding(lastUserMessage.content);
    const { data: kbData } = await supabase.rpc('hybrid_kb_search', {
      query_embedding: JSON.stringify(embedding),
      query_text: lastUserMessage.content,
      match_count: 3,
    });
    if (kbData && Array.isArray(kbData)) {
      kbResults = kbData.map((r: { title: string; content: string }) => ({
        title: r.title,
        content: r.content,
      }));
    }
  } catch (err) {
    // Non-fatal: proceed without KB context
    console.error('KB RAG error (non-fatal):', err);
  }

  // --- Build system prompt (COACH-06) ---
  const systemPrompt = buildSystemPrompt(body.context, kbResults);

  // --- Stream from OpenRouter ---
  let upstreamRes: Response;
  try {
    upstreamRes = await streamFromOpenRouter({
      systemPrompt,
      messages: body.messages,
    });
  } catch (err) {
    return jsonResponse(502, { error: 'upstream_error', message: (err as Error).message });
  }

  if (!upstreamRes.ok || !upstreamRes.body) {
    const errText = await upstreamRes.text();
    return jsonResponse(502, { error: 'upstream_error', message: errText });
  }

  // --- Transform stream: pipe SSE to client + accumulate for persistence ---
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let assistantContent = '';
  let tokensInput = 0;
  let tokensOutput = 0;

  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();

  // Process upstream SSE in background
  (async () => {
    const reader = upstreamRes.body!.getReader();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payload = line.slice(6).trim();

          // Forward raw SSE line to client
          await writer.write(encoder.encode(`data: ${payload}\n\n`));

          if (payload === '[DONE]') continue;

          try {
            const chunk = JSON.parse(payload);
            const delta = chunk.choices?.[0]?.delta?.content;
            if (typeof delta === 'string') {
              assistantContent += delta;
            }
            // Capture usage from the final chunk
            if (chunk.usage) {
              tokensInput = chunk.usage.prompt_tokens ?? 0;
              tokensOutput = chunk.usage.completion_tokens ?? 0;
            }
          } catch {
            // Non-JSON SSE line, skip
          }
        }
      }
    } catch (err) {
      console.error('Stream processing error:', err);
    } finally {
      await writer.close();

      // --- Persist messages (T-06-05: service_role, user_id from verified JWT) ---
      if (assistantContent.length > 0) {
        // Estimate cost for gemini-2.5-flash: $0.15/Mtok input, $0.60/Mtok output
        const costUsd = (tokensInput * 0.15 + tokensOutput * 0.60) / 1_000_000;

        const rows = [
          {
            user_id: userId,
            role: 'user',
            content: lastUserMessage.content,
            intent: 'coach_session',
            workout_session_id: body.workout_session_id ?? null,
            program_id: body.program_id ?? null,
          },
          {
            user_id: userId,
            role: 'assistant',
            content: assistantContent,
            model_used: 'google/gemini-2.5-flash',
            tokens_input: tokensInput,
            tokens_output: tokensOutput,
            cost_usd: costUsd,
            intent: 'coach_session',
            workout_session_id: body.workout_session_id ?? null,
            program_id: body.program_id ?? null,
          },
        ];

        const { error: insertError } = await supabase
          .from('conversation_history')
          .insert(rows);

        if (insertError) {
          console.error('Failed to persist coach messages:', insertError);
        }
      }
    }
  })();

  return new Response(readable, {
    headers: {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache',
      'connection': 'keep-alive',
      'x-accel-buffering': 'no',
      ...CORS,
    },
  });
}

// ---------------------------------------------------------------------------
// Entrypoint
// ---------------------------------------------------------------------------
Deno.serve(handleRequest);
