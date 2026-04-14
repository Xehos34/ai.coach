// Edge-side LLM transport — OpenRouter only (no Claude SDK in prod).
// Mirrors scripts/lib/llm-transport.ts's Transport shape for drop-in compatibility.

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

const DEFAULT_MODELS: Record<Tier, string> = {
  EASY: 'google/gemini-2.5-flash',
  MEDIUM: 'anthropic/claude-haiku-4.5',
  HARD: 'anthropic/claude-sonnet-4.5',
};

const PRICE_PER_MTOK: Record<Tier, { in: number; out: number }> = {
  EASY: { in: 0.075, out: 0.30 },
  MEDIUM: { in: 1.0, out: 5.0 },
  HARD: { in: 3.0, out: 15.0 },
};

export function openRouterTransport(apiKey: string, modelOverrides?: Partial<Record<Tier, string>>): Transport {
  return async <T>(opts: LLMCallOptions, parse: (raw: string) => T): Promise<LLMResponse<T>> => {
    const model = modelOverrides?.[opts.tier] ?? DEFAULT_MODELS[opts.tier];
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
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const latencyMs = Math.round(performance.now() - t0);
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`OpenRouter ${res.status}: ${text}`);
    }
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
}

// --- Mock transport for tests -----------------------------------------------
// Canned responses keyed either by tier ('EASY'|'MEDIUM'|'HARD') or by call index ('0','1',...).
// Each value may be:
//   - a plain object (stringified + JSON-reparsed through caller's parse fn)
//   - a string (used as raw content)
//   - a function(opts) → object|string (dynamic canned responses)
//   - an Error (thrown when called)

export type MockResponse =
  | Record<string, unknown>
  | string
  | Error
  | ((opts: LLMCallOptions) => Record<string, unknown> | string);

export interface MockTransportOptions {
  canned: Record<string, MockResponse>;
  onCall?: (opts: LLMCallOptions, index: number) => void;
}

export function mockTransport(cannedOrOpts: Record<string, MockResponse> | MockTransportOptions): Transport & { callCount(): number; calls(): LLMCallOptions[] } {
  const config: MockTransportOptions = 'canned' in cannedOrOpts && typeof (cannedOrOpts as MockTransportOptions).canned === 'object'
    ? cannedOrOpts as MockTransportOptions
    : { canned: cannedOrOpts as Record<string, MockResponse> };

  const calls: LLMCallOptions[] = [];

  const transport: Transport = async <T>(opts: LLMCallOptions, parse: (raw: string) => T): Promise<LLMResponse<T>> => {
    const index = calls.length;
    calls.push(opts);
    config.onCall?.(opts, index);

    // Resolution order: by call index, then by tier.
    let entry: MockResponse | undefined = config.canned[String(index)];
    if (entry === undefined) entry = config.canned[opts.tier];
    if (entry === undefined) entry = config.canned['default'];
    if (entry === undefined) {
      throw new Error(`mockTransport: no canned response for tier=${opts.tier} call#${index}`);
    }

    if (entry instanceof Error) throw entry;

    const resolved = typeof entry === 'function' ? entry(opts) : entry;
    const raw = typeof resolved === 'string' ? resolved : JSON.stringify(resolved);
    const parsed = parse(raw);
    return { parsed, raw, costUsd: 0, latencyMs: 0, model: `mock-${opts.tier}` };
  };

  return Object.assign(transport, {
    callCount: () => calls.length,
    calls: () => calls.slice(),
  });
}

// JSON extraction helper — strips code fences / prose.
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
