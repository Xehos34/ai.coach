import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const { mockRpc } = vi.hoisted(() => {
  const mockRpc = vi.fn();
  return { mockRpc };
});

vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: mockRpc },
}));

import { useDashboardSummary } from './useDashboardSummary';
import { useMuscleWork } from './useMuscleWork';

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

const summaryPayload = {
  stat_tiles: { workouts_count: 4, total_volume_kg: 52000, new_prs_count: 2 },
  volume_bars: [
    { day: '2026-04-14', volume_kg: 8200 },
    { day: '2026-04-15', volume_kg: 11400 },
    { day: '2026-04-16', volume_kg: 9800 },
    { day: '2026-04-17', volume_kg: 0 },
    { day: '2026-04-18', volume_kg: 0 },
    { day: '2026-04-19', volume_kg: 0 },
    { day: '2026-04-20', volume_kg: 0 },
  ],
  heatmap: Array.from({ length: 28 }, (_, i) => ({
    day: `2026-03-${String(24 + (i % 7)).padStart(2, '0')}`,
    has_session: i % 3 === 0,
  })),
};

const musclePayload = [
  { muscle: 'Chest', volume_kg: 12000, sessions: 2, rank: 1 },
  { muscle: 'Quads', volume_kg: 10000, sessions: 1, rank: 2 },
  { muscle: 'Shoulders', volume_kg: 8000, sessions: 2, rank: 3 },
];

describe('useDashboardSummary', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls get_dashboard_summary RPC and returns transformed data', async () => {
    mockRpc.mockResolvedValue({ data: summaryPayload, error: null });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useDashboardSummary('user-1'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockRpc).toHaveBeenCalledWith('get_dashboard_summary', expect.objectContaining({
      p_user_id: 'user-1',
    }));

    expect(result.current.data!.statTiles.workoutsCount).toBe(4);
    expect(result.current.data!.statTiles.totalVolumeKg).toBe(52000);
    expect(result.current.data!.statTiles.newPrsCount).toBe(2);
    expect(result.current.data!.volumeBars).toHaveLength(7);
    expect(result.current.data!.heatmap).toHaveLength(28);
  });

  it('is disabled when userId is undefined', () => {
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useDashboardSummary(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useMuscleWork', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls get_muscle_work_7d RPC and returns data', async () => {
    mockRpc.mockResolvedValue({ data: musclePayload, error: null });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useMuscleWork('user-1'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockRpc).toHaveBeenCalledWith('get_muscle_work_7d', { p_user_id: 'user-1' });
    expect(result.current.data).toHaveLength(3);
    expect(result.current.data![0].muscle).toBe('Chest');
  });

  it('is disabled when userId is undefined', () => {
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useMuscleWork(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
