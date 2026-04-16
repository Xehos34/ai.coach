import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface MuscleWorkRow {
  muscle: string;
  volumeKg: number;
  sessions: number;
  rank: number;
}

export function useMuscleWork(userId: string | undefined) {
  return useQuery<MuscleWorkRow[]>({
    queryKey: ['dashboard', 'muscleWork', userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_muscle_work_7d', {
        p_user_id: userId!,
      });
      if (error) throw error;

      const raw = data as { muscle: string; volume_kg: number; sessions: number; rank: number }[];
      return raw.map((r) => ({
        muscle: r.muscle,
        volumeKg: r.volume_kg,
        sessions: r.sessions,
        rank: r.rank,
      }));
    },
  });
}
