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

describe('SetInputRow: RPE persistence (Gap 5)', () => {
  it('T3-1: RPE segmented control renders when isDone=true', () => {
    renderRow({ isDone: true, rpe: null });
    // All 8 RPE value buttons should be present
    const rpeValues = ['6', '7', '7.5', '8', '8.5', '9', '9.5', '10'];
    for (const v of rpeValues) {
      expect(screen.getByRole('button', { name: v })).toBeInTheDocument();
    }
  });

  it('T3-2: RPE segmented control is NOT visible when isDone=false', () => {
    renderRow({ isDone: false, rpe: null });
    expect(screen.queryByRole('button', { name: '8' })).not.toBeInTheDocument();
  });

  it('T3-3: clicking RPE value fires onRpeChange with the numeric value', () => {
    const onRpeChange = vi.fn();
    renderRow({ isDone: true, rpe: null, onRpeChange });
    fireEvent.click(screen.getByRole('button', { name: '8' }));
    expect(onRpeChange).toHaveBeenCalledWith(8);
  });

  it('T3-4: RPE control is visible even when rpe is already set (no !rpe gate)', () => {
    // Row has rpe=8 already — control should still render (user may want to re-pick)
    renderRow({ isDone: true, rpe: 8 });
    const rpeValues = ['6', '7', '7.5', '8', '8.5', '9', '9.5', '10'];
    for (const v of rpeValues) {
      expect(screen.getByRole('button', { name: v })).toBeInTheDocument();
    }
  });

  it('T3-5: Info icon still renders in RPE section when isDone=true', () => {
    renderRow({ isDone: true, rpe: null });
    const infoBtn = screen.getByLabelText('What is RPE?');
    expect(infoBtn).toBeInTheDocument();
    fireEvent.click(infoBtn);
    expect(screen.getByText('Rate of Perceived Exertion')).toBeInTheDocument();
  });
});

describe('SetInputRow: uncheck wiring (Gap 3b)', () => {
  it('check button is NOT disabled when isDone=true', () => {
    renderRow({ isDone: true });
    // Find the check button (it has the checkmark SVG when done)
    // The check button is a 7x7 grid button with no text
    const buttons = screen.getAllByRole('button');
    // Exclude RPE buttons (they have text like "6", "8" etc) and info button
    const checkBtn = buttons.find(
      (b) =>
        !b.textContent?.match(/^\d/) &&
        b.getAttribute('aria-label') !== 'What is RPE?' &&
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
        !b.textContent?.match(/^\d/) &&
        b.getAttribute('aria-label') !== 'What is RPE?' &&
        b.className.includes('w-7')
    );
    expect(checkBtn).toBeTruthy();
    fireEvent.click(checkBtn!);
    expect(onUncheck).toHaveBeenCalledTimes(1);
    expect(onCheck).not.toHaveBeenCalled();
  });
});
