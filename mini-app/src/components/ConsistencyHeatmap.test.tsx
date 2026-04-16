import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ConsistencyHeatmap from './ConsistencyHeatmap';

function makeCells(pattern: number[][]): { day: string; hasSession: boolean }[] {
  const cells: { day: string; hasSession: boolean }[] = [];
  for (let w = 0; w < 4; w++) {
    for (let d = 0; d < 7; d++) {
      cells.push({
        day: `2026-03-${String(24 + w * 7 + d).padStart(2, '0')}`,
        hasSession: pattern[w][d] === 1,
      });
    }
  }
  return cells;
}

describe('ConsistencyHeatmap', () => {
  it('renders 28 cells in 4 rows', () => {
    const cells = makeCells([
      [1, 1, 0, 0, 1, 0, 0],
      [1, 1, 1, 0, 0, 0, 0],
      [0, 1, 1, 1, 1, 0, 0],
      [1, 1, 1, 0, 0, 0, 0],
    ]);

    const { container } = render(<ConsistencyHeatmap cells={cells} />);
    const dotCells = container.querySelectorAll('.aspect-square');
    expect(dotCells).toHaveLength(28);
  });

  it('renders 4 row labels (W-3, W-2, W-1, This)', () => {
    const cells = makeCells([
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
    ]);

    render(<ConsistencyHeatmap cells={cells} />);
    expect(screen.getByText('W-3')).toBeInTheDocument();
    expect(screen.getByText('W-2')).toBeInTheDocument();
    expect(screen.getByText('W-1')).toBeInTheDocument();
    expect(screen.getByText('This')).toBeInTheDocument();
  });

  it('uses bg-teal for current week sessions and bg-teal-soft for prior weeks', () => {
    const cells = makeCells([
      [1, 0, 0, 0, 0, 0, 0], // W-3: 1 session -> teal-soft
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [1, 1, 0, 0, 0, 0, 0], // This: 2 sessions -> teal
    ]);

    const { container } = render(<ConsistencyHeatmap cells={cells} />);

    // Current week (row 3) active cells -> bg-teal
    const currentRow = container.querySelector('[data-row="3"]');
    const tealCells = currentRow!.querySelectorAll('.bg-teal');
    expect(tealCells).toHaveLength(2);

    // Prior week (row 0) active cells -> bg-teal-soft
    const priorRow = container.querySelector('[data-row="0"]');
    const softCells = priorRow!.querySelectorAll('.bg-teal-soft');
    expect(softCells).toHaveLength(1);
  });

  it('uses bg-elevated for rest days', () => {
    const cells = makeCells([
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
    ]);

    const { container } = render(<ConsistencyHeatmap cells={cells} />);
    const elevatedCells = container.querySelectorAll('.bg-elevated');
    expect(elevatedCells).toHaveLength(28);
  });
});
