import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { initDataRaw } = await req.json();
    if (!initDataRaw) {
      return new Response(JSON.stringify({ error: 'Missing initDataRaw' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const params = new URLSearchParams(initDataRaw);
    const hash = params.get('hash');
    if (!hash) {
      return new Response(JSON.stringify({ error: 'Invalid initData' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
    params.delete('hash');

    // Sort and join key=value pairs
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');

    const encoder = new TextEncoder();
    const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
    if (!botToken) throw new Error('TELEGRAM_BOT_TOKEN not configured');

    // HMAC-SHA256: secret = HMAC("WebAppData", BOT_TOKEN)
    const webAppDataKey = await crypto.subtle.importKey(
      'raw', encoder.encode('WebAppData'),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const secretBytes = await crypto.subtle.sign('HMAC', webAppDataKey, encoder.encode(botToken));

    // HMAC-SHA256: signature = HMAC(secret, dataCheckString)
    const dataKey = await crypto.subtle.importKey(
      'raw', secretBytes,
      { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const signatureBytes = await crypto.subtle.sign('HMAC', dataKey, encoder.encode(dataCheckString));
    const computedHash = Array.from(new Uint8Array(signatureBytes))
      .map(b => b.toString(16).padStart(2, '0')).join('');

    if (computedHash !== hash) {
      return new Response(JSON.stringify({ error: 'Invalid initData' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Timestamp freshness check (reject if > 3600 seconds old)
    const authDate = parseInt(params.get('auth_date') || '0');
    if (Math.floor(Date.now() / 1000) - authDate > 3600) {
      return new Response(JSON.stringify({ error: 'initData expired' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Parse Telegram user object
    const telegramUser = JSON.parse(params.get('user') || '{}');
    if (!telegramUser.id) {
      return new Response(JSON.stringify({ error: 'Missing user in initData' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Use service_role client — never expose to client-side
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Deterministic credentials derived from telegram_id
    // This pattern produces a real Supabase session with access_token + refresh_token
    // (NOT a hashed_token, NOT a magic link — those are one-time-use and not JWTs)
    const email = `tg${telegramUser.id}@telegram.local`;

    const userSecret = Deno.env.get('TELEGRAM_USER_SECRET');
    if (!userSecret) throw new Error('TELEGRAM_USER_SECRET not configured');

    // Derive deterministic password: HMAC-SHA256(key=userSecret, data=telegram_id)
    const secretKey = await crypto.subtle.importKey(
      'raw', encoder.encode(userSecret),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const pwBytes = await crypto.subtle.sign('HMAC', secretKey, encoder.encode(String(telegramUser.id)));
    const password = Array.from(new Uint8Array(pwBytes))
      .map(b => b.toString(16).padStart(2, '0')).join('');

    // Try sign-in first — if user exists, this succeeds immediately.
    // If user doesn't exist, create then sign in.
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!
    );
    let signInResult = await supabaseClient.auth.signInWithPassword({ email, password });

    let userId: string;
    if (signInResult.error) {
      // User doesn't exist yet — create with deterministic password
      const { data: newUserData, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { telegram_id: telegramUser.id, source: 'telegram' }
      });
      if (createError) throw createError;
      userId = newUserData!.user!.id;

      // Sign in after creation
      signInResult = await supabaseClient.auth.signInWithPassword({ email, password });
      if (signInResult.error) throw signInResult.error;
    } else {
      userId = signInResult.data.user!.id;
    }

    // Upsert public.users with Telegram identity (idempotent)
    // id is NOT NULL PRIMARY KEY referencing auth.users(id) — must be included explicitly.
    // Must surface errors: a silent failure here leaves later FK-referencing inserts broken.
    const { error: userUpsertError } = await supabaseAdmin.from('users').upsert({
      id: userId,
      telegram_id: telegramUser.id,
      telegram_username: telegramUser.username ?? null,
      first_name: telegramUser.first_name ?? null,
    }, { onConflict: 'id' });
    if (userUpsertError) {
      console.error('public.users upsert failed:', userUpsertError);
      throw new Error(`Failed to upsert user row: ${userUpsertError.message}`);
    }

    const sessionData = signInResult.data;
    if (!sessionData?.session) {
      throw new Error('Failed to create session');
    }

    return new Response(JSON.stringify({
      access_token: sessionData.session.access_token,
      refresh_token: sessionData.session.refresh_token,
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('validate-telegram error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
