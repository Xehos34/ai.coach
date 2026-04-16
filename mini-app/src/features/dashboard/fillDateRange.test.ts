import { describe, it, expect } from 'vitest';
import { fillDateRange } from './fillDateRange';

describe('fillDateRange', () => {
  const mon = new Date('2026-04-13');
  const sun = new Date('2026-04-19');

  it('returns 7 entries for a Mon-Sun range', () => {
    const result = fillDateRange(mon, sun, []);
    expect(result).toHaveLength(7);
    expect(result[0].iso).toBe('2026-04-13');
    expect(result[6].iso).toBe('2026-04-19');
  });

  it('maps all entries to null when rows is empty', () => {
    const result = fillDateRange(mon, sun, []);
    for (const entry of result) {
      expect(entry.row).toBeNull();
    }
  });

  it('matches rows by scheduled_date', () => {
    const rows = [
      { scheduled_date: '2026-04-14', id: 's1', status: 'scheduled' },
      { scheduled_date: '2026-04-17', id: 's2', status: 'completed' },
    ];
    const result = fillDateRange(mon, sun, rows);

    // Tuesday (index 1) should match s1
    expect(result[1].row).toEqual(rows[0]);
    expect(result[1].iso).toBe('2026-04-14');

    // Thursday (index 4) should match s2
    expect(result[4].row).toEqual(rows[1]);

    // Other days should be null
    expect(result[0].row).toBeNull();
    expect(result[2].row).toBeNull();
    expect(result[3].row).toBeNull();
    expect(result[5].row).toBeNull();
    expect(result[6].row).toBeNull();
  });

  it('picks the first row when multiple rows share a date (stable)', () => {
    const rows = [
      { scheduled_date: '2026-04-15', id: 'first', status: 'scheduled' },
      { scheduled_date: '2026-04-15', id: 'second', status: 'scheduled' },
    ];
    const result = fillDateRange(mon, sun, rows);
    // Wednesday (index 2)
    expect(result[2].row).toEqual(rows[0]);
  });

  it('returns date objects matching each day via iso field', () => {
    const result = fillDateRange(mon, sun, []);
    // Use the iso field (locale-safe) rather than toISOString (UTC)
    expect(result[0].iso).toBe('2026-04-13');
    expect(result[3].iso).toBe('2026-04-16');
    // date object should be a Date instance
    expect(result[0].date).toBeInstanceOf(Date);
  });

  it('handles a single-day range', () => {
    const result = fillDateRange(mon, mon, []);
    expect(result).toHaveLength(1);
    expect(result[0].iso).toBe('2026-04-13');
  });
});
