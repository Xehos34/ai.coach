// Invoked by pg_cron rest-timer dispatcher (migration 010).
// Body: { timer_id: string }
// Env: TELEGRAM_BOT_TOKEN, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405);
  }

  try {
    const { timer_id } = await req.json();
    if (!timer_id) {
      return json({ error: 'timer_id_required' }, 400);
    }

    const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!botToken || !supabaseUrl || !serviceKey) {
      throw new Error('missing required environment variables');
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const { data: timer, error } = await admin
      .from('rest_timers')
      .select('id, user_id, session_id, notified_at, skipped_at, users!inner(telegram_id)')
      .eq('id', timer_id)
      .is('notified_at', null)
      .is('skipped_at', null)
      .maybeSingle();

    if (error) throw error;
    if (!timer) {
      return json({ ok: true, skipped: 'already_notified_or_missing' });
    }

    const telegramId = (timer as any).users?.telegram_id;
    if (!telegramId) {
      throw new Error('user telegram_id missing');
    }

    const telegramResponse = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: telegramId,
        text: 'Rest over - next set ready',
      }),
    });

    if (!telegramResponse.ok) {
      throw new Error(`telegram ${telegramResponse.status}: ${await telegramResponse.text()}`);
    }

    const { error: updateError } = await admin
      .from('rest_timers')
      .update({ notified_at: new Date().toISOString() })
      .eq('id', timer_id);

    if (updateError) throw updateError;

    return json({ ok: true, timer_id });
  } catch (error) {
    console.error('telegram-notify error:', error);
    return json({ error: String(error) }, 500);
  }
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
