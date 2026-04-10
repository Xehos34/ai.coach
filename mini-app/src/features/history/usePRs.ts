import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export function usePRs(userId: string, sessionIds: string[]) {
  return useQuery<Set<string>>({
    queryKey: ['prs', userId, sessionIds.slice().sort().join(',')],
    queryFn: async () => {
      if (sessionIds.length === 0) return new Set<string>();
      const { data, error } = await supabase
        .from('strength_benchmarks')
        .select('session_id')
        .eq('user_id', userId)
        .in('session_id', sessionIds)
        .not('session_id', 'is', null); // pre-Phase 3 rows have NULL session_id
      if (error) throw error;
      return new Set((data ?? []).map((r: any) => r.session_id));
    },
    enabled: !!userId && sessionIds.length > 0,
    staleTime: 60_000,
  });
}
