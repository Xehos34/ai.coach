import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { startOfWeek } from 'date-fns';

export interface PersonalRecord {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  oneRepMaxKg: number;
  sourceWeightKg: number;
  sourceReps: number;
  benchmarkDate: string;
  isNew: boolean;
}

export function usePersonalRecords(userId: string | undefined) {
  return useQuery<PersonalRecord[]>({
    queryKey: ['dashboard', 'personalRecords', userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('strength_benchmarks')
        .select('id, exercise_id, one_rep_max_kg, source_weight_kg, source_reps, benchmark_date, exercises(id, name, muscle_group_primary)')
        .eq('user_id', userId!)
        .order('benchmark_date', { ascending: false })
        .limit(50);

      if (error) throw error;
      if (!data) return [];

      const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });

      // Dedup: keep latest per exercise_id (data is sorted by benchmark_date desc)
      const seen = new Set<string>();
      const unique: typeof data = [];
      for (const row of data) {
        if (!seen.has(row.exercise_id)) {
          seen.add(row.exercise_id);
          unique.push(row);
        }
      }

      // Sort by 1RM desc, take top 4
      unique.sort((a, b) => b.one_rep_max_kg - a.one_rep_max_kg);
      const top4 = unique.slice(0, 4);

      return top4.map((row) => {
        const ex = row.exercises as unknown as { id: string; name: string; muscle_group_primary: string } | null;
        return {
          id: row.id,
          exerciseId: row.exercise_id,
          exerciseName: ex?.name ?? 'Unknown',
          muscleGroup: ex?.muscle_group_primary ?? '',
          oneRepMaxKg: row.one_rep_max_kg,
          sourceWeightKg: row.source_weight_kg,
          sourceReps: row.source_reps,
          benchmarkDate: row.benchmark_date,
          isNew: new Date(row.benchmark_date) >= weekStart,
        };
      });
    },
  });
}
