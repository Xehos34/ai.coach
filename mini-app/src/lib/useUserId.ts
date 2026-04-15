import { useState, useEffect } from 'react';
import { supabase } from './supabase';

/**
 * Returns the authenticated user's ID from Supabase auth session.
 * Replaces direct useLaunchParams() calls that pulled userId from Telegram initData.
 */
export function useUserId(): string {
  const [userId, setUserId] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setUserId(data.user.id);
    });
  }, []);

  return userId;
}
