import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface UncheckSetInput {
  setId: string;
  sessionId: string;
}

interface CachedSet {
  id: string;
  completed: boolean;
  rpe: number | null;
  [key: string]: unknown;
}

interface CachedSession {
  workout_exercises: Array<{
    workout_sets: CachedSet[];
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}

export function useUncheckSet() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (input: UncheckSetInput) => {
      // Soft uncheck: UPDATE completed=false, rpe=null
      // Preserves the user's typed weight/reps (non-destructive).
      const { data, error } = await supabase
        .from('workout_sets')
        .update({ completed: false, rpe: null })
        .eq('id', input.setId)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    onMutate: async (input: UncheckSetInput) => {
      await qc.cancelQueries({ queryKey: ['session', input.sessionId] });
      const previous = qc.getQueryData(['session', input.sessionId]);

      // Optimistic flip: mark as uncompleted so progress bar decrements immediately
      qc.setQueryData(['session', input.sessionId], (old: CachedSession | undefined) => {
        if (!old) return old;
        const next = structuredClone(old);
        for (const we of next.workout_exercises) {
          const idx = we.workout_sets.findIndex((s) => s.id === input.setId);
          if (idx !== -1) {
            we.workout_sets[idx] = {
              ...we.workout_sets[idx],
              completed: false,
              rpe: null,
            };
            break;
          }
        }
        return next;
      });

      return { previous };
    },

    onError: (
      _err: unknown,
      input: UncheckSetInput,
      ctx: { previous: unknown } | undefined
    ) => {
      if (ctx?.previous) {
        qc.setQueryData(['session', input.sessionId], ctx.previous);
      }
    },

    onSettled: (_data: unknown, _err: unknown, input: UncheckSetInput) => {
      qc.invalidateQueries({ queryKey: ['session', input.sessionId] });
    },
  });
}
