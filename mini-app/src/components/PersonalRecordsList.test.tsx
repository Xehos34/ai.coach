import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PersonalRecordsList from './PersonalRecordsList';

describe('PersonalRecordsList', () => {
  const sampleRecords = [
    { id: '1', exerciseName: 'Deadlift', muscleGroup: 'Back', oneRepMaxKg: 180, isNew: false },
    { id: '2', exerciseName: 'Bench Press', muscleGroup: 'Chest', oneRepMaxKg: 107.5, isNew: true },
    { id: '3', exerciseName: 'Squat', muscleGroup: 'Quads', oneRepMaxKg: 145, isNew: true },
    { id: '4', exerciseName: 'OHP', muscleGroup: 'Shoulders', oneRepMaxKg: 67.5, isNew: false },
  ];

  it('renders 4 record rows with exercise names', () => {
    render(<PersonalRecordsList records={sampleRecords} />);
    expect(screen.getByText('Deadlift')).toBeInTheDocument();
    expect(screen.getByText('Bench Press')).toBeInTheDocument();
    expect(screen.getByText('Squat')).toBeInTheDocument();
    expect(screen.getByText('OHP')).toBeInTheDocument();
  });

  it('shows NEW chip only for isNew=true records', () => {
    render(<PersonalRecordsList records={sampleRecords} />);
    const chips = screen.getAllByTestId('new-chip');
    expect(chips).toHaveLength(2); // Bench Press and Squat
  });

  it('renders 1RM values with font-display', () => {
    const { container } = render(<PersonalRecordsList records={sampleRecords} />);
    const fontDisplays = container.querySelectorAll('.font-display');
    expect(fontDisplays.length).toBe(4); // one per record
  });

  it('renders empty state when no records', () => {
    render(<PersonalRecordsList records={[]} />);
    expect(screen.getByTestId('pr-empty')).toBeInTheDocument();
    expect(screen.getByText('No PRs yet')).toBeInTheDocument();
  });
});
