import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// vi.mock is hoisted — factory must be self-contained with no outer variable refs
vi.mock('@/lib/supabase', () => {
  const mkMaybeSingle = vi.fn();
  const mkIsSkipped = vi.fn(() => ({ maybeSingle: mkMaybeSingle }));
  const mkIsNotified = vi.fn(() => ({ is: mkIsSkipped }));
  const mkSelectEq = vi.fn(() => ({ is: mkIsNotified }));
  const mkSelect = vi.fn(() => ({ eq: mkSelectEq }));

  const mkUpdateEq = vi.fn(() => Promise.resolve({ data: null, error: null }));
  const mkUpdate = vi.fn(() => ({ eq: mkUpdateEq }));

  const mockFrom = vi.fn((_table: string) => ({
    select: mkSelect,
    update: mkUpdate,
  }));

  return {
    supabase: {
      from: mockFrom,
      _mocks: { mockFrom, mkSelect, mkSelectEq, mkIsNotified, mkIsSkipped, mkMaybeSingle, mkUpdate, mkUpdateEq },
    },
  };
});

import { supabase } from '@/lib/supabase';
import { useRestTimer } from './useRestTimer';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getMocks() { return (supabase as any)._mocks; }

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    qc,
    wrapper: ({ children }: { children: React.ReactNode }) =>
      createElement(QueryClientProvider, { client: qc }, children),
  };
}

describe('useRestTimer', () => {
  beforeEach(() => {
    const m = getMocks();
    Object.values(m).forEach((fn: unknown) => {
      if (typeof fn === 'function' && 'mockClear' in (fn as object)) {
        (fn as ReturnType<typeof vi.fn>).mockClear();
      }
    });
    // Re-wire chain
    m.mkIsSkipped.mockReturnValue({ maybeSingle: m.mkMaybeSingle });
    m.mkIsNotified.mockReturnValue({ is: m.mkIsSkipped });
    m.mkSelectEq.mockReturnValue({ is: m.mkIsNotified });
    m.mkSelect.mockReturnValue({ eq: m.mkSelectEq });
    m.mkUpdateEq.mockResolvedValue({ data: null, error: null });
    m.mkUpdate.mockReturnValue({ eq: m.mkUpdateEq });
  });

  it('Test 1: remainingSeconds computed from expires_at - now, clamped at 0', async () => {
    const m = getMocks();
    // expires_at in the past => remainingSeconds should be 0
    const pastExpiry = new Date(Date.now() - 5000).toISOString();
    m.mkMaybeSingle.mockResolvedValueOnce({
      data: { id: 't1', expires_at: pastExpiry, rest_seconds: 90 },
      error: null,
    });

    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useRestTimer('user-1'), { wrapper });
    await waitFor(() => !result.current.isLoading, { timeout: 5000 });
    expect(result.current.remainingSeconds).toBe(0);
  });

  it('Test 2: skip() calls rest_timers update with skipped_at ISO-8601 timestamp (not boolean skipped)', async () => {
    const m = getMocks();
    const futureExpiry = new Date(Date.now() + 90_000).toISOString();
    m.mkMaybeSingle.mockResolvedValueOnce({
      data: { id: 't1', expires_at: futureExpiry },
      error: null,
    });

    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useRestTimer('user-1'), { wrapper });
    await waitFor(() => !result.current.isLoading, { timeout: 5000 });

    // Reset mocks for the skip call
    m.mkMaybeSingle.mockResolvedValue({ data: null, error: null });

    act(() => { result.current.skip.mutate('t1'); });
    await waitFor(() => !result.current.skip.isPending, { timeout: 5000 });

    expect(m.mkUpdate).toHaveBeenCalled();
    const updateArg = m.mkUpdate.mock.calls[0][0];
    expect(updateArg).toHaveProperty('skipped_at');
    expect(updateArg).not.toHaveProperty('skipped');
    // Must be ISO-8601
    expect(updateArg.skipped_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('Test 3: extend(30) calls update with expires_at = currentExpiresAt + 30s', async () => {
    const m = getMocks();
    const futureExpiry = new Date(Date.now() + 60_000).toISOString();
    m.mkMaybeSingle.mockResolvedValueOnce({
      data: { id: 't1', expires_at: futureExpiry },
      error: null,
    });

    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useRestTimer('user-1'), { wrapper });
    await waitFor(() => !result.current.isLoading, { timeout: 5000 });

    m.mkMaybeSingle.mockResolvedValue({ data: null, error: null });

    act(() => {
      result.current.extend.mutate({
        timerId: 't1',
        seconds: 30,
        currentExpiresAt: futureExpiry,
      });
    });
    await waitFor(() => !result.current.extend.isPending, { timeout: 5000 });

    expect(m.mkUpdate).toHaveBeenCalled();
    const updateArg = m.mkUpdate.mock.calls[0][0];
    expect(updateArg).toHaveProperty('expires_at');
    const newExpiry = new Date(updateArg.expires_at).getTime();
    const expected = new Date(futureExpiry).getTime() + 30_000;
    expect(Math.abs(newExpiry - expected)).toBeLessThan(100);
  });
});
