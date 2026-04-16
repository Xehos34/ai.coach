import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatStrip from './StatStrip';

describe('StatStrip', () => {
  it('renders three stat blocks with correct values', () => {
    render(<StatStrip workouts={5} volumeKg={56050} prs={2} />);

    const strip = screen.getByTestId('stat-strip');
    expect(strip).toBeInTheDocument();

    // Check numbers render
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('56k')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();

    // Check labels
    expect(screen.getByText('sessions')).toBeInTheDocument();
    expect(screen.getByText('kg')).toBeInTheDocument();
    expect(screen.getByText('PRs')).toBeInTheDocument();
  });

  it('renders font-display class on numeric values', () => {
    const { container } = render(<StatStrip workouts={3} volumeKg={1200} prs={0} />);
    const displayElements = container.querySelectorAll('.font-display');
    expect(displayElements.length).toBe(3);
  });

  it('renders zero values correctly', () => {
    render(<StatStrip workouts={0} volumeKg={0} prs={0} />);
    const zeros = screen.getAllByText('0');
    expect(zeros).toHaveLength(3); // workouts, volume (0 not "0k"), and prs
  });
});
