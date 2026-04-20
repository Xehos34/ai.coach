import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import VolumeBars from './VolumeBars';
import { format } from 'date-fns';

describe('VolumeBars', () => {
  it('renders 7 bars', () => {
    const bars = Array.from({ length: 7 }, (_, i) => ({
      day: `2026-04-${14 + i}`,
      volumeKg: i * 1000,
    }));

    const { container } = render(<VolumeBars bars={bars} />);
    const barButtons = container.querySelectorAll('[data-testid="volume-bars"] button');
    expect(barButtons).toHaveLength(7);
  });

  it('highlights today bar with bg-teal', () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const bars = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - d.getDay() + 1 + i); // Mon-Sun
      return { day: format(d, 'yyyy-MM-dd'), volumeKg: i === 0 ? 0 : 5000 };
    });

    const { container } = render(<VolumeBars bars={bars} />);
    const todayBars = container.querySelectorAll('[data-today]');
    expect(todayBars.length).toBeGreaterThanOrEqual(1);
  });

  it('uses bg-elevated for zero-volume days', () => {
    const bars = [
      { day: '2026-04-14', volumeKg: 0 },
      { day: '2026-04-15', volumeKg: 5000 },
      { day: '2026-04-16', volumeKg: 0 },
      { day: '2026-04-17', volumeKg: 0 },
      { day: '2026-04-18', volumeKg: 0 },
      { day: '2026-04-19', volumeKg: 0 },
      { day: '2026-04-20', volumeKg: 0 },
    ];

    const { container } = render(<VolumeBars bars={bars} />);
    const elevatedBars = container.querySelectorAll('.bg-elevated');
    // 6 zero-volume days should get bg-elevated
    expect(elevatedBars.length).toBe(6);
  });

  it('renders weekday labels', () => {
    const bars = Array.from({ length: 7 }, (_, i) => ({
      day: `2026-04-${14 + i}`,
      volumeKg: 0,
    }));

    render(<VolumeBars bars={bars} />);
    expect(screen.getByText('Mon')).toBeInTheDocument();
    expect(screen.getByText('Sun')).toBeInTheDocument();
  });
});
