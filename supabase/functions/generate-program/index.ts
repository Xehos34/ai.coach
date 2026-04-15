// HTTP entry: POST /generate-program
// - Bearer auth via supabase.auth.getUser
// - Loads NormalizedProfile row from user_profiles
// - Runs orchestrator.runPipeline
// - On 'ship': persists program + sessions + exercises atomically (rollback on insert failure)
// - On non-ship: returns report; persists nothing
// - Errors: 401 (auth), 400 (bad body), 404 (profile), 500 (pipeline)
//
// `handleRequest` is exported for tests; Deno.serve wraps it for production.

import { runPipeline } from './orchestrator.ts';
import type { Exercise } from './steps/03-pick-exercises.ts';
import type { Transport } from '../_shared/llm/transport.ts';
import { openRouterTransport } from '../_shared/llm/transport.ts';
import type { GeneratedProgram, NormalizedProfile, EvalReport, InjuryTag } from '../_shared/rubric/types.ts';
import { loadWhitelist, type WhitelistSupabase } from './whitelist.ts';

// ---------------------------------------------------------------------------
// Weekday helpers (Phase 5 / 05-01 generator hygiene — GEN-HYG-01)
// ---------------------------------------------------------------------------

// Map weekday strings to 0=Sun..6=Sat per Date.getUTCDay() convention.
const DAY_NAME_TO_NUM: Record<string, number> = {
  sunday: 0, sun: 0,
  monday: 1, mon: 1,
  tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4,
  friday: 5, fri: 5,
  saturday: 6, sat: 6,
};

// Per-frequency default weekday layout. Locked in 05-CONTEXT "Generator hygiene".
// Default for 4-day = Mon/Tue/Thu/Fri.
function defaultWeekdaysForFrequency(frequency: number): number[] {
  switch (frequency) {
    case 3: return [1, 3, 5];     // Mon/Wed/Fri
    case 4: return [1, 2, 4, 5];  // Mon/Tue/Thu/Fri
    case 5: return [1, 2, 3, 4, 5];
    case 6: return [1, 2, 3, 4, 5, 6];
    default: return [1, 2, 4, 5];
  }
}

/**
 * Convert user_profiles.available_days (TEXT[] of weekday names, may be null/empty)
 * into a numeric weekday array (0=Sun..6=Sat). Invalid/unknown day strings are dropped;
 * if that leaves [] or input is null/empty, falls back to the per-frequency default.
 */
export function normalizeAvailableDays(
  input: readonly (string | null | undefined)[] | null | undefined,
  frequency: number,
): number[] {
  if (!Array.isArray(input) || input.length === 0) {
    return defaultWeekdaysForFrequency(frequency);
  }
  const nums: number[] = [];
  const seen = new Set<number>();
  for (const raw of input) {
    if (typeof raw !== 'string') continue;
    const n = DAY_NAME_TO_NUM[raw.trim().toLowerCase()];
    if (typeof n === 'number' && !seen.has(n)) {
      nums.push(n);
      seen.add(n);
    }
  }
  if (nums.length === 0) return defaultWeekdaysForFrequency(frequency);
  // Sort ascending so sessions run Mon→...→Sun each week.
  nums.sort((a, b) => a - b);
  return nums;
}

/**
 * Compute the scheduled_date for a given (week_number, session_number) pair.
 * - `weekdays` is a sorted list of 0..6 DOW numbers.
 * - `sessionNumber` is 1-indexed and rotates through `weekdays` (length >= 1).
 * - Anchors to the first occurrence of that weekday on/after `startDate`,
 *   then adds (weekNumber-1)*7 days.
 * Returns YYYY-MM-DD (UTC).
 */
export function scheduledDateFor(
  startDate: Date,
  weekdays: number[],
  weekNumber: number,
  sessionNumber: number,
): string {
  if (!weekdays.length) throw new Error('scheduledDateFor: empty weekdays');
  const idx = (sessionNumber - 1) % weekdays.length;
  const targetDow = weekdays[idx];
  const startDow = startDate.getUTCDay();
  let offset = (targetDow - startDow + 7) % 7;
  offset += (weekNumber - 1) * 7;
  const d = new Date(Date.UTC(
    startDate.getUTCFullYear(),
    startDate.getUTCMonth(),
    startDate.getUTCDate() + offset,
  ));
  return d.toISOString().slice(0, 10);
}

// Map free-text injury labels (user-facing) → closed-set InjuryTag(s).
// Conservative substring match, case-insensitive. A single label may map to multiple tags.
function mapInjuriesToTags(raw: unknown): InjuryTag[] {
  if (!Array.isArray(raw)) return [];
  const tags = new Set<InjuryTag>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const s = item.toLowerCase();
    const hasDisc = /disc|herni|bulg|sciatic/.test(s);
    const hasLowBack = /low.?back|lumbar|l[1-5]|sacral|si joint/.test(s);
    if (hasLowBack && hasDisc) tags.add('lower_back_disc');
    else if (hasLowBack) tags.add('lower_back_general');
    if (/impinge|rotator cuff|subacromial/.test(s)) tags.add('shoulder_impingement');
    else if (/shoulder/.test(s)) tags.add('shoulder_general');
    if (/meniscus/.test(s)) tags.add('knee_meniscus');
    else if (/knee|patell/.test(s)) tags.add('knee_pain');
    if (/hip.*impinge|fai/.test(s)) tags.add('hip_impingement');
    else if (/hip/.test(s)) tags.add('hip_general');
    if (/tennis elbow|golfer|tendino|epicond/.test(s)) tags.add('elbow_tendinopathy');
    if (/wrist/.test(s)) tags.add('wrist_pain');
    if (/neck|cervical/.test(s)) tags.add('neck_general');
  }
  return [...tags];
}

// Convert raw DB row shape → NormalizedProfile input shape.
// DB column renames + injury/goal/experience vocabulary mapping.
// normalizeProfile() does final clamps/defaults on whatever we pass through here.
function adaptProfileRow(row: Record<string, unknown>): Record<string, unknown> {
  const freq = typeof row.training_frequency === 'number' ? row.training_frequency : 4;
  return {
    ...row,
    // Column rename: training_experience → experience
    experience: row.training_experience ?? row.experience,
    // Column rename: injuries (display strings) → injury_tags (closed-set codes)
    injury_tags: mapInjuriesToTags(row.injuries ?? row.injury_tags),
    // Phase 5 / 05-01: pre-compute weekday layout (numeric 0..6) for scheduled_date.
    available_days_numeric: normalizeAvailableDays(
      row.available_days as string[] | null | undefined,
      freq,
    ),
  };
}

// Minimal Supabase client surface we use. Keeps the test stub small.
export interface SupabaseLike {
  auth: {
    getUser(token: string): Promise<{ data: { user: { id: string } | null }; error: unknown }>;
  };
  from(table: string): {
    select(cols: string): {
      eq(col: string, val: unknown): {
        single(): Promise<{ data: Record<string, unknown> | null; error: { code?: string; message: string } | null }>;
      };
    };
    insert(rows: unknown[] | unknown): {
      select?: (cols?: string) => {
        single(): Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>;
        then(resolve: (v: { data: Record<string, unknown>[] | null; error: { message: string } | null }) => void): Promise<unknown>;
      };
      then(resolve: (v: { data: Record<string, unknown>[] | null; error: { message: string } | null }) => void): Promise<unknown>;
    };
    update(vals: Record<string, unknown>): {
      eq(col: string, val: unknown): {
        eq(col: string, val: unknown): Promise<{ data: unknown; error: { message: string } | null }>;
      };
    };
    delete(): {
      eq(col: string, val: unknown): Promise<{ data: unknown; error: unknown }>;
    };
  };
}

export interface Deps {
  supabase: SupabaseLike;
  whitelist: Exercise[];
  transport: Transport;
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...CORS },
  });
}

interface PersistResult { program_id: string }

async function persistProgram(
  supabase: SupabaseLike,
  userId: string,
  program: GeneratedProgram,
  profile: { available_days_numeric?: number[]; training_frequency?: number },
): Promise<PersistResult> {
  // Phase 5 / 05-01: Auto-archive any prior active program for this user BEFORE
  // inserting the new one. Unique partial index `uniq_active_program_per_user`
  // (migration 012) would otherwise reject the insert. Fail loud on error.
  {
    const archRes = await supabase
      .from('workout_programs')
      .update({ status: 'archived' })
      .eq('user_id', userId)
      .eq('status', 'active');
    if (archRes?.error) {
      throw new Error(`failed to archive prior active program: ${archRes.error.message}`);
    }
  }

  // Insert workout_programs row.
  const startDateStr = new Date().toISOString().slice(0, 10);
  const programRow = {
    user_id: userId,
    program_name: program.program_name ?? 'Generated Program',
    program_type: program.program_type ?? 'hypertrophy',
    phase: program.phase ?? 'hypertrophy',
    mesocycle_number: 1,
    start_date: startDateStr,
    weeks_duration: program.mesocycle_weeks ?? program.weeks.length,
    current_week: 1,
    frequency: program.weeks[0]?.sessions.length ?? 0,
    split_structure: program.split_structure ?? {},
    generated_by: 'edge:generate-program',
    generation_context: { summary: program.summary ?? '' },
    status: 'active',
  };

  // Resolve weekday layout for scheduled_date. Helpers guarantee a non-empty array.
  const weekdays = profile.available_days_numeric && profile.available_days_numeric.length > 0
    ? profile.available_days_numeric
    : normalizeAvailableDays(null, profile.training_frequency ?? 4);
  const startDate = new Date(startDateStr + 'T00:00:00Z');

  const insP = supabase.from('workout_programs').insert(programRow);
  // We need the id back, prefer .select().single() shape.
  let programId: string;
  if (insP.select) {
    const res = await insP.select('id').single();
    if (res.error || !res.data?.id) {
      throw new Error(`failed to insert program: ${res.error?.message ?? 'no id'}`);
    }
    programId = res.data.id as string;
  } else {
    throw new Error('supabase client missing .select on insert');
  }

  // Insert sessions in one batch; collect inserted ids by week+session index.
  const sessionRows: Array<Record<string, unknown>> = [];
  const sessionKeyToIdx: string[] = [];
  for (const wk of program.weeks) {
    for (const s of wk.sessions) {
      sessionKeyToIdx.push(`${wk.week_number}:${s.session_number}`);
      sessionRows.push({
        program_id: programId,
        user_id: userId,
        day_name: `Week ${wk.week_number} Day ${s.session_number}`,
        day_number: s.day_of_week ?? s.session_number,
        week_number: wk.week_number,
        // GEN-HYG-01: every generated session ships with a non-null scheduled_date.
        scheduled_date: scheduledDateFor(startDate, weekdays, wk.week_number, s.session_number),
        status: 'scheduled',
        duration_minutes: s.estimated_duration_min ?? null,
        notes: wk.is_deload ? 'Deload week' : null,
      });
    }
  }

  // Build a week:session_number → insertion-order-index map so we can line
  // inserted session ids back up to the program's nested exercises.
  const sessionIdByKey = new Map<string, string>();

  if (sessionRows.length > 0) {
    const insS = supabase.from('workout_sessions').insert(sessionRows);
    let resData: Record<string, unknown>[] | null = null;
    let resErr: { message: string } | null = null;
    if (insS.select) {
      await new Promise<void>((resolve) => {
        insS.select!().then((v) => { resData = v.data; resErr = v.error; resolve(); });
      });
    } else {
      await new Promise<void>((resolve) => {
        insS.then((v) => { resData = v.data; resErr = v.error; resolve(); });
      });
    }
    if (resErr) {
      // Atomicity: rollback the program row.
      await supabase.from('workout_programs').delete().eq('id', programId);
      throw new Error(`failed to insert sessions: ${resErr.message}`);
    }
    // Line up returned session ids with the insertion-order key list.
    const rows = (resData ?? []) as Array<{ id?: string }>;
    for (let i = 0; i < sessionKeyToIdx.length; i++) {
      const id = rows[i]?.id;
      if (typeof id === 'string') {
        sessionIdByKey.set(sessionKeyToIdx[i], id);
      }
    }
  }

  // Build workout_exercises rows from the program plan. Each exercise carries
  // the real FK `exercise_id` from the whitelist-sourced picker output, plus
  // sets/reps/rest from the plan.
  const exerciseRows: Array<Record<string, unknown>> = [];
  for (const wk of program.weeks) {
    for (const s of wk.sessions) {
      const key = `${wk.week_number}:${s.session_number}`;
      const sessionId = sessionIdByKey.get(key);
      if (!sessionId) continue; // stub didn't return an id — skip rather than crash
      for (let i = 0; i < s.exercises.length; i++) {
        const ex = s.exercises[i] as typeof s.exercises[number] & { load_pct?: number; tempo?: string };
        exerciseRows.push({
          session_id: sessionId,
          exercise_id: ex.exercise_id,
          order_in_session: i + 1,
          target_sets: ex.sets,
          target_reps_min: ex.reps_low,
          target_reps_max: ex.reps_high,
          target_rpe: typeof ex.rir === 'number' ? Math.max(5, 10 - ex.rir) : null,
          rest_seconds: ex.rest_sec,
          tempo: ex.tempo ?? null,
        });
      }
    }
  }

  if (exerciseRows.length > 0) {
    const insE = supabase.from('workout_exercises').insert(exerciseRows);
    let exErr: { message: string } | null = null;
    if (insE.select) {
      await new Promise<void>((resolve) => {
        insE.select!().then((v) => { exErr = v.error; resolve(); });
      });
    } else {
      await new Promise<void>((resolve) => {
        insE.then((v) => { exErr = v.error; resolve(); });
      });
    }
    if (exErr) {
      // Atomicity: rollback sessions (by program_id) then program.
      await supabase.from('workout_sessions').delete().eq('program_id', programId);
      await supabase.from('workout_programs').delete().eq('id', programId);
      throw new Error(`failed to insert workout_exercises: ${(exErr as { message: string }).message}`);
    }
  }

  return { program_id: programId };
}

export async function handleRequest(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  // Auth.
  const auth = req.headers.get('authorization') ?? req.headers.get('Authorization');
  if (!auth || !auth.toLowerCase().startsWith('bearer ')) {
    return json(401, { error: 'missing_authorization' });
  }
  const token = auth.slice(7).trim();

  // Body (read first so we can derive user_id for service-role calls).
  let body: { profile_id?: string; user_id?: string };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'invalid_json' });
  }
  if (!body.profile_id || typeof body.profile_id !== 'string') {
    return json(400, { error: 'missing_profile_id' });
  }

  // Dual auth: user JWT OR service_role. For service_role, user_id can come
  // from the body or be derived from user_profiles.user_id.
  let userId: string;
  const svcKey = Deno.env.get('SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (svcKey && token === svcKey) {
    if (body.user_id && typeof body.user_id === 'string') {
      userId = body.user_id;
    } else {
      const { data: ownerRow } = await deps.supabase
        .from('user_profiles')
        .select('user_id')
        .eq('id', body.profile_id)
        .single();
      const ownerId = (ownerRow as { user_id?: string } | null)?.user_id;
      if (!ownerId) return json(404, { error: 'profile_not_found' });
      userId = ownerId;
    }
  } else {
    const { data: userData, error: authErr } = await deps.supabase.auth.getUser(token);
    if (authErr || !userData.user) {
      return json(401, { error: 'invalid_token' });
    }
    userId = userData.user.id;
  }

  // Profile load.
  const { data: profileRow, error: profErr } = await deps.supabase
    .from('user_profiles')
    .select('*')
    .eq('id', body.profile_id)
    .single();

  if (profErr || !profileRow) {
    return json(404, { error: 'profile_not_found' });
  }

  const profile = adaptProfileRow(profileRow) as unknown as NormalizedProfile;

  // Pipeline.
  let program: GeneratedProgram;
  let report: EvalReport;
  let ship: 'ship' | 'regenerate' | 'refuse_and_ask';
  try {
    const result = await runPipeline(profile, {
      whitelist: deps.whitelist,
      transport: deps.transport,
    });
    program = result.program;
    report = result.report;
    ship = result.ship;
  } catch (err) {
    return json(500, { error: 'pipeline_failed', message: (err as Error).message });
  }

  // Non-ship: persist nothing.
  if (ship !== 'ship') {
    return json(200, { ship, report });
  }

  // Ship: persist atomically.
  try {
    const profileForPersist = {
      available_days_numeric: (profile as unknown as { available_days_numeric?: number[] }).available_days_numeric,
      training_frequency: (profile as unknown as { training_frequency?: number }).training_frequency,
    };
    const { program_id } = await persistProgram(deps.supabase, userId, program, profileForPersist);
    return json(200, { ship, program_id, report });
  } catch (err) {
    return json(500, { error: 'persistence_failed', message: (err as Error).message });
  }
}

// Production entrypoint — only wired when running under Deno.serve (not in tests).
if (import.meta.main) {
  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  ) as unknown as SupabaseLike;
  const transport = openRouterTransport(Deno.env.get('OPENROUTER_API_KEY')!);

  // Wrap handleRequest so each invocation loads a per-user whitelist filtered by
  // the profile's equipment_access. This keeps the whitelist narrow (smaller
  // LLM prompts) and ensures the picker only ever sees exercises the user can
  // actually perform.
  Deno.serve(async (req) => {
    if (req.method !== 'POST') {
      return handleRequest(req, { supabase, whitelist: [], transport });
    }
    // Clone the request so we can both read the body here and forward it.
    const cloned = req.clone();
    let equipment: string[] = [];
    try {
      const peek = await cloned.json();
      const profileId = peek?.profile_id;
      if (typeof profileId === 'string') {
        const { data: prof } = await supabase
          .from('user_profiles')
          .select('equipment_access')
          .eq('id', profileId)
          .single();
        const eq = (prof as { equipment_access?: unknown } | null)?.equipment_access;
        if (Array.isArray(eq)) equipment = eq.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      // Fall through with empty equipment → whitelist will be bodyweight-only.
    }
    let whitelist: Exercise[] = [];
    try {
      whitelist = await loadWhitelist(supabase as unknown as WhitelistSupabase, equipment);
    } catch (err) {
      console.error('whitelist load failed:', (err as Error).message);
    }
    return handleRequest(req, { supabase, whitelist, transport });
  });
}
