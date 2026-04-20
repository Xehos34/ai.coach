import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PersonalRecordsList from './PersonalRecordsList';

describe('PersonalRecordsList', () => {
  const sampleRecords = [
    { id: '1', exerciseName: 'Deadlift', muscleGroup: 'back', oneRepMaxKg: 180, isNew: false },
    { id: '2', exerciseName: 'Bench Press', muscleGroup: 'chest', oneRepMaxKg: 107.5, isNew: true },
    { id: '3', exerciseName: 'Squat', muscleGroup: 'quads', oneRepMaxKg: 145, isNew: true },
    { id: '4', exerciseName: 'OHP', muscleGroup: 'shoulders', oneRepMaxKg: 67.5, isNew: false },
  ];

  it('renders a collapsed section per muscle group', () => {
    render(<PersonalRecordsList records={sampleRecords} />);
    expect(screen.getByText('Chest')).toBeInTheDocument();
    expect(screen.getByText('Back')).toBeInTheDocument();
    expect(screen.getByText('Quads')).toBeInTheDocument();
    expect(screen.getByText('Shoulders')).toBeInTheDocument();
    // Exercise names are hidden until the group is expanded
    expect(screen.queryByText('Deadlift')).not.toBeInTheDocument();
  });

  it('shows aggregated NEW count badge on groups with new PRs', () => {
    render(<PersonalRecordsList records={sampleRecords} />);
    // Two groups (chest, quads) have new PRs; one exercise each
    expect(screen.getAllByText('1 NEW')).toHaveLength(2);
  });

  it('expands a group on click and reveals exercise rows', () => {
    render(<PersonalRecordsList records={sampleRecords} />);
    const chestHeader = screen.getByText('Chest').closest('button')!;
    fireEvent.click(chestHeader);
    expect(screen.getByText('Bench Press')).toBeInTheDocument();
    const chip = screen.getByTestId('new-chip');
    expect(chip).toBeInTheDocument();
  });

  it('renders empty state when no records', () => {
    render(<PersonalRecordsList records={[]} />);
    expect(screen.getByTestId('pr-empty')).toBeInTheDocument();
    expect(screen.getByText('No PRs yet')).toBeInTheDocument();
  });
});
