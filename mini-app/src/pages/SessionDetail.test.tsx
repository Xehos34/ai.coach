import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { createElement } from 'react';

vi.mock('@/features/history/useSessionDetail', () => ({
  useSessionDetail: vi.fn(),
}));

import { useSessionDetail } from '@/features/history/useSessionDetail';
import SessionDetail from './SessionDetail';

const mockUseSessionDetail = vi.mocked(useSessionDetail);

function Wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return createElement(
    QueryClientProvider,
    { client: qc },
    createElement(MemoryRouter, { initialEntries: ['/session/test-session-id'] },
      createElement(Routes, null,
        createElement(Route, { path: '/session/:sessionId', element: children }),
        createElement(Route, { path: '/history', element: createElement('div', null, 'History page') }),
      )
    )
  );
}

const fixtureSession = {
  id: 'test-session-id',
  day_name: 'Push',
  day_number: 1,
  week_number: 2,
  completed_at: '2026-04-05T12:00:00Z',
  started_at: '2026-04-05T10:00:00Z',
  duration_minutes: 65,
  session_rpe: 7.5,
  workout_exercises: [
    {
      id: 'we1',
      order_in_session: 1,
      exercise: { id: 'ex1', name: 'Bench Press', muscle_group_primary: 'chest', equipment_required: ['barbell'], video_url: null },
      workout_sets: [
        { id: 'ws1', set_number: 1, weight_kg: 80, reps: 8, rpe: 7, completed: true, skipped: false },
        { id: 'ws2', set_number: 2, weight_kg: 80, reps: 8, rpe: 7.5, completed: true, skipped: false },
        { id: 'ws3', set_number: 3, weight_kg: 80, reps: 7, rpe: 8, completed: true, skipped: false },
      ],
    },
    {
      id: 'we2',
      order_in_session: 2,
      exercise: { id: 'ex2', name: 'Overhead Press', muscle_group_primary: 'shoulders', equipment_required: ['barbell'], video_url: null },
      workout_sets: [
        { id: 'ws4', set_number: 1, weight_kg: 60, reps: 8, rpe: 7, completed: true, skipped: false },
        { id: 'ws5', set_number: 2, weight_kg: 60, reps: 8, rpe: 7.5, completed: true, skipped: false },
        { id: 'ws6', set_number: 3, weight_kg: 60, reps: 7, rpe: 8, completed: true, skipped: false },
      ],
    },
  ],
};

describe('SessionDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loading state renders a skeleton', () => {
    mockUseSessionDetail.mockReturnValue({ data: undefined, isLoading: true } as any);
    const { container } = render(createElement(SessionDetail), { wrapper: Wrapper });
    // skeleton uses animate-pulse class
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('renders all exercises and sets from fixture session', () => {
    mockUseSessionDetail.mockReturnValue({ data: fixtureSession, isLoading: false } as any);
    render(createElement(SessionDetail), { wrapper: Wrapper });

    expect(screen.getByText('Bench Press')).toBeInTheDocument();
    expect(screen.getByText('Overhead Press')).toBeInTheDocument();

    // Check set details — 6 sets total across 2 exercises
    expect(screen.getByText('Set 3: 80kg × 7 · 😤 Hard')).toBeInTheDocument();
    // Two sets share "Set 1: 80kg × 8 · 😐 Moderate" / "Set 1: 60kg × 8 · 😐 Moderate"
    expect(screen.getByText('Set 1: 80kg × 8 · 😐 Moderate')).toBeInTheDocument();
    expect(screen.getByText('Set 1: 60kg × 8 · 😐 Moderate')).toBeInTheDocument();
  });

  it('"← History" back button navigates back', () => {
    mockUseSessionDetail.mockReturnValue({ data: fixtureSession, isLoading: false } as any);
    render(createElement(SessionDetail), { wrapper: Wrapper });

    const backBtn = screen.getByLabelText('back');
    fireEvent.click(backBtn);

    expect(screen.getByText('History page')).toBeInTheDocument();
  });
});
