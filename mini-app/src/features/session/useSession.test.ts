import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Minimal mock: intercept at the from() level returning a spy chain
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

import { supabase } from '@/lib/supabase';
import { useSession } from './useSession';

// Build a supabase chain mock that resolves to `result`
function buildChain(result: unknown) {
  const single = vi.fn().mockResolvedValue(result);
  const eq = vi.fn().mockReturnValue({ single });
  const select = vi.fn().mockReturnValue({ eq });
  return { select, eq, single };
}

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children);
}

describe('useSession', () => {
  beforeEach(() => {
    vi.mocked(supabase.from).mockReset();
  });

  it('Test 1: calls from workout_sessions select with nested workout_exercises and workout_sets, eq id', async () => {
    const chain = buildChain({ data: null, error: { message: 'no data' } });
    vi.mocked(supabase.from).mockReturnValue(chain as never);

    const { result } = renderHook(() => useSession('sess-1'), { wrapper: makeWrapper() });
    await waitFor(() => {
      expect(result.current.isError || result.current.isSuccess).toBe(true);
    }, { timeout: 5000 });

    expect(supabase.from).toHaveBeenCalledWith('workout_sessions');
    const selectArg = chain.select.mock.calls[0][0] as string;
    expect(selectArg).toContain('workout_exercises');
    expect(selectArg).toContain('workout_sets');
    expect(chain.eq).toHaveBeenCalledWith('id', 'sess-1');
  });

  it('Test 2: returns data when query succeeds', async () => {
    const fakeSession = {
      id: 'sess-1',
      workout_exercises: [
        { id: 'we-1', order_in_session: 1, workout_sets: [] },
      ],
    };
    const chain = buildChain({ data: fakeSession, error: null });
    vi.mocked(supabase.from).mockReturnValue(chain as never);

    const { result } = renderHook(() => useSession('sess-1'), { wrapper: makeWrapper() });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); }, { timeout: 5000 });

    expect(result.current.isError).toBe(false);
    expect(result.current.data).toBeDefined();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((result.current.data as any)?.id).toBe('sess-1');
  });

  it('Test 3: sets isError when query errors', async () => {
    const chain = buildChain({ data: null, error: { message: 'not found' } });
    vi.mocked(supabase.from).mockReturnValue(chain as never);

    const { result } = renderHook(() => useSession('sess-1'), { wrapper: makeWrapper() });
    await waitFor(() => { expect(result.current.isError || result.current.isSuccess).toBe(true); }, { timeout: 5000 });

    expect(result.current.isError).toBe(true);
    expect(result.current.data).toBeUndefined();
  });
});
