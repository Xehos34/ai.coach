import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const { mockRpc, mockFrom } = vi.hoisted(() => {
  const mockRpc = vi.fn();
  const mockFrom = vi.fn();
  return { mockRpc, mockFrom };
});

vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: mockRpc, from: mockFrom },
}));

import { useStreak } from './useStreak';

function createWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    qc,
    wrapper: ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client: qc }, children),
  };
}

describe('useStreak', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls get_weekly_streak RPC and returns camelCased result', async () => {
    mockRpc.mockResolvedValue({
      data: { weeks: 3, current_week_progress: 2, required: 4 },
      error: null,
    });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useStreak('user-1'), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockRpc).toHaveBeenCalledWith('get_weekly_streak', { p_user_id: 'user-1' });
    expect(result.current.data).toEqual({
      weeks: 3,
      currentWeekProgress: 2,
      required: 4,
    });
  });

  it('does NOT call .from("workout_sessions") — no day-consecutive logic', async () => {
    mockRpc.mockResolvedValue({
      data: { weeks: 1, current_week_progress: 1, required: 3 },
      error: null,
    });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useStreak('user-1'), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('is disabled when userId is undefined', () => {
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useStreak(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('returns error state on RPC failure', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'function not found' },
    });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useStreak('user-1'), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
