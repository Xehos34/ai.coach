import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface StreakData {
  weeks: number;
  currentWeekProgress: number;
  required: number;
}

/**
 * Weekly-completion streak backed by get_weekly_streak RPC.
 * Replaces the legacy day-consecutive streak logic entirely.
 */
export function useStreak(userId: string | undefined) {
  return useQuery<StreakData>({
    queryKey: ['dashboard', 'streak', userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_weekly_streak', {
        p_user_id: userId!,
      });
      if (error) throw error;

      const raw = data as { weeks: number; current_week_progress: number; required: number };
      return {
        weeks: raw.weeks,
        currentWeekProgress: raw.current_week_progress,
        required: raw.required,
      };
    },
  });
}
