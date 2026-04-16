import { eachDayOfInterval, format } from 'date-fns';

export interface DaySlot<T> {
  date: Date;
  iso: string;
  row: T | null;
}

/**
 * Returns one entry per day in [start, end] inclusive.
 * Each entry carries the first matching row (by `scheduled_date`) or null.
 */
export function fillDateRange<T extends { scheduled_date: string }>(
  start: Date,
  end: Date,
  rows: T[],
): DaySlot<T>[] {
  const byDate = new Map<string, T>();
  for (const r of rows) {
    // First match wins (stable)
    if (!byDate.has(r.scheduled_date)) {
      byDate.set(r.scheduled_date, r);
    }
  }

  return eachDayOfInterval({ start, end }).map((date) => {
    const iso = format(date, 'yyyy-MM-dd');
    return { date, iso, row: byDate.get(iso) ?? null };
  });
}
