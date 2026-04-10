import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface LogSetInput {
  sessionId: string;
  workoutExerciseId: string;
  userId: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  rpe: number;
  restSeconds: number;
}

export function useLogSet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: LogSetInput) => {
      const { data: setRow, error: setErr } = await supabase
        .from('workout_sets')
        .insert({
          workout_exercise_id: input.workoutExerciseId,
          user_id: input.userId, // REQUIRED - RLS denormalized user_id
          set_number: input.setNumber,
          weight_kg: input.weightKg,
          reps: input.reps,
          rpe: input.rpe,
          set_type: 'working',
          completed: true,
          skipped: false,
        })
        .select()
        .single();
      if (setErr) throw setErr;

      // Deactivate any existing active timer (UNIQUE partial index enforces one).
      // rest_timers uses skipped_at TIMESTAMPTZ, NOT a boolean skipped column.
      await supabase
        .from('rest_timers')
        .update({ skipped_at: new Date().toISOString() })
        .eq('user_id', input.userId)
        .is('notified_at', null)
        .is('skipped_at', null);

      const expiresAt = new Date(Date.now() + input.restSeconds * 1000).toISOString();
      const { data: timerRow, error: timerErr } = await supabase
        .from('rest_timers')
        .insert({
          user_id: input.userId,
          session_id: input.sessionId,
          workout_exercise_id: input.workoutExerciseId,
          set_number: input.setNumber,
          expires_at: expiresAt,
          rest_seconds: input.restSeconds,
        })
        .select()
        .single();
      if (timerErr) throw timerErr;

      return { setRow, timerRow };
    },
    onMutate: async (input: LogSetInput) => {
      await qc.cancelQueries({ queryKey: ['session', input.sessionId] });
      const previous = qc.getQueryData(['session', input.sessionId]);
      qc.setQueryData(['session', input.sessionId], (old: Record<string, unknown> | undefined) => {
        if (!old) return old;
        const next = structuredClone(old);
        const we = (next.workout_exercises as Record<string, unknown>[]).find(
          (x) => x.id === input.workoutExerciseId
        );
        if (we) {
          (we.workout_sets as Record<string, unknown>[]).push({
            id: `optimistic-${Date.now()}`,
            workout_exercise_id: input.workoutExerciseId,
            set_number: input.setNumber,
            weight_kg: input.weightKg,
            reps: input.reps,
            rpe: input.rpe,
            set_type: 'working',
            completed: true,
            skipped: false,
            logged_at: new Date().toISOString(),
            _optimistic: true,
          });
        }
        return next;
      });
      return { previous };
    },
    onError: (
      _err: unknown,
      input: LogSetInput,
      ctx: { previous: unknown } | undefined
    ) => {
      if (ctx?.previous) {
        qc.setQueryData(['session', input.sessionId], ctx.previous);
      }
    },
    onSettled: (_data: unknown, _err: unknown, input: LogSetInput) => {
      qc.invalidateQueries({ queryKey: ['session', input.sessionId] });
      qc.invalidateQueries({ queryKey: ['restTimer', input.userId] });
    },
  });
}
