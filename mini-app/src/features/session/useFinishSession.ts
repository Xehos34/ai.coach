import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface FinalizeRow {
  exercise_id: string;
  max_e1rm_kg: number;
  source_weight: number;
  source_reps: number;
  is_new_pr: boolean;
}

export interface FinalizeResult {
  session_id: string;
  rows: FinalizeRow[];
  new_prs_count: number;
  new_pr_exercise_ids: string[];
}

export function useFinishSession() {
  const qc = useQueryClient();
  return useMutation<FinalizeResult, Error, string>({
    mutationFn: async (sessionId: string) => {
      // finalize_workout_session() itself marks status='completed',
      // sets completed_at=NOW(), computes duration_minutes, and writes
      // strength_benchmarks. No separate UPDATE needed.
      const { data, error } = await supabase.rpc('finalize_workout_session', {
        p_session_id: sessionId,
      });
      if (error) throw error;
      const rows = (data ?? []) as FinalizeRow[];
      const prRows = rows.filter((r) => r.is_new_pr);
      return {
        session_id: sessionId,
        rows,
        new_prs_count: prRows.length,
        new_pr_exercise_ids: prRows.map((r) => r.exercise_id),
      };
    },
    onSuccess: (_res, sessionId) => {
      qc.invalidateQueries({ queryKey: ['session', sessionId] });
      qc.invalidateQueries({ queryKey: ['today'] });
      qc.invalidateQueries({ queryKey: ['history'] });
      // DASH-07: refresh all dashboard widgets + week calendar after finishing workout
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['week'] });
    },
  });
}
