import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Hoisted mocks so vi.mock factory can reference them
const { mockSelect, mockEq, mockGte, mockLte, mockOrder, mockRpc, mockFrom } = vi.hoisted(() => {
  const mockSelect = vi.fn();
  const mockEq = vi.fn();
  const mockGte = vi.fn();
  const mockLte = vi.fn();
  const mockOrder = vi.fn();
  const mockRpc = vi.fn();
  const mockFrom = vi.fn(() => ({ select: mockSelect }));
  return { mockSelect, mockEq, mockGte, mockLte, mockOrder, mockRpc, mockFrom };
});

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: mockFrom,
    rpc: mockRpc,
  },
}));

function setupSelectChain(data: unknown[], error: unknown = null) {
  mockSelect.mockReturnValue({ eq: mockEq });
  mockEq.mockReturnValue({ gte: mockGte });
  mockGte.mockReturnValue({ lte: mockLte });
  mockLte.mockReturnValue({ order: mockOrder });
  mockOrder.mockResolvedValue({ data, error });
}

import { useWeek } from './useWeek';
import { useRescheduleSession } from './rescheduleSession';

function createWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    qc,
    wrapper: ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client: qc }, children),
  };
}

describe('useWeek', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns 7 days with sessions mapped to correct slots', async () => {
    const sessions = [
      { id: 's1', scheduled_date: '2026-04-14', status: 'scheduled', day_name: 'Push', day_number: 1, week_number: 1 },
      { id: 's2', scheduled_date: '2026-04-16', status: 'completed', day_name: 'Pull', day_number: 2, week_number: 1 },
    ];
    setupSelectChain(sessions);

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useWeek('user-1', new Date('2026-04-13')), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data!.days).toHaveLength(7);
    expect(result.current.data!.days[0].session).toBeNull();
    expect(result.current.data!.days[1].session?.id).toBe('s1');
    expect(result.current.data!.days[3].session?.id).toBe('s2');
    expect(result.current.data!.days[2].session).toBeNull();
    expect(result.current.data!.days[4].session).toBeNull();
    expect(result.current.data!.days[5].session).toBeNull();
    expect(result.current.data!.days[6].session).toBeNull();
  });

  it('is disabled when userId is undefined', () => {
    setupSelectChain([]);
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useWeek(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useRescheduleSession', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls rpc with correct params on mutate', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    const { qc, wrapper } = createWrapper();

    qc.setQueryData(['week', 'user-1', '2026-04-13'], { days: [] });
    qc.setQueryData(['dashboard', 'today', 'user-1'], {});

    const { result } = renderHook(() => useRescheduleSession(), { wrapper });

    result.current.mutate({ sessionId: 's1', newDate: '2026-04-15' });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockRpc).toHaveBeenCalledWith('reschedule_session', {
      p_session_id: 's1',
      p_new_date: '2026-04-15',
    });
  });

  it('surfaces error message on RPC failure', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'cannot reschedule completed session' } });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useRescheduleSession(), { wrapper });

    result.current.mutate({ sessionId: 's1', newDate: '2026-04-15' });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toContain('cannot reschedule completed session');
  });
});
