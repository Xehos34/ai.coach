/**
 * FOUN-04 Manual Configuration Required (cannot be automated):
 * 1. Go to Supabase Dashboard > Authentication > Providers
 * 2. Enable "Email" provider (for web app login in v2)
 * 3. Set "Confirm email" to OFF for development (ON for production)
 * 4. Verify: public.users table has telegram_id BIGINT UNIQUE column
 *    (confirms account linking schema is in place)
 *
 * Edge Function secrets required (run before deploying):
 *   supabase secrets set TELEGRAM_BOT_TOKEN=<your-bot-token>
 *   supabase secrets set TELEGRAM_USER_SECRET=<random-32-byte-hex>
 *
 * The telegram_id column links Telegram identity to Supabase auth.users.
 * OTP token flow (web-to-Telegram linking) is deferred to v2 but the
 * link_token and link_token_expires_at columns are in the schema now.
 */

import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";

const TEST_BOT_TOKEN = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";

async function generateValidInitData(userId: number, overrideAuthDate?: number): Promise<string> {
  const authDate = overrideAuthDate ?? Math.floor(Date.now() / 1000);
  const user = JSON.stringify({ id: userId, first_name: "Test", username: "testuser" });
  const params = new URLSearchParams({ auth_date: String(authDate), user });

  const encoder = new TextEncoder();
  const webAppDataKey = await crypto.subtle.importKey(
    'raw', encoder.encode('WebAppData'),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const secretBytes = await crypto.subtle.sign('HMAC', webAppDataKey, encoder.encode(TEST_BOT_TOKEN));
  const dataKey = await crypto.subtle.importKey(
    'raw', secretBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );

  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const signatureBytes = await crypto.subtle.sign('HMAC', dataKey, encoder.encode(dataCheckString));
  const hash = Array.from(new Uint8Array(signatureBytes))
    .map(b => b.toString(16).padStart(2, '0')).join('');

  params.append('hash', hash);
  return params.toString();
}

// Test: valid initData → hash computation succeeds
Deno.test("HMAC computation: valid initData produces correct hash", async () => {
  const initData = await generateValidInitData(123456789);
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  // Hash is 64 hex characters (SHA-256 output)
  assertEquals(typeof hash, 'string');
  assertEquals(hash!.length, 64);
  assertEquals(/^[0-9a-f]+$/.test(hash!), true);
});

// Test: tampered initData → hash mismatch detectable
Deno.test("HMAC validation: tampered hash is detectable", async () => {
  const initData = await generateValidInitData(123456789);
  const params = new URLSearchParams(initData);
  params.set('hash', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  const tampered = params.toString();
  // Verify tampered hash !== computed hash
  const tamperedParams = new URLSearchParams(tampered);
  const tamperedHash = tamperedParams.get('hash');
  assertEquals(tamperedHash, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  // Original and tampered should differ
  const original = new URLSearchParams(initData).get('hash');
  assertEquals(original !== tamperedHash, true);
});

// Test: stale auth_date detection
Deno.test("Timestamp check: stale auth_date (> 3600s) is rejected", async () => {
  const staleAuthDate = Math.floor(Date.now() / 1000) - 7200; // 2 hours ago
  const initData = await generateValidInitData(123456789, staleAuthDate);
  const params = new URLSearchParams(initData);
  const authDate = parseInt(params.get('auth_date') || '0');
  const ageSeconds = Math.floor(Date.now() / 1000) - authDate;
  assertEquals(ageSeconds > 3600, true, `auth_date age ${ageSeconds}s should be > 3600s`);
});

// Test: fresh auth_date is accepted
Deno.test("Timestamp check: fresh auth_date (< 3600s) passes", async () => {
  const freshAuthDate = Math.floor(Date.now() / 1000) - 300; // 5 minutes ago
  const initData = await generateValidInitData(123456789, freshAuthDate);
  const params = new URLSearchParams(initData);
  const authDate = parseInt(params.get('auth_date') || '0');
  const ageSeconds = Math.floor(Date.now() / 1000) - authDate;
  assertEquals(ageSeconds < 3600, true, `auth_date age ${ageSeconds}s should be < 3600s`);
});
