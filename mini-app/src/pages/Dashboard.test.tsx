import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Mock all hooks
vi.mock('@/features/dashboard/useToday');
vi.mock('@/features/dashboard/useStreak');
vi.mock('@/features/dashboard/useDashboardSummary');
vi.mock('@/features/dashboard/useMuscleWork');
vi.mock('@/features/dashboard/usePersonalRecords');
vi.mock('@/features/dashboard/useRecentWorkouts');
vi.mock('@/components/WeekCalendar', () => ({
  default: ({ userId }: { userId: string }) => <div data-testid="week-calendar" />,
}));
vi.mock('@/components/StatStrip', () => ({
  default: (props: { workouts: number; volumeKg: number; prs: number }) => (
    <div data-testid="stat-strip">
      <span>{props.workouts}</span>
      <span>{props.volumeKg}</span>
      <span>{props.prs}</span>
    </div>
  ),
}));
vi.mock('@/components/VolumeBars', () => ({
  default: () => <div data-testid="volume-bars" />,
}));
vi.mock('@/components/MuscleWorkBars', () => ({
  default: () => <div data-testid="muscle-work-bars" />,
}));
vi.mock('@/components/ConsistencyHeatmap', () => ({
  default: () => <div data-testid="consistency-heatmap" />,
}));
vi.mock('@/components/PersonalRecordsList', () => ({
  default: () => <div data-testid="personal-records-list" />,
}));
vi.mock('@/components/RecentWorkoutsList', () => ({
  default: () => <div data-testid="recent-workouts-list" />,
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
import { useDashboardSummary } from '@/features/dashboard/useDashboardSummary';
import { useMuscleWork } from '@/features/dashboard/useMuscleWork';
import { usePersonalRecords } from '@/features/dashboard/usePersonalRecords';
import { useRecentWorkouts } from '@/features/dashboard/useRecentWorkouts';

const mockUseToday = vi.mocked(useToday);
const mockUseStreak = vi.mocked(useStreak);
const mockUseSummary = vi.mocked(useDashboardSummary);
const mockUseMuscle = vi.mocked(useMuscleWork);
const mockUsePR = vi.mocked(usePersonalRecords);
const mockUseRecent = vi.mocked(useRecentWorkouts);

function hookResult(data: unknown, isLoading = false) {
  return {
    data,
    isLoading,
    isError: false,
    error: null,
    refetch: vi.fn(),
    isSuccess: !isLoading && data != null,
    fetchStatus: isLoading ? 'fetching' : 'idle',
  } as unknown as ReturnType<typeof useToday>;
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

const summaryData = {
  statTiles: { workoutsCount: 5, totalVolumeKg: 56050, newPrsCount: 2 },
  volumeBars: Array.from({ length: 7 }, (_, i) => ({ day: `2026-04-${14 + i}`, volumeKg: i * 3000 })),
  heatmap: Array.from({ length: 28 }, (_, i) => ({ day: `2026-03-${24 + (i % 7)}`, hasSession: i % 3 === 0 })),
};

const muscleData = [
  { muscle: 'Chest', volumeKg: 12000, sessions: 2, rank: 1 },
  { muscle: 'Quads', volumeKg: 10000, sessions: 1, rank: 2 },
];

const prData = [
  { id: '1', exerciseId: 'e1', exerciseName: 'Bench', muscleGroup: 'Chest', oneRepMaxKg: 107.5, sourceWeightKg: 100, sourceReps: 8, benchmarkDate: '2026-04-16', isNew: true },
];

const recentData = [
  { id: 's1', dayName: 'Push A', completedAt: '2026-04-16T10:00:00Z', durationMin: 52, totalVolumeKg: 12450, exerciseCount: 5, hadPr: true },
];

function setupPopulatedState() {
  mockUseToday.mockReturnValue(hookResult({
    state: 'scheduled',
    session: { id: 'sess-1', day_name: 'Push', day_number: 3, week_number: 2, status: 'scheduled' },
    exerciseCount: 5,
    program: activeProgram,
  }) as any);
  mockUseStreak.mockReturnValue(hookResult({ weeks: 7, currentWeekProgress: 3, required: 4 }) as any);
  mockUseSummary.mockReturnValue(hookResult(summaryData) as any);
  mockUseMuscle.mockReturnValue(hookResult(muscleData) as any);
  mockUsePR.mockReturnValue(hookResult(prData) as any);
  mockUseRecent.mockReturnValue(hookResult(recentData) as any);
}

function setupLoadingState() {
  mockUseToday.mockReturnValue(hookResult(null, true) as any);
  mockUseStreak.mockReturnValue(hookResult(null, true) as any);
  mockUseSummary.mockReturnValue(hookResult(null, true) as any);
  mockUseMuscle.mockReturnValue(hookResult(null, true) as any);
  mockUsePR.mockReturnValue(hookResult(null, true) as any);
  mockUseRecent.mockReturnValue(hookResult(null, true) as any);
}

function setupEmptyState() {
  mockUseToday.mockReturnValue(hookResult({ state: 'rest', nextDay: 'Legs', program: activeProgram }) as any);
  mockUseStreak.mockReturnValue(hookResult({ weeks: 0, currentWeekProgress: 0, required: 4 }) as any);
  mockUseSummary.mockReturnValue(hookResult({ statTiles: { workoutsCount: 0, totalVolumeKg: 0, newPrsCount: 0 }, volumeBars: [], heatmap: [] }) as any);
  mockUseMuscle.mockReturnValue(hookResult([]) as any);
  mockUsePR.mockReturnValue(hookResult([]) as any);
  mockUseRecent.mockReturnValue(hookResult([]) as any);
}

describe('Dashboard v2', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders all six widgets for populated state', async () => {
    setupPopulatedState();
    render(wrapper(<Dashboard />));

    expect(await screen.findByTestId('week-calendar')).toBeInTheDocument();
    expect(screen.getByTestId('stat-strip')).toBeInTheDocument();
    expect(screen.getByTestId('volume-bars')).toBeInTheDocument();
    expect(screen.getByTestId('muscle-work-bars')).toBeInTheDocument();
    expect(screen.getByTestId('consistency-heatmap')).toBeInTheDocument();
    expect(screen.getByTestId('personal-records-list')).toBeInTheDocument();
    expect(screen.getByTestId('recent-workouts-list')).toBeInTheDocument();
  });

  it('renders skeletons for loading state', async () => {
    setupLoadingState();
    render(wrapper(<Dashboard />));

    expect(await screen.findByLabelText('Loading dashboard')).toBeInTheDocument();
  });

  it('renders header with Training title and streak from useStreak().weeks', async () => {
    setupPopulatedState();
    render(wrapper(<Dashboard />));

    expect(await screen.findByText('Training')).toBeInTheDocument();
    const streakDisplay = screen.getByTestId('streak-display');
    expect(streakDisplay).toHaveTextContent('7');
    expect(streakDisplay).toHaveTextContent('week streak');
  });

  it('renders Start Workout button for scheduled state', async () => {
    setupPopulatedState();
    render(wrapper(<Dashboard />));

    expect(await screen.findByRole('button', { name: /Start Workout/ })).toBeInTheDocument();
  });

  it('renders theme toggle button', async () => {
    setupPopulatedState();
    render(wrapper(<Dashboard />));

    expect(await screen.findByLabelText(/Switch to/)).toBeInTheDocument();
  });

  it('renders section labels for all widget areas', async () => {
    setupPopulatedState();
    render(wrapper(<Dashboard />));

    await screen.findByText('Training');
    expect(screen.getByText('Volume')).toBeInTheDocument();
    expect(screen.getByText('Muscle work')).toBeInTheDocument();
    expect(screen.getByText('Consistency')).toBeInTheDocument();
    expect(screen.getByText('Personal records')).toBeInTheDocument();
    expect(screen.getByText('History')).toBeInTheDocument();
  });
});
