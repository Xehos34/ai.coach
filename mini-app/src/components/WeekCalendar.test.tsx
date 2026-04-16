import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Hoisted mocks
const { mockMutate, mockUseWeek, mockUseReschedule } = vi.hoisted(() => {
  const mockMutate = vi.fn();
  const mockUseWeek = vi.fn();
  const mockUseReschedule = vi.fn(() => ({
    mutate: mockMutate,
    isPending: false,
    isError: false,
    error: null,
  }));
  return { mockMutate, mockUseWeek, mockUseReschedule };
});

vi.mock('@/features/dashboard/useWeek', () => ({
  useWeek: mockUseWeek,
}));

vi.mock('@/features/dashboard/rescheduleSession', () => ({
  useRescheduleSession: mockUseReschedule,
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }) },
  },
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

import WeekCalendar from './WeekCalendar';

function buildDays() {
  // Monday 2026-04-13 through Sunday 2026-04-19
  const days = [
    { date: new Date('2026-04-13'), iso: '2026-04-13', session: null, row: null },
    { date: new Date('2026-04-14'), iso: '2026-04-14', session: { id: 's1', scheduled_date: '2026-04-14', status: 'scheduled', day_name: 'Push A', day_number: 1, week_number: 1 }, row: null },
    { date: new Date('2026-04-15'), iso: '2026-04-15', session: null, row: null },
    { date: new Date('2026-04-16'), iso: '2026-04-16', session: { id: 's2', scheduled_date: '2026-04-16', status: 'completed', day_name: 'Pull', day_number: 2, week_number: 1 }, row: null },
    { date: new Date('2026-04-17'), iso: '2026-04-17', session: { id: 's3', scheduled_date: '2026-04-17', status: 'in_progress', day_name: 'Legs', day_number: 3, week_number: 1 }, row: null },
    { date: new Date('2026-04-18'), iso: '2026-04-18', session: null, row: null },
    { date: new Date('2026-04-19'), iso: '2026-04-19', session: null, row: null },
  ];
  return days;
}

function setupWeek(overrides?: Partial<ReturnType<typeof mockUseWeek>>) {
  mockUseWeek.mockReturnValue({
    data: { days: buildDays() },
    isLoading: false,
    isError: false,
    ...overrides,
  });
}

function renderCalendar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <WeekCalendar userId="user-1" />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('WeekCalendar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock "today" as 2026-04-16 (Thursday) for consistent tests
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-16T12:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders 7 day cells', () => {
    setupWeek();
    renderCalendar();
    const cells = screen.getAllByTestId(/^day-cell-/);
    expect(cells).toHaveLength(7);
  });

  it('shows weekday labels Mon through Sun', () => {
    setupWeek();
    renderCalendar();
    expect(screen.getByText('Mon')).toBeInTheDocument();
    expect(screen.getByText('Tue')).toBeInTheDocument();
    expect(screen.getByText('Sun')).toBeInTheDocument();
  });

  it('navigates to /session/:sessionId when tapping a scheduled cell', () => {
    setupWeek();
    renderCalendar();
    // Tuesday cell has scheduled session s1
    const tuesdayCell = screen.getByTestId('day-cell-2026-04-14');
    fireEvent.click(tuesdayCell);
    expect(mockNavigate).toHaveBeenCalledWith('/session/s1');
  });

  it('does NOT show kebab menu on completed session cells', () => {
    setupWeek();
    renderCalendar();
    // Thursday (s2) is completed - should have no kebab
    const thursdayCell = screen.getByTestId('day-cell-2026-04-16');
    expect(thursdayCell.querySelector('[data-testid="kebab-s2"]')).toBeNull();
  });

  it('shows kebab menu on non-completed scheduled session cells', () => {
    setupWeek();
    renderCalendar();
    // Tuesday (s1) is scheduled - should have kebab
    expect(screen.getByTestId('kebab-s1')).toBeInTheDocument();
  });

  it('opens RescheduleSheet when kebab is clicked', () => {
    setupWeek();
    renderCalendar();
    const kebab = screen.getByTestId('kebab-s1');
    fireEvent.click(kebab);
    expect(screen.getByText(/Move to/i)).toBeInTheDocument();
  });

  it('calls reschedule mutation when a new day is picked in the sheet', () => {
    setupWeek();
    renderCalendar();
    // Open sheet for s1 (Tuesday)
    fireEvent.click(screen.getByTestId('kebab-s1'));
    // Pick Wednesday (2026-04-15)
    const wedButton = screen.getByTestId('move-to-2026-04-15');
    fireEvent.click(wedButton);
    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: 's1', newDate: '2026-04-15' }),
      expect.anything(),
    );
  });

  it('renders loading skeleton when data is loading', () => {
    setupWeek({ data: undefined, isLoading: true });
    renderCalendar();
    expect(screen.getByLabelText('Loading week')).toBeInTheDocument();
  });
});
