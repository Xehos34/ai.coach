import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MuscleWorkBars from './MuscleWorkBars';

describe('MuscleWorkBars', () => {
  const sampleRows = [
    { muscle: 'Chest', volumeKg: 12000, sessions: 2 },
    { muscle: 'Quads', volumeKg: 10000, sessions: 1 },
    { muscle: 'Shoulders', volumeKg: 8000, sessions: 2 },
  ];

  it('renders one row per muscle', () => {
    render(<MuscleWorkBars rows={sampleRows} />);
    expect(screen.getByText('Chest')).toBeInTheDocument();
    expect(screen.getByText('Quads')).toBeInTheDocument();
    expect(screen.getByText('Shoulders')).toBeInTheDocument();
  });

  it('shows session counts on the right', () => {
    render(<MuscleWorkBars rows={sampleRows} />);
    const twos = screen.getAllByText('2');
    expect(twos.length).toBeGreaterThanOrEqual(2); // Chest and Shoulders both have 2
  });

  it('renders horizontal bars with teal fill on teal-muted track', () => {
    const { container } = render(<MuscleWorkBars rows={sampleRows} />);
    const tracks = container.querySelectorAll('.bg-teal-muted');
    const fills = container.querySelectorAll('.bg-teal');
    expect(tracks.length).toBe(3);
    expect(fills.length).toBe(3);
  });

  it('renders empty state when no rows', () => {
    render(<MuscleWorkBars rows={[]} />);
    expect(screen.getByTestId('muscle-work-empty')).toBeInTheDocument();
    expect(screen.getByText('No work logged in the last 7 days')).toBeInTheDocument();
  });
});
