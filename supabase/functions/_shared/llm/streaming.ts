// Shared streaming helper for OpenRouter SSE proxy.
// Used by coach-chat Edge Function (Phase 6).

export interface StreamOptions {
  model?: string;
  systemPrompt: string;
  messages: Array<{ role: string; content: string }>;
  maxTokens?: number;
  temperature?: number;
}

/**
 * Call OpenRouter with `stream: true` and return the raw Response
 * whose body is a ReadableStream of SSE chunks.
 *
 * Default model: google/gemini-2.5-flash (MEDIUM tier).
 * Conversation window capped to last 10 messages (COACH-06).
 */
export async function streamFromOpenRouter(opts: StreamOptions): Promise<Response> {
  const {
    model = 'google/gemini-2.5-flash',
    systemPrompt,
    messages,
    maxTokens = 800,
    temperature = 0.7,
  } = opts;

  const apiKey = Deno.env.get('OPENROUTER_API_KEY');
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY not set');
  }

  return fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.slice(-10),
      ],
      stream: true,
      max_tokens: maxTokens,
      temperature,
    }),
  });
}
