import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RecentWorkoutsList from './RecentWorkoutsList';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

const sampleSessions = [
  { id: 'sess-1', dayName: 'Push A', completedAt: '2026-04-16T10:00:00Z', durationMin: 52, totalVolumeKg: 12450, exerciseCount: 5, hadPr: true },
  { id: 'sess-2', dayName: 'Pull B', completedAt: '2026-04-15T09:00:00Z', durationMin: 48, totalVolumeKg: 10230, exerciseCount: 6, hadPr: false },
  { id: 'sess-3', dayName: 'Legs A', completedAt: '2026-04-13T11:00:00Z', durationMin: 61, totalVolumeKg: 18900, exerciseCount: 5, hadPr: true },
];

function renderWithRouter(ui: React.ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

describe('RecentWorkoutsList', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders 3 session cards', () => {
    renderWithRouter(<RecentWorkoutsList sessions={sampleSessions} />);
    const cards = screen.getAllByTestId('recent-workout-card');
    expect(cards).toHaveLength(3);
  });

  it('shows PR chip for sessions with hadPr=true', () => {
    renderWithRouter(<RecentWorkoutsList sessions={sampleSessions} />);
    const chips = screen.getAllByTestId('pr-chip');
    expect(chips).toHaveLength(2); // Push A and Legs A
  });

  it('navigates to /session/:sessionId on card click', () => {
    renderWithRouter(<RecentWorkoutsList sessions={sampleSessions} />);
    const cards = screen.getAllByTestId('recent-workout-card');
    fireEvent.click(cards[0]);
    expect(mockNavigate).toHaveBeenCalledWith('/session/sess-1');
  });

  it('renders session metrics (duration, exercises, volume)', () => {
    renderWithRouter(<RecentWorkoutsList sessions={sampleSessions} />);
    expect(screen.getByText('52 min')).toBeInTheDocument();
    expect(screen.getAllByText('5 exercises').length).toBeGreaterThanOrEqual(1);
  });

  it('renders empty state when no sessions', () => {
    renderWithRouter(<RecentWorkoutsList sessions={[]} />);
    expect(screen.getByTestId('recent-empty')).toBeInTheDocument();
  });
});
