import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
  },
}));

import { supabase } from '@/lib/supabase';
import { useExerciseSearch, useDebouncedValue } from './useExerciseSearch';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children);
}

describe('useExerciseSearch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('empty query returns empty list without calling RPC', () => {
    const { result } = renderHook(() => useExerciseSearch(''), {
      wrapper: makeWrapper(),
    });
    // query disabled — no data, no RPC call
    expect(result.current.data).toBeUndefined();
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it('non-empty query calls hybrid_exercise_search RPC with query_text', async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: [], error: null } as any);

    const { result } = renderHook(() => useExerciseSearch('squat'), {
      wrapper: makeWrapper(),
    });

    // Wait for debounce (300ms) + query to resolve using real timers
    await waitFor(
      () => expect(supabase.rpc).toHaveBeenCalledWith(
        'hybrid_exercise_search',
        expect.objectContaining({ query_text: 'squat' }),
      ),
      { timeout: 2000 },
    );

    // RPC was called with correct params — that's the assertion
    expect(supabase.rpc).toHaveBeenCalledWith(
      'hybrid_exercise_search',
      expect.objectContaining({ query_embedding: expect.any(Array), match_threshold: 0.3, match_count: 20 }),
    );
  });

  it('debounce: useDebouncedValue settles after delay', async () => {
    // Test the debounce hook in isolation using fake timers
    vi.useFakeTimers();
    try {
      const { result, rerender } = renderHook(
        ({ v }: { v: string }) => useDebouncedValue(v, 300),
        { initialProps: { v: 'a' } },
      );

      expect(result.current).toBe('a');

      rerender({ v: 'ab' });
      act(() => { vi.advanceTimersByTime(100); });
      expect(result.current).toBe('a'); // not yet settled

      rerender({ v: 'abc' });
      act(() => { vi.advanceTimersByTime(350); });
      expect(result.current).toBe('abc'); // settled on final value
    } finally {
      vi.useRealTimers();
    }
  });
});
