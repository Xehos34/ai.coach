import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

interface RescheduleParams {
  sessionId: string;
  newDate: string; // ISO yyyy-MM-dd
}

/**
 * Calls the `reschedule_session` RPC then invalidates dashboard queries
 * so WeekCalendar, stat tiles, and today card all refresh.
 */
export function useRescheduleSession() {
  const qc = useQueryClient();

  return useMutation<void, Error, RescheduleParams>({
    mutationFn: async ({ sessionId, newDate }) => {
      const { error } = await supabase.rpc('reschedule_session', {
        p_session_id: sessionId,
        p_new_date: newDate,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['week'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['today'] });
    },
  });
}
