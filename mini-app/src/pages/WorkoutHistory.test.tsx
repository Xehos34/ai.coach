import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { createElement } from 'react';

vi.mock('@telegram-apps/sdk-react', () => ({
  useLaunchParams: () => ({
    initData: { user: { id: 123456 } },
  }),
}));

vi.mock('@/features/history/useHistory', () => ({
  useHistory: vi.fn(),
}));

vi.mock('@/features/history/usePRs', () => ({
  usePRs: vi.fn(),
}));

import { useHistory } from '@/features/history/useHistory';
import { usePRs } from '@/features/history/usePRs';
import WorkoutHistory from './WorkoutHistory';

const mockUseHistory = vi.mocked(useHistory);
const mockUsePRs = vi.mocked(usePRs);

function Wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return createElement(
    QueryClientProvider,
    { client: qc },
    createElement(MemoryRouter, { initialEntries: ['/history'] },
      createElement(Routes, null,
        createElement(Route, { path: '/history', element: children }),
        createElement(Route, { path: '/session/:sessionId', element: createElement('div', null, 'Session detail') }),
      )
    )
  );
}

describe('WorkoutHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUsePRs.mockReturnValue({ data: new Set(), isFetching: false } as any);
  });

  it('empty state renders "No completed workouts yet" when useHistory returns []', () => {
    mockUseHistory.mockReturnValue({ data: [], isLoading: false } as any);
    render(createElement(WorkoutHistory), { wrapper: Wrapper });
    expect(screen.getByText('No completed workouts yet')).toBeInTheDocument();
  });

  it('3 session rows render with formatted titles', () => {
    const sessions = [
      { id: 's1', day_name: 'Push', day_number: 1, week_number: 1, completed_at: '2026-04-01T10:00:00Z', started_at: null, duration_minutes: 60, session_rpe: null, total_sets: 12 },
      { id: 's2', day_name: 'Pull', day_number: 2, week_number: 1, completed_at: '2026-04-03T10:00:00Z', started_at: null, duration_minutes: 55, session_rpe: null, total_sets: 10 },
      { id: 's3', day_name: 'Legs', day_number: 3, week_number: 1, completed_at: '2026-04-05T10:00:00Z', started_at: null, duration_minutes: 70, session_rpe: null, total_sets: 15 },
    ];
    mockUseHistory.mockReturnValue({ data: sessions, isLoading: false } as any);

    render(createElement(WorkoutHistory), { wrapper: Wrapper });

    expect(screen.getByText('Week 1 · Day 1: Push')).toBeInTheDocument();
    expect(screen.getByText('Week 1 · Day 2: Pull')).toBeInTheDocument();
    expect(screen.getByText('Week 1 · Day 3: Legs')).toBeInTheDocument();
  });

  it('only the PR session shows the PR badge', () => {
    const sessions = [
      { id: 's1', day_name: 'Push', day_number: 1, week_number: 1, completed_at: '2026-04-01T10:00:00Z', started_at: null, duration_minutes: 60, session_rpe: null, total_sets: 12 },
      { id: 's2', day_name: 'Pull', day_number: 2, week_number: 1, completed_at: '2026-04-03T10:00:00Z', started_at: null, duration_minutes: 55, session_rpe: null, total_sets: 10 },
    ];
    mockUseHistory.mockReturnValue({ data: sessions, isLoading: false } as any);
    mockUsePRs.mockReturnValue({ data: new Set(['s2']), isFetching: false } as any);

    render(createElement(WorkoutHistory), { wrapper: Wrapper });

    const prs = screen.getAllByText('🏆 PR');
    expect(prs).toHaveLength(1);
  });

  it('tapping a row navigates to /session/:id', () => {
    const sessions = [
      { id: 's1', day_name: 'Push', day_number: 1, week_number: 1, completed_at: '2026-04-01T10:00:00Z', started_at: null, duration_minutes: 60, session_rpe: null, total_sets: 12 },
    ];
    mockUseHistory.mockReturnValue({ data: sessions, isLoading: false } as any);

    render(createElement(WorkoutHistory), { wrapper: Wrapper });

    fireEvent.click(screen.getByText('Week 1 · Day 1: Push'));

    expect(screen.getByText('Session detail')).toBeInTheDocument();
  });
});
