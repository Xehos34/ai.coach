import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { SetInputRow } from './SetInputRow';

function renderRow(props: Partial<Parameters<typeof SetInputRow>[0]> = {}) {
  const defaults: Parameters<typeof SetInputRow>[0] = {
    index: 0,
    weight: 100,
    reps: 8,
    isDone: false,
    isNext: true,
    rpe: null,
    onWeightChange: vi.fn(),
    onRepsChange: vi.fn(),
    onCheck: vi.fn(),
    onUncheck: vi.fn(),
    onRpeChange: vi.fn(),
    ...props,
  };
  return render(createElement(SetInputRow, defaults));
}

describe('SetInputRow: RPE picker (5-button effort scale)', () => {
  it('T3-1: 5 effort buttons render when isDone=true && rpe=null', () => {
    renderRow({ isDone: true, rpe: null });
    const labels = [
      'Light — RPE 6',
      'Moderate — RPE 7',
      'Hard — RPE 8',
      'Very Hard — RPE 9',
      'Max — RPE 10',
    ];
    for (const l of labels) {
      expect(screen.getByRole('button', { name: l })).toBeInTheDocument();
    }
  });

  it('T3-2: RPE picker is NOT visible when isDone=false', () => {
    renderRow({ isDone: false, rpe: null });
    expect(
      screen.queryByRole('button', { name: 'Hard — RPE 8' })
    ).not.toBeInTheDocument();
  });

  it('T3-3: clicking an effort button fires onRpeChange with the mapped RPE', () => {
    const onRpeChange = vi.fn();
    renderRow({ isDone: true, rpe: null, onRpeChange });
    fireEvent.click(screen.getByRole('button', { name: 'Hard — RPE 8' }));
    expect(onRpeChange).toHaveBeenCalledWith(8);
  });

  it('T3-4: once RPE is set, picker disappears and emoji chip is shown inline', () => {
    renderRow({ isDone: true, rpe: 8 });
    // Picker gone
    expect(
      screen.queryByRole('button', { name: 'Hard — RPE 8' })
    ).not.toBeInTheDocument();
    // Inline chip is present (aria-label on the span)
    expect(screen.getByLabelText('Hard — RPE 8')).toBeInTheDocument();
  });

  it('T3-5: legacy RPE 7.5 rounds up to Hard (RPE 8)', () => {
    renderRow({ isDone: true, rpe: 7.5 });
    expect(screen.getByLabelText('Hard — RPE 8')).toBeInTheDocument();
  });
});

describe('SetInputRow: uncheck wiring (Gap 3b)', () => {
  it('check button is NOT disabled when isDone=true', () => {
    renderRow({ isDone: true });
    const buttons = screen.getAllByRole('button');
    const checkBtn = buttons.find(
      (b) =>
        b.getAttribute('aria-label') !== 'What is RPE?' &&
        !b.getAttribute('aria-label')?.includes('RPE ') &&
        b.className.includes('w-7')
    );
    expect(checkBtn).toBeTruthy();
    expect(checkBtn).not.toBeDisabled();
  });

  it('clicking check button on isDone=true calls onUncheck, not onCheck', () => {
    const onCheck = vi.fn();
    const onUncheck = vi.fn();
    renderRow({ isDone: true, onCheck, onUncheck });
    const buttons = screen.getAllByRole('button');
    const checkBtn = buttons.find(
      (b) =>
        b.getAttribute('aria-label') !== 'What is RPE?' &&
        !b.getAttribute('aria-label')?.includes('RPE ') &&
        b.className.includes('w-7')
    );
    expect(checkBtn).toBeTruthy();
    fireEvent.click(checkBtn!);
    expect(onUncheck).toHaveBeenCalledTimes(1);
    expect(onCheck).not.toHaveBeenCalled();
  });
});
