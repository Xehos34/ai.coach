import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export function useSession(sessionId: string) {
  return useQuery({
    queryKey: ['session', sessionId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workout_sessions')
        .select(`
          *,
          workout_exercises!workout_exercises_session_id_fkey (
            *,
            exercise:exercises ( id, name, video_url, muscle_group_primary, equipment_required, form_cues, description, difficulty ),
            workout_sets ( * )
          )
        `)
        .eq('id', sessionId)
        .single();
      if (error) throw error;
      // Sort nested arrays deterministically
      data.workout_exercises.sort(
        (a: Record<string, unknown>, b: Record<string, unknown>) =>
          (a.order_in_session as number) - (b.order_in_session as number)
      );
      data.workout_exercises.forEach((we: Record<string, unknown>) => {
        (we.workout_sets as Record<string, unknown>[]).sort(
          (a, b) => (a.set_number as number) - (b.set_number as number)
        );
      });
      return data;
    },
    enabled: !!sessionId,
    staleTime: 30_000,
  });
}
