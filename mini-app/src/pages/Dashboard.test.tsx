import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Mock the hooks and supabase auth — test the Dashboard component in isolation
vi.mock('@/features/dashboard/useToday');
vi.mock('@/features/dashboard/useStreak');
vi.mock('@/components/WeekCalendar', () => ({
  default: ({ userId }: { userId: string }) => <div data-testid="week-calendar" />,
}));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: {
          user: { id: 'user-1', user_metadata: { first_name: 'Pablo' } },
        },
        error: null,
      }),
    },
  },
}));

import Dashboard from './Dashboard';
import { useToday } from '@/features/dashboard/useToday';
import { useStreak } from '@/features/dashboard/useStreak';

const mockUseToday = vi.mocked(useToday);
const mockUseStreak = vi.mocked(useStreak);

// Minimal stub for QueryResult-shaped return value
function todayResult(data: object | null, isLoading = false) {
  return {
    data,
    isLoading,
    isError: false,
    error: null,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useToday>;
}

function streakResult(streak: number) {
  return {
    data: streak,
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof useStreak>;
}

function wrapper(children: React.ReactNode) {
  return <MemoryRouter>{children}</MemoryRouter>;
}

const activeProgram = {
  id: 'prog-1',
  program_name: 'Push Pull Legs',
  weeks_duration: 8,
  current_week: 2,
  status: 'active',
};

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseStreak.mockReturnValue(streakResult(5));
  });

  it('renders "START ▶" button when a session is scheduled', async () => {
    mockUseToday.mockReturnValue(
      todayResult({
        state: 'scheduled',
        session: { id: 'sess-1', day_name: 'Push', day_number: 3, week_number: 2, status: 'scheduled' },
        exerciseCount: 5,
        program: activeProgram,
      })
    );

    render(wrapper(<Dashboard />));

    expect(await screen.findByRole('button', { name: /START/ })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Day\s*3\s*:\s*Push/ })
    ).toBeInTheDocument();
    expect(
      screen.getByText((_, node) =>
        (node?.textContent ?? '').replace(/\s+/g, ' ').trim() === '5 exercises'
      )
    ).toBeInTheDocument();
  });

  it('renders "RESUME" button when a session is in_progress', async () => {
    mockUseToday.mockReturnValue(
      todayResult({
        state: 'in_progress',
        session: { id: 'sess-2', day_name: 'Pull', day_number: 4, week_number: 2, status: 'in_progress' },
        exerciseCount: 6,
        program: activeProgram,
      })
    );

    render(wrapper(<Dashboard />));

    expect(await screen.findByRole('button', { name: /RESUME/ })).toBeInTheDocument();
  });

  it('renders "Rest day" when no session today but program exists', async () => {
    mockUseToday.mockReturnValue(
      todayResult({
        state: 'rest',
        nextDay: 'Legs',
        program: activeProgram,
      })
    );

    render(wrapper(<Dashboard />));

    expect(
      await screen.findByRole('heading', { name: /Rest day/ })
    ).toBeInTheDocument();
    expect(screen.getByText(/Next: tomorrow — Legs/)).toBeInTheDocument();
  });

  it('renders "Building your program…" when program status is generating', async () => {
    mockUseToday.mockReturnValue(todayResult({ state: 'generating' }));

    render(wrapper(<Dashboard />));

    expect(await screen.findByText('Building your program…')).toBeInTheDocument();
    expect(screen.getByText('This usually takes about 30 seconds')).toBeInTheDocument();
  });

  it('renders "Your program is ready" when program status is ready', async () => {
    mockUseToday.mockReturnValue(
      todayResult({
        state: 'ready',
        program: {
          id: 'prog-3',
          program_name: 'Ready Program',
          weeks_duration: 12,
          current_week: 1,
          status: 'ready',
        },
      })
    );

    render(wrapper(<Dashboard />));

    expect(await screen.findByText('Your program is ready')).toBeInTheDocument();
  });
});
