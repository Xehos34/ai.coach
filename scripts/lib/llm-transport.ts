// Dual-transport LLM adapter.
// - claudeCodeTransport: uses @anthropic-ai/claude-agent-sdk (Max subscription, flat-rate).
//   Runs Opus 4.6 regardless of tier. Dev/eval use only.
// - openRouterTransport: direct fetch to OpenRouter, model chosen by tier.
//
// Selection via LLM_TRANSPORT env var or the `makeTransport` arg.
// Both implementations return parsed JSON validated by a caller-supplied asserter.
//
// Run via: deno run (structured output enforced by prompt + JSON.parse).

export type Tier = 'EASY' | 'MEDIUM' | 'HARD';

export interface LLMCallOptions {
  prompt: string;
  system?: string;
  tier: Tier;
  maxTokens?: number;
  temperature?: number;
}

export interface LLMResponse<T> {
  parsed: T;
  raw: string;
  costUsd?: number;
  latencyMs: number;
  model: string;
}

export type Transport = <T>(
  opts: LLMCallOptions,
  parse: (raw: string) => T,
) => Promise<LLMResponse<T>>;

// --- OpenRouter --------------------------------------------------------------

const OPENROUTER_MODELS: Record<Tier, string> = {
  EASY: Deno.env.get('MODEL_EASY') ?? 'google/gemini-2.5-flash',
  MEDIUM: Deno.env.get('MODEL_MEDIUM') ?? 'anthropic/claude-haiku-4.5',
  HARD: Deno.env.get('MODEL_HARD') ?? 'anthropic/claude-sonnet-4.5',
};

// Rough per-tier price estimates (USD per 1M tokens, input+output averaged).
// Used for cost telemetry only — source of truth is the `usage` block on the API response.
const PRICE_PER_MTOK: Record<Tier, { in: number; out: number }> = {
  EASY: { in: 0.075, out: 0.30 },
  MEDIUM: { in: 1.0, out: 5.0 },
  HARD: { in: 3.0, out: 15.0 },
};

export const openRouterTransport: Transport = async (opts, parse) => {
  const key = Deno.env.get('OPENROUTER_API_KEY');
  if (!key) throw new Error('OPENROUTER_API_KEY not set');
  const model = OPENROUTER_MODELS[opts.tier];
  const body = {
    model,
    messages: [
      ...(opts.system ? [{ role: 'system', content: opts.system }] : []),
      { role: 'user', content: opts.prompt },
    ],
    max_tokens: opts.maxTokens ?? 4000,
    temperature: opts.temperature ?? 0.2,
    response_format: { type: 'json_object' },
  };
  const t0 = performance.now();
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const latencyMs = Math.round(performance.now() - t0);
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${await res.text()}`);
  const json = await res.json() as {
    choices: Array<{ message: { content: string } }>;
    usage?: { prompt_tokens: number; completion_tokens: number };
  };
  const raw = json.choices[0]?.message?.content ?? '';
  const parsed = parse(raw);
  const price = PRICE_PER_MTOK[opts.tier];
  const costUsd = json.usage
    ? (json.usage.prompt_tokens * price.in + json.usage.completion_tokens * price.out) / 1_000_000
    : undefined;
  return { parsed, raw, costUsd, latencyMs, model };
};

// --- Claude Agent SDK --------------------------------------------------------
// Dynamically imports @anthropic-ai/claude-agent-sdk so that Deno Edge Function
// builds that never use this transport don't pay the dep cost.
// Relies on `claude login` having been run on this machine.

export const claudeCodeTransport: Transport = async (opts, parse) => {
  const { query } = await import('npm:@anthropic-ai/claude-agent-sdk@0.1.0');
  const t0 = performance.now();
  let full = '';
  const iterator = query({
    prompt: opts.prompt,
    options: {
      systemPrompt: opts.system,
      maxTurns: 1,
      model: 'claude-opus-4-5',
      permissionMode: 'bypassPermissions',
      allowedTools: [],
    },
  });
  for await (const message of iterator) {
    // message is SDKMessage; we accumulate assistant text content.
    const m = message as { type?: string; message?: { content?: Array<{ type: string; text?: string }> } };
    if (m.type === 'assistant' && m.message?.content) {
      for (const block of m.message.content) {
        if (block.type === 'text' && block.text) full += block.text;
      }
    }
  }
  const latencyMs = Math.round(performance.now() - t0);
  const parsed = parse(full);
  return { parsed, raw: full, costUsd: 0, latencyMs, model: 'claude-opus-4-5 (Max)' };
};

// --- Selector ---------------------------------------------------------------

export function makeTransport(name?: 'claude-code' | 'openrouter'): Transport {
  const pick = name ?? (Deno.env.get('LLM_TRANSPORT') as 'claude-code' | 'openrouter' | undefined) ?? 'openrouter';
  return pick === 'claude-code' ? claudeCodeTransport : openRouterTransport;
}

// --- JSON extraction helper -------------------------------------------------
// Models wrap JSON in code fences or prose; strip to the outermost {...}.

export function extractJson<T>(raw: string): T {
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error(`No JSON object found in response: ${raw.slice(0, 200)}`);
  }
  const slice = raw.slice(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(slice) as T;
  } catch (e) {
    throw new Error(`JSON parse failed (${(e as Error).message}): ${slice.slice(0, 200)}`);
  }
}
