import { supabase } from '@/lib/supabase';

export async function startSession(sessionId: string): Promise<void> {
  const { error } = await supabase
    .from('workout_sessions')
    .update({ status: 'in_progress', started_at: new Date().toISOString() })
    .eq('id', sessionId);
  if (error) throw new Error(`${error.code}: ${error.message} (${error.details ?? ''})`);
}
