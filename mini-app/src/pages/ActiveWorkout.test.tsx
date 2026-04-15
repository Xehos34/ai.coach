import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Supabase mock (needed for Realtime channel in ActiveWorkout) ──────────────
vi.mock('@/lib/supabase', () => ({
  supabase: {
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
    })),
    removeChannel: vi.fn(),
  },
}));

// ── useUserId mock ──────────────────────────────────────────────────────────
vi.mock('@/lib/useUserId', () => ({ useUserId: () => '123' }));

// ── Telegram SDK mock (v2 API: direct functions + namespaces) ────────────────
// Factory is fully self-contained (no outer variable refs) — mocks stored on module
vi.mock('@telegram-apps/sdk-react', () => {
  const _disable = Object.assign(vi.fn(), { isAvailable: () => true });
  const _enable = Object.assign(vi.fn(), { isAvailable: () => true });
  const _impact = Object.assign(vi.fn(), { isAvailable: () => true });
  const _notify = Object.assign(vi.fn(), { isAvailable: () => true });
  return {
    disableVerticalSwipes: _disable,
    enableVerticalSwipes: _enable,
    hapticFeedback: { impactOccurred: _impact, notificationOccurred: _notify },
    useLaunchParams: () => ({ initData: { user: { id: 123 } } }),
    _sdkMocks: { _disable, _enable, _impact, _notify },
  };
});

import * as TgSdk from '@telegram-apps/sdk-react';

// Typed accessors for the SDK mocks
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getSdkMocks() { return (TgSdk as any)._sdkMocks as { _disable: ReturnType<typeof vi.fn>; _enable: ReturnType<typeof vi.fn>; _impact: ReturnType<typeof vi.fn>; _notify: ReturnType<typeof vi.fn>; }; }

// Convenience aliases populated in beforeEach
let mockDisableVerticalSwipes: ReturnType<typeof vi.fn>;
let mockEnableVerticalSwipes: ReturnType<typeof vi.fn>;
let mockImpactOccurred: ReturnType<typeof vi.fn>;
let mockNotificationOccurred: ReturnType<typeof vi.fn>;

// ── Feature hook mocks ────────────────────────────────────────────────────────
const mockLogSetMutate = vi.fn();
const mockFinishMutate = vi.fn();

// Build a minimal fixture session
function makeSession(overrides = {}) {
  return {
    id: 'sess-1',
    started_at: new Date(Date.now() - 5 * 60_000).toISOString(),
    workout_exercises: [
      {
        id: 'we-1',
        order_in_session: 1,
        target_sets: 3,
        target_reps_min: 8,
        target_reps_max: 10,
        target_weight_kg: 100,
        rest_seconds: 90,
        exercise: {
          id: 'ex-1',
          name: 'Bench Press',
          video_url: null,
          form_cues: ['Keep back flat', 'Grip shoulder-width'],
          muscle_group_primary: 'chest',
        },
        workout_sets: [],
      },
      {
        id: 'we-2',
        order_in_session: 2,
        target_sets: 3,
        target_reps_min: 8,
        target_reps_max: 10,
        target_weight_kg: 80,
        rest_seconds: 90,
        exercise: {
          id: 'ex-2',
          name: 'Incline Press',
          video_url: null,
          form_cues: ['Control the descent'],
          muscle_group_primary: 'chest',
        },
        workout_sets: [],
      },
    ],
    ...overrides,
  };
}

vi.mock('@/features/session/useSession', () => ({
  useSession: vi.fn(() => ({
    data: makeSession(),
    isLoading: false,
    isSuccess: true,
    isError: false,
    refetch: vi.fn(),
  })),
}));

vi.mock('@/features/session/useLogSet', () => ({
  useLogSet: vi.fn(() => ({
    mutate: mockLogSetMutate,
    isPending: false,
  })),
}));

vi.mock('@/features/session/useAutoProgression', () => ({
  useAutoProgression: vi.fn(() => ({
    data: { recommended_kg: 102.5, rule_applied: 'avg_rpe_le_7_plus_2_5', source: 'progression', last_3_rpes: [6, 6, 6] },
    isLoading: false,
  })),
}));

vi.mock('@/features/session/useRestTimer', () => ({
  useRestTimer: vi.fn(() => ({
    timer: null,
    remainingSeconds: 0,
    skip: { mutate: vi.fn(), isPending: false },
    extend: { mutate: vi.fn(), isPending: false },
    isLoading: false,
  })),
}));

vi.mock('@/features/session/useFinishSession', () => ({
  useFinishSession: vi.fn(() => ({
    mutate: mockFinishMutate,
    isPending: false,
  })),
}));

import ActiveWorkout from './ActiveWorkout';
import { useRestTimer } from '@/features/session/useRestTimer';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    createElement(
      QueryClientProvider,
      { client: qc },
      createElement(
        MemoryRouter,
        { initialEntries: ['/workout/sess-1'] },
        createElement(Routes, null,
          createElement(Route, { path: '/workout/:sessionId', element: children })
        )
      )
    );
}

function renderPage() {
  return render(
    createElement(ActiveWorkout),
    { wrapper: makeWrapper() }
  );
}

describe('ActiveWorkout page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Assign SDK mock aliases from the self-contained factory
    const m = getSdkMocks();
    mockDisableVerticalSwipes = m._disable;
    mockEnableVerticalSwipes = m._enable;
    mockImpactOccurred = m._impact;
    mockNotificationOccurred = m._notify;
    // Restore isAvailable after clearAllMocks (clearAllMocks clears implementations)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (mockDisableVerticalSwipes as any).isAvailable = () => true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (mockEnableVerticalSwipes as any).isAvailable = () => true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (mockImpactOccurred as any).isAvailable = () => true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (mockNotificationOccurred as any).isAvailable = () => true;
    // Restore default mock implementations after clearAllMocks
    vi.mocked(useRestTimer).mockReturnValue({
      timer: null,
      remainingSeconds: 0,
      skip: { mutate: vi.fn(), isPending: false },
      extend: { mutate: vi.fn(), isPending: false },
      isLoading: false,
    } as never);
  });

  it('Test 1 (renders current exercise): shows "Exercise 1 / 2" header and first exercise name', () => {
    renderPage();
    expect(
      screen.getByText((_, node) =>
        (node?.textContent ?? '').replace(/\s+/g, ' ').trim() === 'Exercise 1 / 2'
      )
    ).toBeInTheDocument();
    expect(screen.getByText('Bench Press')).toBeInTheDocument();
  });

  it('Test 2 (weight pre-fill): WeightStepper shows recommended_kg from useAutoProgression', () => {
    renderPage();
    // The weight display should show 102.5
    const weightDisplay = screen.getByLabelText('weight-kg');
    expect(weightDisplay.textContent).toBe('102.5');
  });

  it('Test 3 (set logging flow): tapping RPE button 8 calls useLogSet.mutate with correct shape', () => {
    renderPage();
    const rpeBtn = screen.getByRole('button', { name: '8' });
    fireEvent.click(rpeBtn);
    expect(mockLogSetMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 'sess-1',
        workoutExerciseId: 'we-1',
        userId: '123',
        rpe: 8,
      }),
      expect.anything()
    );
  });

  it('Test 4 (rest sheet opens): RestTimerSheet renders when timer has active data', () => {
    const futureExpiry = new Date(Date.now() + 90_000).toISOString();
    vi.mocked(useRestTimer).mockReturnValue({
      timer: { id: 't1', expires_at: futureExpiry, rest_seconds: 90 },
      remainingSeconds: 90,
      skip: { mutate: vi.fn(), isPending: false },
      extend: { mutate: vi.fn(), isPending: false },
      isLoading: false,
    } as never);

    renderPage();
    // RestTimerSheet should render "1:30 remaining"
    expect(screen.getByText('1:30 remaining')).toBeInTheDocument();
  });

  it('Test 5 (finish button guard): tapping "Finish workout" opens dialog, does NOT call finishSession.mutate', () => {
    renderPage();
    const finishBtn = screen.getByRole('button', { name: 'Finish workout' });
    fireEvent.click(finishBtn);
    // Dialog should appear with confirm button
    expect(screen.getByRole('button', { name: 'Finish' })).toBeInTheDocument();
    // finalize mutation must NOT have been called yet
    expect(mockFinishMutate).not.toHaveBeenCalled();
  });

  it('Test 6 (finish confirm): tapping "Finish" inside dialog calls useFinishSession.mutate with sessionId', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Finish workout' }));
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(mockFinishMutate).toHaveBeenCalledWith(
      'sess-1',
      expect.anything()
    );
  });

  it('Test 7 (disableVerticalSwipes): called on mount, enableVerticalSwipes on unmount', () => {
    const { unmount } = renderPage();
    expect(mockDisableVerticalSwipes).toHaveBeenCalledTimes(1);
    expect(mockEnableVerticalSwipes).not.toHaveBeenCalled();
    unmount();
    expect(mockEnableVerticalSwipes).toHaveBeenCalledTimes(1);
  });
});
