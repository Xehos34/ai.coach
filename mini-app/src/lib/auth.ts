import { supabase } from './supabase';

export interface TelegramAuthResponse {
  access_token: string;
  refresh_token: string;
  user_id?: string;
}

export async function validateAndGetSession(initDataRaw: string): Promise<TelegramAuthResponse> {
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/validate-telegram`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initDataRaw }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`validate-telegram ${res.status}: ${body}`);
  }
  return (await res.json()) as TelegramAuthResponse;
}

export async function installSession(tokens: TelegramAuthResponse): Promise<void> {
  const { error } = await supabase.auth.setSession({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
  });
  if (error) throw error;
}
