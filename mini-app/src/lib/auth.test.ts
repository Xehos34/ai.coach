import { describe, it, expect, vi, beforeEach } from 'vitest';
import { validateAndGetSession } from './auth';

describe('validateAndGetSession', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://test.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon');
  });

  it('posts initDataRaw to validate-telegram and returns tokens on 200', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ access_token: 'a', refresh_token: 'r', user_id: 'u' }),
    });
    vi.stubGlobal('fetch', mockFetch);
    const tokens = await validateAndGetSession('initDataRawPayload');
    expect(tokens.access_token).toBe('a');
    expect(tokens.refresh_token).toBe('r');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://test.supabase.co/functions/v1/validate-telegram',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initDataRaw: 'initDataRawPayload' }),
      }),
    );
  });

  it('throws with status code when validate-telegram returns non-200', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => 'unauthorized',
      }),
    );
    await expect(validateAndGetSession('bad')).rejects.toThrow(/401/);
  });
});
