import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export function useSessionDetail(sessionId: string) {
  return useQuery({
    queryKey: ['sessionDetail', sessionId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workout_sessions')
        .select(`
          *,
          workout_exercises!workout_exercises_session_id_fkey (
            *,
            exercise:exercises ( id, name, muscle_group_primary, equipment_required, video_url ),
            workout_sets ( * )
          )
        `)
        .eq('id', sessionId)
        .single();
      if (error) throw error;
      // Sort exercises by order_in_session (NOT order_index)
      data.workout_exercises.sort(
        (a: any, b: any) => a.order_in_session - b.order_in_session,
      );
      data.workout_exercises.forEach((we: any) =>
        we.workout_sets.sort((a: any, b: any) => a.set_number - b.set_number),
      );
      return data;
    },
    enabled: !!sessionId,
    staleTime: 30_000,
  });
}
