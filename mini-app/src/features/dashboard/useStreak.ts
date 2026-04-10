import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { subDays, format } from 'date-fns';

export function useStreak(userId: string | undefined) {
  return useQuery({
    queryKey: ['dashboard', 'streak', userId],
    enabled: !!userId,
    queryFn: async (): Promise<number> => {
      const fromDate = format(subDays(new Date(), 14), 'yyyy-MM-dd');
      const { data, error } = await supabase
        .from('workout_sessions')
        .select('scheduled_date, status, completed_at')
        .eq('user_id', userId)
        .gte('scheduled_date', fromDate)
        .order('scheduled_date', { ascending: false });
      if (error) throw error;

      // Walk backwards from today: break on the first scheduled-but-not-completed training day
      let streak = 0;
      for (const row of (data ?? [])) {
        if (row.status === 'completed') streak += 1;
        else if (row.status === 'scheduled') break; // missed day
        // 'rescheduled' / 'skipped' break the streak too
        else break;
      }
      return streak;
    },
  });
}
