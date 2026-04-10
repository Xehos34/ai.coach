import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

// text-only mode: zeros vector makes the vector term ~0, so trigram RRF dominates
const ZERO_VEC = Array(1536).fill(0);

export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export interface ExerciseSearchRow {
  id: string;
  name: string;
  muscle_group_primary: string;
  equipment_required: string[] | null;
  difficulty: string;
  video_url: string | null;
  similarity: number;
}

export function useExerciseSearch(query: string, muscleFilter?: string) {
  const debouncedQuery = useDebouncedValue(query, 300);
  return useQuery<ExerciseSearchRow[]>({
    queryKey: ['exerciseSearch', debouncedQuery, muscleFilter ?? ''],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('hybrid_exercise_search', {
        query_embedding: ZERO_VEC,
        query_text: debouncedQuery,
        match_threshold: 0.3,
        match_count: 20,
      });
      if (error) throw error;
      const rows = (data ?? []) as ExerciseSearchRow[];
      // client-side muscle filter (RPC does not support muscle_filter param)
      if (muscleFilter) {
        return rows.filter((r) => r.muscle_group_primary === muscleFilter);
      }
      return rows;
    },
    enabled: debouncedQuery.trim().length > 0,
    staleTime: 60_000,
  });
}
