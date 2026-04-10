import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

interface HistoryPoint {
  date: string;
  e1rm_kg: number;
  session_id: string;
}

export function useExerciseHistory(userId: string, exerciseId: string | null) {
  return useQuery<HistoryPoint[]>({
    queryKey: ['exerciseHistory', userId, exerciseId],
    queryFn: async () => {
      if (!exerciseId) return [];
      const { data, error } = await supabase
        .from('workout_sets')
        .select(`
          weight_kg, reps, logged_at,
          workout_exercise:workout_exercises!inner(
            exercise_id,
            session:workout_sessions!inner(id, user_id, completed_at)
          )
        `)
        .eq('workout_exercise.exercise_id', exerciseId)
        .eq('workout_exercise.session.user_id', userId)
        .eq('set_type', 'working')
        .eq('completed', true)
        .order('logged_at', { ascending: true });
      if (error) throw error;

      // Group by session and compute best e1RM per session (Epley)
      const bySession = new Map<string, HistoryPoint>();
      for (const row of data as any[]) {
        const sid = row.workout_exercise.session.id;
        const e1rm = row.weight_kg * (1 + row.reps / 30);
        const existing = bySession.get(sid);
        if (!existing || e1rm > existing.e1rm_kg) {
          bySession.set(sid, {
            date: row.workout_exercise.session.completed_at ?? row.logged_at,
            e1rm_kg: Math.round(e1rm * 10) / 10,
            session_id: sid,
          });
        }
      }
      return Array.from(bySession.values()).sort((a, b) => a.date.localeCompare(b.date));
    },
    enabled: !!exerciseId && !!userId,
    staleTime: 60_000,
  });
}
