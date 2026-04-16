import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface UpdateSetInput {
  setId: string;
  sessionId: string;
  patch: Partial<{
    weight_kg: number;
    reps: number;
    rpe: number;
    completed: boolean;
  }>;
}

interface CachedSet {
  id: string;
  weight_kg?: number | null;
  reps?: number | null;
  rpe?: number | null;
  completed?: boolean;
  [key: string]: unknown;
}

interface CachedSession {
  workout_exercises: Array<{
    workout_sets: CachedSet[];
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}

export function useUpdateSet() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (input: UpdateSetInput) => {
      const { data, error } = await supabase
        .from('workout_sets')
        .update(input.patch)
        .eq('id', input.setId)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    onMutate: async (input: UpdateSetInput) => {
      await qc.cancelQueries({ queryKey: ['session', input.sessionId] });
      const previous = qc.getQueryData(['session', input.sessionId]);

      qc.setQueryData(['session', input.sessionId], (old: CachedSession | undefined) => {
        if (!old) return old;
        const next = structuredClone(old);
        for (const we of next.workout_exercises) {
          const idx = we.workout_sets.findIndex((s) => s.id === input.setId);
          if (idx !== -1) {
            we.workout_sets[idx] = { ...we.workout_sets[idx], ...input.patch };
            break;
          }
        }
        return next;
      });

      return { previous };
    },

    onError: (
      _err: unknown,
      input: UpdateSetInput,
      ctx: { previous: unknown } | undefined
    ) => {
      if (ctx?.previous) {
        qc.setQueryData(['session', input.sessionId], ctx.previous);
      }
    },

    onSettled: (_data: unknown, _err: unknown, input: UpdateSetInput) => {
      // Same invalidation shape as useLogSet for parity
      qc.invalidateQueries({ queryKey: ['session', input.sessionId] });
    },
  });
}
