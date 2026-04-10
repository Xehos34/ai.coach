import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

vi.mock('@/lib/supabase', () => {
  const mockChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    not: vi.fn().mockResolvedValue({ data: [], error: null }),
  };
  return {
    supabase: {
      from: vi.fn(() => mockChain),
      _chain: mockChain,
    },
  };
});

import { supabase } from '@/lib/supabase';
import { usePRs } from './usePRs';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children);
}

describe('usePRs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls strength_benchmarks with .in("session_id", sessionIds)', async () => {
    const mockChain = (supabase as any)._chain;
    mockChain.not.mockResolvedValue({
      data: [{ session_id: 's1' }, { session_id: 's2' }],
      error: null,
    });

    const { result } = renderHook(() => usePRs('user1', ['s1', 's2', 's3']), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isFetching).toBe(false));

    expect(supabase.from).toHaveBeenCalledWith('strength_benchmarks');
    expect(mockChain.in).toHaveBeenCalledWith('session_id', ['s1', 's2', 's3']);
  });

  it('returns Set<string> of session_ids that have PR rows', async () => {
    const mockChain = (supabase as any)._chain;
    mockChain.not.mockResolvedValue({
      data: [{ session_id: 's2' }],
      error: null,
    });

    const { result } = renderHook(() => usePRs('user1', ['s1', 's2', 's3']), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isFetching).toBe(false));

    expect(result.current.data).toBeInstanceOf(Set);
    expect(result.current.data?.has('s2')).toBe(true);
    expect(result.current.data?.has('s1')).toBe(false);
  });
});
