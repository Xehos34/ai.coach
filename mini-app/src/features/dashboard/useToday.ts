import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { format } from 'date-fns';

export interface Session {
  id: string;
  day_name: string;
  day_number: number;
  week_number: number;
  status: string;
}

export interface Program {
  id: string;
  program_name: string;
  weeks_duration: number;
  current_week?: number;
  status?: string;
}

export type TodayState =
  | { state: 'loading' }
  | { state: 'scheduled'; session: Session; exerciseCount: number; program: Program }
  | { state: 'in_progress'; session: Session; exerciseCount: number; program: Program }
  | { state: 'rest'; nextDay: string; program: Program }
  | { state: 'generating' }
  | { state: 'ready'; program: Program }
  | { state: 'no_program' };

export function useToday(userId: string | undefined) {
  return useQuery({
    queryKey: ['dashboard', 'today', userId],
    enabled: !!userId,
    queryFn: async (): Promise<TodayState> => {
      // 1. Find the user's active program
      const { data: program, error: pErr } = await supabase
        .from('workout_programs')
        .select('id, program_name, weeks_duration, current_week, status')
        .eq('user_id', userId)
        .in('status', ['active', 'generating', 'ready'])
        .order('start_date', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (pErr) throw pErr;
      if (!program) return { state: 'no_program' };
      if (program.status === 'generating') return { state: 'generating' };

      // 2. Today's session
      const today = format(new Date(), 'yyyy-MM-dd');
      const { data: session, error: sErr } = await supabase
        .from('workout_sessions')
        // Disambiguate the embed: workout_sessions has two FKs touching
        // workout_exercises (reverse session_id + forward current_exercise_id),
        // so PostgREST needs the explicit constraint name.
        .select('id, day_name, day_number, week_number, status, workout_exercises!workout_exercises_session_id_fkey(count)')
        .eq('user_id', userId)
        .eq('scheduled_date', today)
        .in('status', ['scheduled', 'in_progress'])
        .maybeSingle();
      if (sErr) throw sErr;

      if (!session) {
        // rest day lookup — next scheduled session after today
        const { data: next } = await supabase
          .from('workout_sessions')
          .select('day_name, scheduled_date')
          .eq('user_id', userId)
          .eq('status', 'scheduled')
          .gt('scheduled_date', today)
          .order('scheduled_date', { ascending: true })
          .limit(1)
          .maybeSingle();
        if (program.status === 'ready') return { state: 'ready', program };
        return { state: 'rest', nextDay: next?.day_name ?? 'unknown', program };
      }

      const exerciseCount = (session as any).workout_exercises?.[0]?.count ?? 0;
      if (session.status === 'in_progress') {
        return { state: 'in_progress', session, exerciseCount, program };
      }
      return { state: 'scheduled', session, exerciseCount, program };
    },
  });
}
