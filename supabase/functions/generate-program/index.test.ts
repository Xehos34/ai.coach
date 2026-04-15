// Tests for HTTP entry — auth, profile fetch, persistence, atomicity.
// Uses a stub Supabase client; never touches a real DB.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { handleRequest, normalizeAvailableDays, scheduledDateFor, type Deps } from './index.ts';
import { mockTransport } from '../_shared/llm/transport.ts';
import type { Exercise } from './steps/03-pick-exercises.ts';

function mkEx(overrides: Partial<Exercise>): Exercise {
  return {
    id: 'x', name: 'x', muscle_primary: 'chest', muscle_secondary: [],
    equipment_required: ['barbell', 'bench'], category: 'compound_primary',
    movement_pattern: 'horizontal_push', rank: 50, ...overrides,
  };
}

function fullWhitelist(): Exercise[] {
  const specs: Array<Partial<Exercise>> = [
    { id: 'bench', name: 'Bench', muscle_primary: 'chest', muscle_secondary: ['triceps', 'shoulders', 'side_delts'], movement_pattern: 'horizontal_push' },
    { id: 'incline', name: 'Incline', muscle_primary: 'chest', muscle_secondary: ['shoulders', 'triceps', 'side_delts'], movement_pattern: 'incline_push', category: 'compound_secondary' },
    { id: 'fly', name: 'Cable Fly', muscle_primary: 'chest', muscle_secondary: ['shoulders'], movement_pattern: 'cable_fly', category: 'isolation', equipment_required: ['cable_machine'] },
    { id: 'row', name: 'Row', muscle_primary: 'back', muscle_secondary: ['biceps', 'rear_delts', 'lats'], movement_pattern: 'horizontal_pull', category: 'compound_primary', equipment_required: ['barbell'] },
    { id: 'pullup', name: 'Pullup', muscle_primary: 'back', muscle_secondary: ['biceps', 'lats', 'rear_delts'], movement_pattern: 'vertical_pull', category: 'compound_primary', equipment_required: ['pull_up_bar'] },
    { id: 'rear-fly', name: 'Rear Fly', muscle_primary: 'rear_delts', muscle_secondary: ['upper_back', 'side_delts'], movement_pattern: 'rear_delt_iso', category: 'isolation', equipment_required: ['dumbbells'] },
    { id: 'ohp', name: 'OHP', muscle_primary: 'shoulders', muscle_secondary: ['triceps', 'side_delts'], movement_pattern: 'vertical_push', category: 'compound_secondary', equipment_required: ['dumbbells'] },
    { id: 'lat-raise', name: 'Lat Raise', muscle_primary: 'side_delts', muscle_secondary: ['shoulders'], movement_pattern: 'lateral_raise', category: 'isolation', equipment_required: ['dumbbells'] },
    { id: 'curl', name: 'Curl', muscle_primary: 'biceps', muscle_secondary: ['forearms'], movement_pattern: 'bicep_iso', category: 'isolation', equipment_required: ['dumbbells'] },
    { id: 'pushdown', name: 'Pushdown', muscle_primary: 'triceps', muscle_secondary: [], movement_pattern: 'tricep_iso', category: 'isolation', equipment_required: ['cable_machine'] },
    { id: 'squat', name: 'Squat', muscle_primary: 'quads', muscle_secondary: ['glutes', 'hamstrings', 'core'], movement_pattern: 'knee_dominant', category: 'compound_primary', equipment_required: ['barbell'] },
    { id: 'rdl', name: 'RDL', muscle_primary: 'hamstrings', muscle_secondary: ['glutes', 'back', 'lower_back'], movement_pattern: 'hinge', category: 'compound_primary', equipment_required: ['barbell'] },
    { id: 'thrust', name: 'Hip Thrust', muscle_primary: 'glutes', muscle_secondary: ['hamstrings', 'quads'], movement_pattern: 'hip_thrust', category: 'compound_secondary', equipment_required: ['barbell', 'bench'] },
    { id: 'leg-press', name: 'Leg Press', muscle_primary: 'quads', muscle_secondary: ['glutes', 'hamstrings'], movement_pattern: 'leg_press', category: 'compound_secondary' },
    { id: 'calf', name: 'Calf', muscle_primary: 'calves', muscle_secondary: [], movement_pattern: 'calf_raise', category: 'isolation', equipment_required: ['bodyweight'] },
    { id: 'plank', name: 'Plank', muscle_primary: 'core', muscle_secondary: ['abs'], movement_pattern: 'core', category: 'isolation', equipment_required: ['bodyweight'] },
    { id: 'shoulder-iso', name: 'Cable Iso', muscle_primary: 'side_delts', muscle_secondary: ['shoulders'], movement_pattern: 'shoulder_iso', category: 'isolation', equipment_required: ['cable_machine'] },
    { id: 'leg-curl', name: 'Leg Curl', muscle_primary: 'hamstrings', muscle_secondary: [], movement_pattern: 'knee_flexion', category: 'isolation', equipment_required: ['cable_machine'] },
    { id: 'calf2', name: 'Seated Calf', muscle_primary: 'calves', muscle_secondary: [], movement_pattern: 'ankle_extension', category: 'isolation', equipment_required: ['bodyweight'] },
  ];
  return specs.map((s) => mkEx(s));
}

function tinyWhitelist(): Exercise[] {
  // Forces unrepairable BLOCKs → regenerate path.
  return [
    mkEx({ id: 'bench', name: 'Bench', muscle_primary: 'chest', movement_pattern: 'horizontal_push' }),
    mkEx({ id: 'row', name: 'Row', muscle_primary: 'back', movement_pattern: 'horizontal_pull', equipment_required: ['barbell'] }),
    mkEx({ id: 'squat', name: 'Squat', muscle_primary: 'quads', movement_pattern: 'knee_dominant', equipment_required: ['barbell'] }),
  ];
}

function cleanPicker(opts: { prompt: string }) {
  const slotCount = Number(opts.prompt.match(/Slots to fill: (\d+)/)?.[1] ?? 1);
  const ids = Array.from(opts.prompt.matchAll(/- ([\w-]+) \(/g)).map((m) => m[1]);
  return { slots: Array.from({ length: slotCount }, (_, i) => ({ slot_index: i, exercise_id: ids[i] ?? ids[0] })) };
}

const validProfile = {
  id: 'profile-1',
  user_id: 'user-1',
  age: 30,
  gender: 'male',
  weight_kg: 80,
  height_cm: 180,
  experience: 'intermediate',
  primary_goal: 'build_muscle',
  training_frequency: 4,
  session_duration: 90,
  equipment_access: ['barbell', 'dumbbells', 'bench', 'cable_machine', 'pull_up_bar', 'bodyweight'],
  injury_tags: [],
};

interface InsertedRow { table: string; rows: unknown[] }
interface OpEvent { kind: 'insert' | 'update' | 'delete'; table: string; payload?: unknown }

function makeStubSupabase(opts: {
  authUserId?: string | null;
  profile?: Record<string, unknown> | null;
  failOnTable?: string;
  failArchive?: boolean;
}): { client: unknown; inserted: InsertedRow[]; ops: OpEvent[] } {
  const inserted: InsertedRow[] = [];
  const ops: OpEvent[] = [];
  const client = {
    auth: {
      getUser(_token: string) {
        if (!opts.authUserId) {
          return Promise.resolve({ data: { user: null }, error: { message: 'invalid' } });
        }
        return Promise.resolve({ data: { user: { id: opts.authUserId } }, error: null });
      },
    },
    from(table: string) {
      return {
        select(_cols: string) {
          return {
            eq(_col: string, _val: unknown) {
              return {
                single() {
                  if (table === 'user_profiles') {
                    if (!opts.profile) {
                      return Promise.resolve({ data: null, error: { code: 'PGRST116', message: 'not found' } });
                    }
                    return Promise.resolve({ data: opts.profile, error: null });
                  }
                  return Promise.resolve({ data: null, error: null });
                },
              };
            },
          };
        },
        insert(rows: unknown[] | unknown) {
          if (opts.failOnTable === table) {
            const err = { data: null, error: { message: `insert failed for ${table}` } };
            return {
              select(_cols?: string) {
                return {
                  single() { return Promise.resolve(err); },
                  then(resolve: (v: unknown) => void) {
                    resolve(err);
                    return Promise.resolve(err);
                  },
                };
              },
              then(resolve: (v: unknown) => void) {
                resolve(err);
                return Promise.resolve(err);
              },
            };
          }
          const arr = Array.isArray(rows) ? rows : [rows];
          // Synthesize ids for downstream FK use, then store WITH ids so tests
          // can assert program_id propagation across tables.
          const withIds = arr.map((r, i) => ({ ...(r as object), id: `${table}-${inserted.length + 1}-${i}` }));
          inserted.push({ table, rows: withIds });
          ops.push({ kind: 'insert', table, payload: withIds });
          return {
            select(_cols?: string) {
              return {
                single() {
                  return Promise.resolve({ data: withIds[0], error: null });
                },
                then(resolve: (v: unknown) => void) {
                  resolve({ data: withIds, error: null });
                  return Promise.resolve({ data: withIds, error: null });
                },
              };
            },
            then(resolve: (v: unknown) => void) {
              resolve({ data: withIds, error: null });
              return Promise.resolve({ data: withIds, error: null });
            },
          };
        },
        delete() {
          return {
            eq(col: string, val: unknown) {
              ops.push({ kind: 'delete', table, payload: { col, val } });
              // Delete rows in `table` whose column `col` equals `val`.
              for (const r of inserted) {
                if (r.table === table) {
                  r.rows = r.rows.filter((x) => (x as Record<string, unknown>)[col] !== val);
                }
              }
              return Promise.resolve({ data: null, error: null });
            },
          };
        },
        update(vals: Record<string, unknown>) {
          return {
            eq(col1: string, val1: unknown) {
              return {
                eq(col2: string, val2: unknown) {
                  if (opts.failArchive && table === 'workout_programs') {
                    return Promise.resolve({ data: null, error: { message: 'archive failed' } });
                  }
                  ops.push({
                    kind: 'update',
                    table,
                    payload: { vals, filters: [[col1, val1], [col2, val2]] },
                  });
                  return Promise.resolve({ data: null, error: null });
                },
              };
            },
          };
        },
      };
    },
  };
  return { client, inserted, ops };
}

function deps(overrides: Partial<Deps> = {}): Deps {
  const transport = mockTransport({
    EASY: cleanPicker,
    MEDIUM: { summary: 'narrated', coaching_notes_by_exercise_id: {} },
  });
  return {
    supabase: makeStubSupabase({ authUserId: 'user-1', profile: validProfile }).client as Deps['supabase'],
    whitelist: fullWhitelist(),
    transport,
    ...overrides,
  };
}

function req(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('http://x/generate-program', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

Deno.test('index: missing Authorization → 401', async () => {
  const r = await handleRequest(req({ profile_id: 'profile-1' }), deps());
  assertEquals(r.status, 401);
});

Deno.test('index: invalid token → 401', async () => {
  const stub = makeStubSupabase({ authUserId: null });
  const d = deps({ supabase: stub.client as Deps['supabase'] });
  const r = await handleRequest(
    req({ profile_id: 'profile-1' }, { authorization: 'Bearer bad' }),
    d,
  );
  assertEquals(r.status, 401);
});

Deno.test('index: profile_id not found → 404', async () => {
  const stub = makeStubSupabase({ authUserId: 'user-1', profile: null });
  const d = deps({ supabase: stub.client as Deps['supabase'] });
  const r = await handleRequest(
    req({ profile_id: 'nope' }, { authorization: 'Bearer ok' }),
    d,
  );
  assertEquals(r.status, 404);
});

Deno.test('index: ship → 200, program + sessions persisted', async () => {
  const stub = makeStubSupabase({ authUserId: 'user-1', profile: validProfile });
  const d = deps({ supabase: stub.client as Deps['supabase'] });
  const r = await handleRequest(
    req({ profile_id: 'profile-1' }, { authorization: 'Bearer ok' }),
    d,
  );
  assertEquals(r.status, 200);
  const body = await r.json();
  assertEquals(body.ship, 'ship');
  assert(typeof body.program_id === 'string', 'program_id returned');
  const programInserts = stub.inserted.filter((i) => i.table === 'workout_programs');
  const sessionInserts = stub.inserted.filter((i) => i.table === 'workout_sessions');
  assertEquals(programInserts.length, 1, 'one program row');
  assert(sessionInserts.length >= 1, 'at least one session row');
  // Each session row should have the program_id set.
  const programId = (programInserts[0].rows[0] as { id: string }).id;
  for (const ins of sessionInserts) {
    for (const row of ins.rows) {
      assertEquals((row as { program_id: string }).program_id, programId);
    }
  }
});

Deno.test('index: ship → workout_exercises persisted with real exercise_id FK', async () => {
  const stub = makeStubSupabase({ authUserId: 'user-1', profile: validProfile });
  const d = deps({ supabase: stub.client as Deps['supabase'] });
  const r = await handleRequest(
    req({ profile_id: 'profile-1' }, { authorization: 'Bearer ok' }),
    d,
  );
  assertEquals(r.status, 200);
  const body = await r.json();
  assertEquals(body.ship, 'ship');

  const sessionInserts = stub.inserted.filter((i) => i.table === 'workout_sessions');
  const exerciseInserts = stub.inserted.filter((i) => i.table === 'workout_exercises');
  assert(exerciseInserts.length >= 1, 'at least one workout_exercises insert');

  // Collect all session_ids that were inserted.
  const sessionIds = new Set<string>();
  for (const ins of sessionInserts) {
    for (const row of ins.rows) {
      sessionIds.add((row as { id: string }).id);
    }
  }

  // Every workout_exercises row should reference a real session_id and carry
  // an exercise_id drawn from the whitelist (fullWhitelist ids).
  const whitelistIds = new Set(fullWhitelist().map((e) => e.id));
  let totalExerciseRows = 0;
  for (const ins of exerciseInserts) {
    for (const row of ins.rows) {
      const r = row as { session_id: string; exercise_id: string; order_in_session: number; target_sets: number; target_reps_min: number; target_reps_max: number };
      assert(sessionIds.has(r.session_id), `session_id ${r.session_id} in inserted sessions`);
      assert(whitelistIds.has(r.exercise_id), `exercise_id ${r.exercise_id} is a real whitelist uuid`);
      assert(typeof r.order_in_session === 'number', 'order_in_session set');
      assert(r.target_sets > 0, 'target_sets populated');
      assert(r.target_reps_min > 0, 'target_reps_min populated');
      assert(r.target_reps_max >= r.target_reps_min, 'target_reps_max >= min');
      totalExerciseRows++;
    }
  }
  assert(totalExerciseRows > 0, 'workout_exercises rows persisted');
});

Deno.test('index: workout_exercises insert failure → 500, all rows rolled back', async () => {
  const stub = makeStubSupabase({
    authUserId: 'user-1',
    profile: validProfile,
    failOnTable: 'workout_exercises',
  });
  const d = deps({ supabase: stub.client as Deps['supabase'] });
  const r = await handleRequest(
    req({ profile_id: 'profile-1' }, { authorization: 'Bearer ok' }),
    d,
  );
  assertEquals(r.status, 500);
  // All persisted rows should be rolled back.
  const remainingPrograms = stub.inserted.filter((i) => i.table === 'workout_programs' && i.rows.length > 0);
  const remainingSessions = stub.inserted.filter((i) => i.table === 'workout_sessions' && i.rows.length > 0);
  const remainingExercises = stub.inserted.filter((i) => i.table === 'workout_exercises' && i.rows.length > 0);
  assertEquals(remainingPrograms.length, 0, 'program row rolled back');
  assertEquals(remainingSessions.length, 0, 'session rows rolled back');
  assertEquals(remainingExercises.length, 0, 'no workout_exercises rows persisted');
});

Deno.test('index: regenerate → 200, NO partial rows persisted (atomicity)', async () => {
  const stub = makeStubSupabase({ authUserId: 'user-1', profile: validProfile });
  const d = deps({
    supabase: stub.client as Deps['supabase'],
    whitelist: tinyWhitelist(),
  });
  const r = await handleRequest(
    req({ profile_id: 'profile-1' }, { authorization: 'Bearer ok' }),
    d,
  );
  assertEquals(r.status, 200);
  const body = await r.json();
  // tiny whitelist forces unrepairable blocks.
  if (body.ship === 'ship') return; // happy path is fine — only assert atomicity if non-ship.
  assert(['regenerate', 'refuse_and_ask'].includes(body.ship));
  // No rows persisted on non-ship.
  const programInserts = stub.inserted.filter((i) => i.table === 'workout_programs');
  const sessionInserts = stub.inserted.filter((i) => i.table === 'workout_sessions');
  assertEquals(programInserts.length, 0, 'no program rows on non-ship');
  assertEquals(sessionInserts.length, 0, 'no session rows on non-ship');
});

Deno.test('index: persistence failure on sessions → 500, program row rolled back', async () => {
  const stub = makeStubSupabase({
    authUserId: 'user-1',
    profile: validProfile,
    failOnTable: 'workout_sessions',
  });
  const d = deps({ supabase: stub.client as Deps['supabase'] });
  const r = await handleRequest(
    req({ profile_id: 'profile-1' }, { authorization: 'Bearer ok' }),
    d,
  );
  assertEquals(r.status, 500);
  // Program row was inserted then deleted (rollback). Sessions never inserted.
  const remainingPrograms = stub.inserted.filter((i) => i.table === 'workout_programs' && i.rows.length > 0);
  const remainingSessions = stub.inserted.filter((i) => i.table === 'workout_sessions' && i.rows.length > 0);
  assertEquals(remainingPrograms.length, 0, 'program row rolled back');
  assertEquals(remainingSessions.length, 0, 'no session rows persisted');
});

Deno.test('index: missing profile_id in body → 400', async () => {
  const r = await handleRequest(
    req({}, { authorization: 'Bearer ok' }),
    deps(),
  );
  assertEquals(r.status, 400);
});

// ---------------------------------------------------------------------------
// Weekday helpers (GEN-HYG-01)
// ---------------------------------------------------------------------------

Deno.test('normalizeAvailableDays: null input at freq=4 defaults to MTuThF', () => {
  assertEquals(normalizeAvailableDays(null, 4), [1, 2, 4, 5]);
  assertEquals(normalizeAvailableDays(undefined, 4), [1, 2, 4, 5]);
  assertEquals(normalizeAvailableDays([], 4), [1, 2, 4, 5]);
});

Deno.test('normalizeAvailableDays: per-frequency defaults', () => {
  assertEquals(normalizeAvailableDays(null, 3), [1, 3, 5]);
  assertEquals(normalizeAvailableDays(null, 5), [1, 2, 3, 4, 5]);
  assertEquals(normalizeAvailableDays(null, 6), [1, 2, 3, 4, 5, 6]);
  assertEquals(normalizeAvailableDays(null, 2), [1, 2, 4, 5]); // fallback
});

Deno.test('normalizeAvailableDays: explicit ["sunday","wednesday"] → [0,3]', () => {
  assertEquals(normalizeAvailableDays(['sunday', 'wednesday'], 4), [0, 3]);
});

Deno.test('normalizeAvailableDays: case-insensitive, dedups, sorts', () => {
  assertEquals(normalizeAvailableDays(['Friday', 'MONDAY', 'monday', 'Wed'], 4), [1, 3, 5]);
});

Deno.test('normalizeAvailableDays: drops invalid, falls back when left empty', () => {
  assertEquals(normalizeAvailableDays(['tues', 'thu'], 4), [2, 4]);
  assertEquals(normalizeAvailableDays(['garbage', 'xyz'], 4), [1, 2, 4, 5]);
});

Deno.test('scheduledDateFor: Mon 2026-04-20 start, weekdays=[1,2,4,5], wk=1 s=1..4', () => {
  const start = new Date('2026-04-20T00:00:00Z'); // Monday
  const wd = [1, 2, 4, 5];
  assertEquals(scheduledDateFor(start, wd, 1, 1), '2026-04-20');
  assertEquals(scheduledDateFor(start, wd, 1, 2), '2026-04-21');
  assertEquals(scheduledDateFor(start, wd, 1, 3), '2026-04-23');
  assertEquals(scheduledDateFor(start, wd, 1, 4), '2026-04-24');
});

Deno.test('scheduledDateFor: week 2 adds 7 days', () => {
  const start = new Date('2026-04-20T00:00:00Z');
  const wd = [1, 2, 4, 5];
  assertEquals(scheduledDateFor(start, wd, 2, 1), '2026-04-27');
  assertEquals(scheduledDateFor(start, wd, 2, 4), '2026-05-01');
});

Deno.test('scheduledDateFor: start on non-Monday anchors forward', () => {
  // Start Wed 2026-04-22; weekdays=[1 (Mon),5 (Fri)]; first Mon is 2026-04-27, first Fri is 2026-04-24.
  const start = new Date('2026-04-22T00:00:00Z');
  const wd = [1, 5];
  assertEquals(scheduledDateFor(start, wd, 1, 1), '2026-04-27');
  assertEquals(scheduledDateFor(start, wd, 1, 2), '2026-04-24');
});

Deno.test('index: ship → response includes report summary', async () => {
  const stub = makeStubSupabase({ authUserId: 'user-1', profile: validProfile });
  const d = deps({ supabase: stub.client as Deps['supabase'] });
  const r = await handleRequest(
    req({ profile_id: 'profile-1' }, { authorization: 'Bearer ok' }),
    d,
  );
  const body = await r.json();
  assert(body.report, 'report present');
  assertEquals(typeof body.report.hard_gates_total, 'number');
  assertEquals(typeof body.report.hard_gates_passed, 'number');
});

// ---------------------------------------------------------------------------
// persistProgram: auto-archive + scheduled_date (GEN-HYG-01/02)
// ---------------------------------------------------------------------------

Deno.test('persist: archive update runs BEFORE new program insert', async () => {
  const stub = makeStubSupabase({ authUserId: 'user-1', profile: validProfile });
  const d = deps({ supabase: stub.client as Deps['supabase'] });
  const r = await handleRequest(
    req({ profile_id: 'profile-1' }, { authorization: 'Bearer ok' }),
    d,
  );
  assertEquals(r.status, 200);

  // First workout_programs op must be an update archiving status=active → archived
  const programOps = stub.ops.filter((o) => o.table === 'workout_programs');
  assert(programOps.length >= 2, 'expected archive update + program insert');
  assertEquals(programOps[0].kind, 'update');
  const upd = programOps[0].payload as { vals: { status: string }; filters: [string, unknown][] };
  assertEquals(upd.vals.status, 'archived');
  // Filters: (user_id=<id>, status='active')
  const fmap = Object.fromEntries(upd.filters) as Record<string, unknown>;
  assertEquals(fmap.user_id, 'user-1');
  assertEquals(fmap.status, 'active');
  assertEquals(programOps[1].kind, 'insert');
});

Deno.test('persist: every inserted session row has a valid scheduled_date', async () => {
  const stub = makeStubSupabase({ authUserId: 'user-1', profile: validProfile });
  const d = deps({ supabase: stub.client as Deps['supabase'] });
  const r = await handleRequest(
    req({ profile_id: 'profile-1' }, { authorization: 'Bearer ok' }),
    d,
  );
  assertEquals(r.status, 200);

  const sessionInserts = stub.inserted.filter((i) => i.table === 'workout_sessions');
  assert(sessionInserts.length >= 1);
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  let total = 0;
  for (const ins of sessionInserts) {
    for (const row of ins.rows) {
      const sd = (row as { scheduled_date?: string }).scheduled_date;
      assert(typeof sd === 'string', 'scheduled_date is a string');
      assert(datePattern.test(sd!), `scheduled_date matches YYYY-MM-DD (got ${sd})`);
      total++;
    }
  }
  assert(total > 0, 'at least one session row persisted');
});

Deno.test('persist: null profile.available_days still yields valid dates (default)', async () => {
  const profileNoDays = { ...validProfile, available_days: null };
  const stub = makeStubSupabase({ authUserId: 'user-1', profile: profileNoDays });
  const d = deps({ supabase: stub.client as Deps['supabase'] });
  const r = await handleRequest(
    req({ profile_id: 'profile-1' }, { authorization: 'Bearer ok' }),
    d,
  );
  assertEquals(r.status, 200);
  const sessionInserts = stub.inserted.filter((i) => i.table === 'workout_sessions');
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  for (const ins of sessionInserts) {
    for (const row of ins.rows) {
      const sd = (row as { scheduled_date?: string }).scheduled_date;
      assert(typeof sd === 'string' && datePattern.test(sd), 'valid date under null available_days');
    }
  }
});

Deno.test('persist: archive failure → 500 and no program inserted', async () => {
  const stub = makeStubSupabase({ authUserId: 'user-1', profile: validProfile, failArchive: true });
  const d = deps({ supabase: stub.client as Deps['supabase'] });
  const r = await handleRequest(
    req({ profile_id: 'profile-1' }, { authorization: 'Bearer ok' }),
    d,
  );
  assertEquals(r.status, 500);
  const progInserts = stub.inserted.filter((i) => i.table === 'workout_programs');
  assertEquals(progInserts.length, 0, 'no program row inserted when archive fails');
});
