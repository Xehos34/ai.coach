import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface RecommendedWeightRow {
  recommended_kg: number;
  rule_applied: string;
  last_3_rpes: number[] | null;
  source: string;
}

export function useAutoProgression(
  userId: string,
  exerciseId: string,
  prescribedKg: number
) {
  return useQuery({
    queryKey: ['recommendedWeight', userId, exerciseId, prescribedKg],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_recommended_weight', {
        p_user_id: userId,
        p_exercise_id: exerciseId,
        p_prescribed_kg: prescribedKg,
      });
      if (error) throw error;
      // RPC returns TABLE(recommended_kg, rule_applied, last_3_rpes, source)
      // Supabase wraps TABLE returns as an array of rows; take the first.
      const row = (data as RecommendedWeightRow[] | null)?.[0] ?? null;
      return row;
    },
    enabled: !!userId && !!exerciseId,
    staleTime: 60_000,
  });
}
