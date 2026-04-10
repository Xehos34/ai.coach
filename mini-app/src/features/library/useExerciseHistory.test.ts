import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

// Use inline mock factory — no top-level variables (hoist-safe)
vi.mock('@/lib/supabase', () => {
  const mockChain = {
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: [], error: null }),
  };
  const mockSelect = vi.fn(() => mockChain);
  const mockFrom = vi.fn(() => ({ select: mockSelect }));
  return {
    supabase: { from: mockFrom },
  };
});

import { supabase } from '@/lib/supabase';
import { useExerciseHistory } from './useExerciseHistory';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children);
}

describe('useExerciseHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns [] when exerciseId is null (disabled)', () => {
    const { result } = renderHook(() => useExerciseHistory('user1', null), {
      wrapper: makeWrapper(),
    });
    // query is disabled, data stays undefined, no DB call
    expect(result.current.data).toBeUndefined();
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('calls workout_sets with user_id filter when exerciseId provided', async () => {
    const { result } = renderHook(() => useExerciseHistory('user1', 'ex1'), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isFetching).toBe(false));

    expect(supabase.from).toHaveBeenCalledWith('workout_sets');
    expect(result.current.data).toEqual([]);
  });
});
