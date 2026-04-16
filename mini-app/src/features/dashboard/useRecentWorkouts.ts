import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface RecentWorkout {
  id: string;
  dayName: string;
  completedAt: string;
  durationMin: number;
  totalVolumeKg: number;
  exerciseCount: number;
  hadPr: boolean;
}

export function useRecentWorkouts(userId: string | undefined, limit = 3) {
  return useQuery<RecentWorkout[]>({
    queryKey: ['dashboard', 'recentWorkouts', userId, limit],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async () => {
      // Fetch completed sessions
      const { data: sessions, error: sErr } = await supabase
        .from('workout_sessions')
        .select('id, day_name, completed_at, duration_minutes')
        .eq('user_id', userId!)
        .eq('status', 'completed')
        .order('completed_at', { ascending: false })
        .limit(limit);

      if (sErr) throw sErr;
      if (!sessions || sessions.length === 0) return [];

      const sessionIds = sessions.map((s) => s.id);

      // Fetch aggregates: exercise count + total volume per session
      const { data: exercises, error: eErr } = await supabase
        .from('workout_exercises')
        .select('session_id, id, workout_sets(weight_kg, reps, completed, skipped)')
        .in('session_id', sessionIds);

      if (eErr) throw eErr;

      // Check for PRs per session
      const { data: prs, error: pErr } = await supabase
        .from('strength_benchmarks')
        .select('session_id')
        .in('session_id', sessionIds);

      if (pErr) throw pErr;

      const prSessionIds = new Set((prs ?? []).map((p) => p.session_id));

      // Build aggregates per session
      const aggMap = new Map<string, { exerciseCount: number; totalVolume: number }>();
      for (const ex of exercises ?? []) {
        const sid = ex.session_id;
        if (!aggMap.has(sid)) aggMap.set(sid, { exerciseCount: 0, totalVolume: 0 });
        const agg = aggMap.get(sid)!;
        agg.exerciseCount += 1;
        const sets = ex.workout_sets as unknown as { weight_kg: number; reps: number; completed: boolean; skipped: boolean }[];
        for (const s of sets ?? []) {
          if (s.completed && !s.skipped) {
            agg.totalVolume += (s.weight_kg ?? 0) * (s.reps ?? 0);
          }
        }
      }

      return sessions.map((s) => {
        const agg = aggMap.get(s.id) ?? { exerciseCount: 0, totalVolume: 0 };
        return {
          id: s.id,
          dayName: s.day_name,
          completedAt: s.completed_at,
          durationMin: s.duration_minutes ?? 0,
          totalVolumeKg: Math.round(agg.totalVolume),
          exerciseCount: agg.exerciseCount,
          hadPr: prSessionIds.has(s.id),
        };
      });
    },
  });
}
