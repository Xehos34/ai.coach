import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface ProgramWeekRow {
  weekNumber: number;
  planned: number;
  completed: number;
  volumeKg: number;
  isCurrent: boolean;
}

export function useProgramWeeks(userId: string | undefined, programId: string | undefined, currentWeek?: number) {
  return useQuery<ProgramWeekRow[]>({
    queryKey: ['dashboard', 'programWeeks', userId, programId],
    enabled: !!userId && !!programId,
    staleTime: 60_000,
    queryFn: async () => {
      // Pull each session with its nested sets so we can aggregate volume per week
      // in one round trip. The embed uses the explicit FK name because
      // workout_sessions has two paths to workout_exercises.
      const { data, error } = await supabase
        .from('workout_sessions')
        .select(
          'id, week_number, status, workout_exercises!workout_exercises_session_id_fkey(workout_sets(weight_kg, reps, completed))',
        )
        .eq('user_id', userId!)
        .eq('program_id', programId!);
      if (error) throw error;

      type SetRow = { weight_kg: number | null; reps: number | null; completed: boolean | null };
      type SessionRow = {
        week_number: number | null;
        status: string | null;
        workout_exercises?: Array<{ workout_sets?: SetRow[] }> | null;
      };

      const byWeek = new Map<number, { planned: number; completed: number; volumeKg: number }>();
      for (const row of (data as unknown as SessionRow[]) ?? []) {
        const wk = row.week_number ?? null;
        if (wk == null) continue;
        if (!byWeek.has(wk)) byWeek.set(wk, { planned: 0, completed: 0, volumeKg: 0 });
        const agg = byWeek.get(wk)!;
        agg.planned += 1;
        if (row.status === 'completed') agg.completed += 1;
        for (const we of row.workout_exercises ?? []) {
          for (const s of we.workout_sets ?? []) {
            if (!s.completed) continue;
            const w = s.weight_kg ?? 0;
            const r = s.reps ?? 0;
            agg.volumeKg += w * r;
          }
        }
      }

      return [...byWeek.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([weekNumber, v]) => ({
          weekNumber,
          planned: v.planned,
          completed: v.completed,
          volumeKg: Math.round(v.volumeKg),
          isCurrent: weekNumber === currentWeek,
        }));
    },
  });
}
