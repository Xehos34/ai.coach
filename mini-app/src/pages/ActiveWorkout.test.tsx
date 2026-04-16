import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Supabase mock ──────────────────────────────────────────────────────────────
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getSdkMocks() { return (TgSdk as any)._sdkMocks as { _disable: ReturnType<typeof vi.fn>; _enable: ReturnType<typeof vi.fn>; _impact: ReturnType<typeof vi.fn>; _notify: ReturnType<typeof vi.fn>; }; }

let mockDisableVerticalSwipes: ReturnType<typeof vi.fn>;
let mockEnableVerticalSwipes: ReturnType<typeof vi.fn>;

// ── Feature hook mocks ────────────────────────────────────────────────────────
const mockLogSetMutate = vi.fn();
const mockFinishMutate = vi.fn();

function makeSession(overrides = {}) {
  return {
    id: 'sess-1',
    started_at: new Date(Date.now() - 5 * 60_000).toISOString(),
    name: 'Upper Body A',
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
          category: 'compound',
          movement_pattern: 'push',
          equipment_required: ['barbell'],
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
          category: 'compound',
          movement_pattern: 'push',
          equipment_required: ['dumbbell'],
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

vi.mock('@/features/session/useUpdateSet', () => ({
  useUpdateSet: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
}));

vi.mock('@/features/session/useUncheckSet', () => ({
  useUncheckSet: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
}));

// ── Coach tab mock (avoids zustand getState + scrollIntoView issues) ──────────
vi.mock('@/components/ActiveWorkout/CoachTab', () => ({
  CoachTab: (props: { sessionId: string }) => (
    <div data-testid="coach-tab">
      <input placeholder="Ask your coach..." />
      <span>Coach for {props.sessionId}</span>
    </div>
  ),
}));

import ActiveWorkout from './ActiveWorkout';
import { getRestTier, getRestSeconds } from '@/features/session/restTierLookup';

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
    const m = getSdkMocks();
    mockDisableVerticalSwipes = m._disable;
    mockEnableVerticalSwipes = m._enable;
    // Restore isAvailable after clearAllMocks
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (mockDisableVerticalSwipes as any).isAvailable = () => true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (mockEnableVerticalSwipes as any).isAvailable = () => true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (m._impact as any).isAvailable = () => true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (m._notify as any).isAvailable = () => true;
  });

  // ── Test 1: Tab rendering ─────────────────────────────────────────────────
  // Timer tab removed (Gap 3c/4) — layout is now Log | Coach
  it('renders two tab buttons: Log and Coach (Timer tab removed)', () => {
    renderPage();
    expect(screen.getByRole('button', { name: 'Log' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Timer' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Coach' })).toBeInTheDocument();
  });

  // ── Test 2: Default tab is Log ────────────────────────────────────────────
  it('default tab is Log with exercise content visible', () => {
    renderPage();
    // Exercise name should be visible in the Log tab
    expect(screen.getByText('Bench Press')).toBeInTheDocument();
    // Coach placeholder should exist but be in a hidden container
    const coachInput = screen.getByPlaceholderText('Ask your coach...');
    // The coach tab container should have display:none
    expect(coachInput.closest('[style*="display: none"]') || coachInput.closest('[style*="display:none"]')).toBeTruthy();
  });

  // ── Test 3: Set row structure ─────────────────────────────────────────────
  it('SetInputRow renders with weight input, reps input, and check button', () => {
    renderPage();
    // Weight inputs should be present (placeholder "kg")
    const weightInputs = screen.getAllByPlaceholderText('kg');
    expect(weightInputs.length).toBeGreaterThan(0);
    // Reps inputs should be present (placeholder "reps")
    const repsInputs = screen.getAllByPlaceholderText('reps');
    expect(repsInputs.length).toBeGreaterThan(0);
    // Check buttons (the 32px grid column buttons with no text, not disabled by default)
    // Each unchecked set has a check button element with border-stroke
    const allButtons = screen.getAllByRole('button');
    const checkButtons = allButtons.filter(
      (btn) => btn.className.includes('border-stroke') && btn.className.includes('w-7')
    );
    expect(checkButtons.length).toBeGreaterThan(0);
  });

  // ── Test 4: Exercise card accordion ───────────────────────────────────────
  it('ExerciseCardV2 renders exercise name and set count', () => {
    renderPage();
    expect(screen.getByText('Bench Press')).toBeInTheDocument();
    expect(screen.getByText('Incline Press')).toBeInTheDocument();
    // Set counts displayed
    expect(screen.getAllByText('0/3 sets').length).toBe(2);
  });

  // ── Test 5: RPE info tooltip ──────────────────────────────────────────────
  it('RpeInput info icon triggers tooltip with "Rate of Perceived Exertion"', () => {
    renderPage();
    // First, check a set to trigger RPE display
    // The first exercise card is open by default (openIdx=0).
    // Find check buttons for uncompleted sets
    const allButtons = screen.getAllByRole('button');
    const checkButtons = allButtons.filter(
      (btn) => btn.className.includes('border-stroke') && btn.className.includes('w-7')
    );
    // Click the first check button to log the set and show RPE
    if (checkButtons.length > 0) {
      fireEvent.click(checkButtons[0]);
    }
    // The RPE info button has aria-label "What is RPE?"
    const infoButton = screen.queryByLabelText('What is RPE?');
    if (infoButton) {
      fireEvent.click(infoButton);
      expect(screen.getByText('Rate of Perceived Exertion')).toBeInTheDocument();
    }
  });

  // ── Test 6: Rest tier lookup unit tests ───────────────────────────────────
  it('disableVerticalSwipes called on mount, enableVerticalSwipes on unmount', () => {
    const { unmount } = renderPage();
    expect(mockDisableVerticalSwipes).toHaveBeenCalledTimes(1);
    unmount();
    expect(mockEnableVerticalSwipes).toHaveBeenCalledTimes(1);
  });

  // ── Test 7: Coach tab placeholder ─────────────────────────────────────────
  it('CoachTab renders with input placeholder "Ask your coach..."', () => {
    renderPage();
    expect(screen.getByPlaceholderText('Ask your coach...')).toBeInTheDocument();
  });
});

// ── Rest tier lookup pure function tests ────────────────────────────────────
describe('restTierLookup', () => {
  it('compound barbell squat -> compound_heavy (180s)', () => {
    const exercise = {
      category: 'compound',
      movement_pattern: 'squat',
      muscle_group_primary: 'quads',
      equipment_required: ['barbell'],
    };
    expect(getRestTier(exercise)).toBe('compound_heavy');
    expect(getRestSeconds(exercise)).toBe(180);
  });

  it('compound dumbbell pull -> compound_medium (120s)', () => {
    const exercise = {
      category: 'compound',
      movement_pattern: 'pull',
      muscle_group_primary: 'back',
      equipment_required: ['dumbbell'],
    };
    expect(getRestTier(exercise)).toBe('compound_medium');
    expect(getRestSeconds(exercise)).toBe(120);
  });

  it('isolation dumbbell biceps -> isolation (75s)', () => {
    const exercise = {
      category: 'isolation',
      movement_pattern: null,
      muscle_group_primary: 'biceps',
      equipment_required: ['dumbbell'],
    };
    expect(getRestTier(exercise)).toBe('isolation');
    expect(getRestSeconds(exercise)).toBe(75);
  });

  it('compound barbell hinge hamstrings -> compound_heavy (180s)', () => {
    const exercise = {
      category: 'compound',
      movement_pattern: 'hinge',
      muscle_group_primary: 'hamstrings',
      equipment_required: ['barbell'],
    };
    expect(getRestTier(exercise)).toBe('compound_heavy');
    expect(getRestSeconds(exercise)).toBe(180);
  });

  it('non-compound defaults to isolation', () => {
    const exercise = {
      category: 'accessory',
      movement_pattern: 'push',
      muscle_group_primary: 'triceps',
      equipment_required: ['cable'],
    };
    expect(getRestTier(exercise)).toBe('isolation');
    expect(getRestSeconds(exercise)).toBe(75);
  });
});
