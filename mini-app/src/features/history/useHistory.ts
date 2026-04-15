import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface HistoryRow {
  id: string;
  day_name: string;
  day_number: number;
  week_number: number;
  completed_at: string | null;
  started_at: string | null;
  duration_minutes: number | null;
  session_rpe: number | null;
  total_sets: number;
}

export function useHistory(userId: string, pageSize = 50) {
  return useQuery<HistoryRow[]>({
    queryKey: ['history', userId, pageSize],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workout_sessions')
        .select(`
          id, day_name, day_number, week_number,
          completed_at, started_at, duration_minutes, session_rpe,
          workout_exercises!workout_exercises_session_id_fkey ( workout_sets ( id, completed, skipped ) )
        `)
        .eq('user_id', userId)
        .eq('status', 'completed')
        .order('completed_at', { ascending: false })
        .limit(pageSize);
      if (error) throw error;
      return (data as any[]).map((s) => ({
        id: s.id,
        day_name: s.day_name,
        day_number: s.day_number,
        week_number: s.week_number,
        completed_at: s.completed_at,
        started_at: s.started_at,
        duration_minutes: s.duration_minutes,
        session_rpe: s.session_rpe,
        total_sets: (s.workout_exercises ?? []).reduce(
          (acc: number, we: any) =>
            acc + (we.workout_sets ?? []).filter((x: any) => x.completed && !x.skipped).length,
          0,
        ),
      }));
    },
    enabled: !!userId,
    staleTime: 60_000,
  });
}
