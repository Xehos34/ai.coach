import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const { mockFrom, mockSelect, mockEq, mockOrder, mockLimit } = vi.hoisted(() => {
  const mockLimit = vi.fn();
  const mockOrder = vi.fn(() => ({ limit: mockLimit }));
  const mockEq = vi.fn(() => ({ order: mockOrder }));
  const mockSelect = vi.fn(() => ({ eq: mockEq }));
  const mockFrom = vi.fn(() => ({ select: mockSelect }));
  return { mockFrom, mockSelect, mockEq, mockOrder, mockLimit };
});

vi.mock('@/lib/supabase', () => ({
  supabase: { from: mockFrom },
}));

import { usePersonalRecords } from './usePersonalRecords';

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

describe('usePersonalRecords', () => {
  beforeEach(() => vi.clearAllMocks());

  it('deduplicates per exercise and returns all uniques sorted by 1RM desc', async () => {
    const rows = [
      { id: 'b1', exercise_id: 'e1', one_rep_max_kg: 107.5, source_weight_kg: 100, source_reps: 8, benchmark_date: '2026-04-16', exercises: { id: 'e1', name: 'Bench Press', muscle_group_primary: 'Chest' } },
      { id: 'b2', exercise_id: 'e1', one_rep_max_kg: 100, source_weight_kg: 95, source_reps: 8, benchmark_date: '2026-04-10', exercises: { id: 'e1', name: 'Bench Press', muscle_group_primary: 'Chest' } },
      { id: 'b3', exercise_id: 'e2', one_rep_max_kg: 180, source_weight_kg: 170, source_reps: 3, benchmark_date: '2026-03-28', exercises: { id: 'e2', name: 'Deadlift', muscle_group_primary: 'Back' } },
      { id: 'b4', exercise_id: 'e3', one_rep_max_kg: 145, source_weight_kg: 140, source_reps: 5, benchmark_date: '2026-04-14', exercises: { id: 'e3', name: 'Squat', muscle_group_primary: 'Quads' } },
      { id: 'b5', exercise_id: 'e4', one_rep_max_kg: 67.5, source_weight_kg: 60, source_reps: 6, benchmark_date: '2026-03-20', exercises: { id: 'e4', name: 'OHP', muscle_group_primary: 'Shoulders' } },
      { id: 'b6', exercise_id: 'e5', one_rep_max_kg: 50, source_weight_kg: 45, source_reps: 10, benchmark_date: '2026-04-01', exercises: { id: 'e5', name: 'Curl', muscle_group_primary: 'Arms' } },
    ];

    mockLimit.mockResolvedValue({ data: rows, error: null });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => usePersonalRecords('user-1'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const records = result.current.data!;
    // 5 unique exercises (b1+b2 dedup to one), sorted by 1RM desc
    expect(records).toHaveLength(5);
    expect(records[0].exerciseName).toBe('Deadlift');
    expect(records[1].exerciseName).toBe('Squat');
    expect(records[2].exerciseName).toBe('Bench Press');
    expect(records[3].exerciseName).toBe('OHP');
    expect(records[4].exerciseName).toBe('Curl');

    // b1 is this week (2026-04-16 is a Wednesday, week starts Mon 2026-04-13)
    expect(records[2].isNew).toBe(true);
    // b4 is also this week (Apr 14)
    expect(records[1].isNew).toBe(true);
    // b3 is from March — not new
    expect(records[0].isNew).toBe(false);
  });

  it('is disabled when userId is undefined', () => {
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => usePersonalRecords(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
