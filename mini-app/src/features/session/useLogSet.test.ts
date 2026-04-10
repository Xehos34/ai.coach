import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// vi.mock is hoisted — factory must be self-contained with no outer variable refs
vi.mock('@/lib/supabase', () => {
  const mkSingle = vi.fn();
  const mkSelect = vi.fn(() => ({ single: mkSingle }));
  const mkSetInsert = vi.fn(() => ({ select: mkSelect }));

  const mkTimerSingle = vi.fn();
  const mkTimerSelect = vi.fn(() => ({ single: mkTimerSingle }));
  const mkTimerInsert = vi.fn(() => ({ select: mkTimerSelect }));

  const mkTimerUpdateIsIs = vi.fn(() => Promise.resolve({ data: null, error: null }));
  const mkTimerUpdateIs = vi.fn(() => ({ is: mkTimerUpdateIsIs }));
  const mkTimerUpdateEq = vi.fn(() => ({ is: mkTimerUpdateIs }));
  const mkTimerUpdate = vi.fn(() => ({ eq: mkTimerUpdateEq }));

  const mockFrom = vi.fn((table: string) => {
    if (table === 'workout_sets') return { insert: mkSetInsert };
    if (table === 'rest_timers') return { insert: mkTimerInsert, update: mkTimerUpdate };
    return {};
  });

  return {
    supabase: {
      from: mockFrom,
      _mocks: {
        mockFrom,
        mkSetInsert, mkSelect, mkSingle,
        mkTimerInsert, mkTimerSelect, mkTimerSingle,
        mkTimerUpdate, mkTimerUpdateEq, mkTimerUpdateIs, mkTimerUpdateIsIs,
      },
    },
  };
});

import { supabase } from '@/lib/supabase';
import { useLogSet } from './useLogSet';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getMocks() { return (supabase as any)._mocks; }

const baseInput = {
  sessionId: 'sess-1',
  workoutExerciseId: 'we-1',
  userId: 'user-1',
  setNumber: 1,
  weightKg: 100,
  reps: 8,
  rpe: 8,
  restSeconds: 90,
};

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

describe('useLogSet', () => {
  beforeEach(() => {
    const m = getMocks();
    Object.values(m).forEach((fn: unknown) => {
      if (typeof fn === 'function' && 'mockClear' in (fn as object)) {
        (fn as ReturnType<typeof vi.fn>).mockClear();
      }
    });
    // Re-wire defaults
    m.mkSingle.mockResolvedValue({ data: null, error: null });
    m.mkTimerSingle.mockResolvedValue({ data: { id: 'timer-1' }, error: null });
    m.mkTimerUpdateIsIs.mockResolvedValue({ data: null, error: null });
  });

  it('Test 1 (happy path): inserts into workout_sets with user_id, set_type working, completed true, skipped false', async () => {
    const m = getMocks();
    m.mkSingle.mockResolvedValueOnce({ data: { id: 'set-1' }, error: null });

    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useLogSet(), { wrapper });

    act(() => { result.current.mutate(baseInput); });
    await waitFor(() => !result.current.isPending, { timeout: 5000 });

    const insertCall = m.mkSetInsert.mock.calls[0][0];
    expect(insertCall).toMatchObject({
      user_id: 'user-1',
      set_type: 'working',
      completed: true,
      skipped: false,
    });
    expect(insertCall).toHaveProperty('user_id');
  });

  it('Test 2 (optimistic update): onMutate pushes temp row into cache before insert resolves', async () => {
    const m = getMocks();
    let resolveInsert!: (v: unknown) => void;
    m.mkSingle.mockReturnValueOnce(new Promise((r) => { resolveInsert = r; }));

    const { qc, wrapper } = makeWrapper();
    qc.setQueryData(['session', 'sess-1'], {
      id: 'sess-1',
      workout_exercises: [{ id: 'we-1', workout_sets: [] }],
    });

    const { result } = renderHook(() => useLogSet(), { wrapper });

    act(() => { result.current.mutate(baseInput); });

    await waitFor(() => {
      const cached = qc.getQueryData(['session', 'sess-1']) as { workout_exercises: { workout_sets: unknown[] }[] };
      return cached?.workout_exercises?.[0]?.workout_sets?.length > 0;
    });

    const cached = qc.getQueryData(['session', 'sess-1']) as { workout_exercises: { workout_sets: { id: string }[] }[] };
    expect(cached.workout_exercises[0].workout_sets.length).toBe(1);
    expect(cached.workout_exercises[0].workout_sets[0].id).toMatch(/^optimistic-/);

    resolveInsert({ data: { id: 'real-set-1' }, error: null });
  });

  it('Test 3 (rollback on error): rolls back cache on insert error', async () => {
    const m = getMocks();
    m.mkSingle.mockResolvedValueOnce({ data: null, error: { message: 'insert failed' } });

    const { qc, wrapper } = makeWrapper();
    qc.setQueryData(['session', 'sess-1'], {
      id: 'sess-1',
      workout_exercises: [{ id: 'we-1', workout_sets: [] }],
    });

    const { result } = renderHook(() => useLogSet(), { wrapper });

    act(() => { result.current.mutate(baseInput); });
    await waitFor(() => result.current.isError || result.current.isIdle, { timeout: 5000 });

    const cached = qc.getQueryData(['session', 'sess-1']) as { workout_exercises: { workout_sets: unknown[] }[] };
    expect(cached.workout_exercises[0].workout_sets.length).toBe(0);
  });

  it('Test 4 (rest timer row): on success inserts into rest_timers with expires_at from now + rest_seconds', async () => {
    const m = getMocks();
    m.mkSingle.mockResolvedValueOnce({ data: { id: 'set-1' }, error: null });

    const before = Date.now();
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useLogSet(), { wrapper });

    act(() => { result.current.mutate(baseInput); });
    await waitFor(() => !result.current.isPending, { timeout: 5000 });

    expect(m.mkTimerInsert).toHaveBeenCalled();
    const timerInsertCall = m.mkTimerInsert.mock.calls[0][0];
    expect(timerInsertCall).toHaveProperty('expires_at');
    const expiresAt = new Date(timerInsertCall.expires_at).getTime();
    expect(expiresAt).toBeGreaterThanOrEqual(before + 90_000 - 200);
    expect(expiresAt).toBeLessThanOrEqual(Date.now() + 90_000 + 200);
    expect(timerInsertCall.rest_seconds).toBe(90);
  });
});
