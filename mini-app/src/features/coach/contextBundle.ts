import { supabase } from '@/lib/supabase';

export interface CoachContext {
  currentSession: {
    name: string;
    exercises: Array<{
      name: string;
      sets_completed: number;
      target_sets: number;
      logged_sets: Array<{ weight_kg: number; reps: number; rpe: number | null }>;
    }>;
    elapsed_minutes: number;
  };
  recentSessions: Array<{
    date: string;
    name: string;
    total_volume_kg: number;
    avg_rpe: number | null;
  }>;
  programSummary: {
    name: string;
    split: string | null;
    week_number: number | null;
    frequency: number;
  } | null;
  userProfile: {
    experience_level: string | null;
    primary_goal: string | null;
    injuries: string[] | null;
    available_equipment: string[] | null;
  } | null;
}

interface SessionExercise {
  target_sets: number;
  exercise: { name: string };
  workout_sets: Array<{
    completed: boolean;
    skipped: boolean;
    weight_kg: number | null;
    reps: number | null;
    rpe: number | null;
  }>;
}

interface SessionData {
  session_name?: string;
  name?: string;
  started_at?: string;
  workout_exercises: SessionExercise[];
}

/**
 * Build a concise context bundle for the coach-chat Edge Function.
 * Pulls current session state from the already-loaded session object,
 * then fetches recent history, active program, and user profile from Supabase.
 */
export async function buildContextBundle(
  session: SessionData,
  userId: string
): Promise<CoachContext> {
  const sessionName =
    (session.name as string) || (session.session_name as string) || 'Workout';

  // Map current exercises to concise format
  const exercises = session.workout_exercises.map((we) => {
    const completedSets = we.workout_sets.filter(
      (s) => s.completed && !s.skipped
    );
    return {
      name: we.exercise.name,
      sets_completed: completedSets.length,
      target_sets: we.target_sets,
      logged_sets: completedSets.map((s) => ({
        weight_kg: s.weight_kg ?? 0,
        reps: s.reps ?? 0,
        rpe: s.rpe,
      })),
    };
  });

  // Elapsed minutes
  const elapsedMinutes = session.started_at
    ? Math.floor((Date.now() - new Date(session.started_at).getTime()) / 60_000)
    : 0;

  // Parallel fetches for context data
  const [recentRes, programRes, profileRes] = await Promise.all([
    supabase
      .from('workout_sessions')
      .select('id, session_name, scheduled_date, total_volume_kg, avg_rpe')
      .eq('user_id', userId)
      .eq('status', 'completed')
      .order('scheduled_date', { ascending: false })
      .limit(5),
    supabase
      .from('workout_programs')
      .select('name, split_type, current_week, training_frequency')
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle(),
    supabase
      .from('user_profiles')
      .select('experience_level, primary_goal, injuries, available_equipment')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);

  const recentSessions = (recentRes.data ?? []).map(
    (s: {
      session_name: string;
      scheduled_date: string;
      total_volume_kg: number;
      avg_rpe: number | null;
    }) => ({
      date: s.scheduled_date,
      name: s.session_name,
      total_volume_kg: s.total_volume_kg ?? 0,
      avg_rpe: s.avg_rpe,
    })
  );

  const programSummary = programRes.data
    ? {
        name: programRes.data.name as string,
        split: (programRes.data.split_type as string) ?? null,
        week_number: (programRes.data.current_week as number) ?? null,
        frequency: (programRes.data.training_frequency as number) ?? 3,
      }
    : null;

  const userProfile = profileRes.data
    ? {
        experience_level:
          (profileRes.data.experience_level as string) ?? null,
        primary_goal: (profileRes.data.primary_goal as string) ?? null,
        injuries: (profileRes.data.injuries as string[]) ?? null,
        available_equipment:
          (profileRes.data.available_equipment as string[]) ?? null,
      }
    : null;

  return {
    currentSession: {
      name: sessionName,
      exercises,
      elapsed_minutes: elapsedMinutes,
    },
    recentSessions,
    programSummary,
    userProfile,
  };
}
