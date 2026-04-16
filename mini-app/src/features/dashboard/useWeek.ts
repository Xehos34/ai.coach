import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { startOfWeek, addDays, format } from 'date-fns';
import { fillDateRange, type DaySlot } from './fillDateRange';

export interface WeekSession {
  id: string;
  scheduled_date: string;
  status: string;
  day_name: string;
  day_number: number;
  week_number: number;
}

export interface WeekDay extends DaySlot<WeekSession> {
  session: WeekSession | null;
}

export interface WeekData {
  days: WeekDay[];
}

/**
 * Fetches workout sessions for the current ISO week (Mon-Sun).
 * Returns 7 DaySlots with session mapped or null for rest days.
 */
export function useWeek(userId: string | undefined, weekStart?: Date) {
  const monday = weekStart ?? startOfWeek(new Date(), { weekStartsOn: 1 });
  const sunday = addDays(monday, 6);
  const weekStartISO = format(monday, 'yyyy-MM-dd');
  const weekEndISO = format(sunday, 'yyyy-MM-dd');

  return useQuery<WeekData>({
    queryKey: ['week', userId, weekStartISO],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workout_sessions')
        .select('id, scheduled_date, status, day_name, day_number, week_number')
        .eq('user_id', userId!)
        .gte('scheduled_date', weekStartISO)
        .lte('scheduled_date', weekEndISO)
        .order('scheduled_date', { ascending: true });

      if (error) throw error;

      const slots = fillDateRange<WeekSession>(monday, sunday, data ?? []);
      const days: WeekDay[] = slots.map((slot) => ({
        ...slot,
        session: slot.row,
      }));

      return { days };
    },
  });
}
