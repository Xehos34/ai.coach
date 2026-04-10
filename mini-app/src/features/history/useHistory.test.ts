import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

vi.mock('@/lib/supabase', () => {
  const mockChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data: [], error: null }),
  };
  return {
    supabase: {
      from: vi.fn(() => mockChain),
      _chain: mockChain,
    },
  };
});

import { supabase } from '@/lib/supabase';
import { useHistory } from './useHistory';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children);
}

describe('useHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls workout_sessions with eq(status, completed) and eq(user_id)', async () => {
    const mockChain = (supabase as any)._chain;
    mockChain.limit.mockResolvedValue({ data: [], error: null });

    const { result } = renderHook(() => useHistory('user1'), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isFetching).toBe(false));

    expect(supabase.from).toHaveBeenCalledWith('workout_sessions');
    expect(mockChain.eq).toHaveBeenCalledWith('user_id', 'user1');
    expect(mockChain.eq).toHaveBeenCalledWith('status', 'completed');
  });

  it('calls order with ascending: false (descending by completed_at)', async () => {
    const mockChain = (supabase as any)._chain;
    mockChain.limit.mockResolvedValue({ data: [], error: null });

    const { result } = renderHook(() => useHistory('user1'), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isFetching).toBe(false));

    expect(mockChain.order).toHaveBeenCalledWith('completed_at', { ascending: false });
  });
});
