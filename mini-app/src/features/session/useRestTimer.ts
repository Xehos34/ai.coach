import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export function useRestTimer(userId: string) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['restTimer', userId],
    queryFn: async () => {
      const { data } = await supabase
        .from('rest_timers')
        .select('*')
        .eq('user_id', userId)
        .is('notified_at', null)
        .is('skipped_at', null)
        .maybeSingle();
      return data;
    },
    enabled: !!userId,
    refetchInterval: 5_000,
  });

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!query.data) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [query.data?.id]);

  const remainingSeconds = query.data
    ? Math.max(0, Math.ceil((new Date(query.data.expires_at).getTime() - now) / 1000))
    : 0;

  const skip = useMutation({
    mutationFn: async (timerId: string) => {
      const { error } = await supabase
        .from('rest_timers')
        .update({ skipped_at: new Date().toISOString() })
        .eq('id', timerId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['restTimer', userId] }),
  });

  const extend = useMutation({
    mutationFn: async ({
      timerId,
      seconds,
      currentExpiresAt,
    }: {
      timerId: string;
      seconds: number;
      currentExpiresAt: string;
    }) => {
      const newExpires = new Date(
        new Date(currentExpiresAt).getTime() + seconds * 1000
      ).toISOString();
      const { error } = await supabase
        .from('rest_timers')
        .update({ expires_at: newExpires })
        .eq('id', timerId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['restTimer', userId] }),
  });

  return { timer: query.data, remainingSeconds, skip, extend, isLoading: query.isLoading };
}
