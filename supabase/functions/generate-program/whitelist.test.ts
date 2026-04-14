// Unit tests for the whitelist loader. Uses a stub Supabase client that records
// the builder calls and returns canned DB rows — never touches a live DB.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { loadWhitelist, type WhitelistSupabase } from './whitelist.ts';

interface Call {
  table: string;
  select: string;
  eqCol?: string;
  eqVal?: unknown;
  overlapsCol?: string;
  overlapsVals?: unknown[];
}

function makeStub(opts: {
  rows?: unknown[];
  error?: { message: string };
}): { client: WhitelistSupabase; calls: Call[] } {
  const calls: Call[] = [];
  const client: WhitelistSupabase = {
    from(table: string) {
      const call: Call = { table, select: '' };
      calls.push(call);
      return {
        select(cols: string) {
          call.select = cols;
          return {
            eq(col: string, val: unknown) {
              call.eqCol = col;
              call.eqVal = val;
              return {
                overlaps(overlapsCol: string, values: unknown[]) {
                  call.overlapsCol = overlapsCol;
                  call.overlapsVals = values;
                  return Promise.resolve({
                    data: opts.rows ?? [],
                    error: opts.error ?? null,
                  });
                },
                then(resolve: (v: { data: unknown[] | null; error: { message: string } | null }) => void) {
                  const v = { data: opts.rows ?? [], error: opts.error ?? null };
                  resolve(v);
                  return Promise.resolve(v);
                },
              };
            },
            overlaps(overlapsCol: string, values: unknown[]) {
              call.overlapsCol = overlapsCol;
              call.overlapsVals = values;
              return Promise.resolve({
                data: opts.rows ?? [],
                error: opts.error ?? null,
              });
            },
          };
        },
      };
    },
  };
  return { client, calls };
}

Deno.test('loadWhitelist: queries `exercises` table with overlaps on equipment_required', async () => {
  const stub = makeStub({ rows: [] });
  await loadWhitelist(stub.client, ['barbell', 'dumbbells']);
  assertEquals(stub.calls.length, 1);
  assertEquals(stub.calls[0].table, 'exercises');
  assert(stub.calls[0].select.includes('id'), 'selects id');
  assert(stub.calls[0].select.includes('name'), 'selects name');
  assert(stub.calls[0].select.includes('category'), 'selects category');
  assert(stub.calls[0].select.includes('movement_pattern'), 'selects movement_pattern');
  assert(stub.calls[0].select.includes('muscle_group_primary'), 'selects muscle_group_primary');
  assert(stub.calls[0].select.includes('muscle_groups_secondary'), 'selects muscle_groups_secondary');
  assert(stub.calls[0].select.includes('equipment_required'), 'selects equipment_required');
  assertEquals(stub.calls[0].eqCol, 'is_active');
  assertEquals(stub.calls[0].eqVal, true);
  assertEquals(stub.calls[0].overlapsCol, 'equipment_required');
});

Deno.test('loadWhitelist: always includes bodyweight in allowed equipment set', async () => {
  const stub = makeStub({ rows: [] });
  await loadWhitelist(stub.client, ['barbell']);
  const vals = stub.calls[0].overlapsVals ?? [];
  assert(vals.includes('bodyweight'), 'bodyweight always allowed');
  assert(vals.includes('barbell'), 'user equipment included');
});

Deno.test('loadWhitelist: deduplicates equipment list', async () => {
  const stub = makeStub({ rows: [] });
  await loadWhitelist(stub.client, ['barbell', 'barbell', 'bodyweight']);
  const vals = stub.calls[0].overlapsVals ?? [];
  assertEquals(vals.length, new Set(vals).size, 'values are unique');
});

Deno.test('loadWhitelist: maps DB rows to picker Exercise shape', async () => {
  const dbRows = [
    {
      id: 'uuid-bench',
      name: 'Barbell Bench Press',
      category: 'compound',
      movement_pattern: 'horizontal_push',
      muscle_group_primary: 'chest',
      muscle_groups_secondary: ['triceps', 'shoulders'],
      equipment_required: ['barbell', 'bench'],
    },
    {
      id: 'uuid-curl',
      name: 'Bicep Curl',
      category: 'isolation',
      movement_pattern: 'bicep_iso',
      muscle_group_primary: 'biceps',
      muscle_groups_secondary: [],
      equipment_required: ['dumbbells'],
    },
  ];
  const stub = makeStub({ rows: dbRows });
  const result = await loadWhitelist(stub.client, ['barbell', 'bench', 'dumbbells']);
  assertEquals(result.length, 2);
  assertEquals(result[0].id, 'uuid-bench');
  assertEquals(result[0].name, 'Barbell Bench Press');
  assertEquals(result[0].muscle_primary, 'chest');
  assertEquals(result[0].muscle_secondary, ['triceps', 'shoulders']);
  assertEquals(result[0].equipment_required, ['barbell', 'bench']);
  assertEquals(result[0].movement_pattern, 'horizontal_push');
  assertEquals(result[0].category, 'compound_primary');
  assertEquals(result[1].category, 'isolation');
  assertEquals(result[1].muscle_secondary, []);
});

Deno.test('loadWhitelist: tolerates NULL secondary muscles / equipment', async () => {
  const stub = makeStub({
    rows: [{
      id: 'uuid-x',
      name: 'Bodyweight Squat',
      category: 'compound',
      movement_pattern: 'knee_dominant',
      muscle_group_primary: 'quads',
      muscle_groups_secondary: null,
      equipment_required: null,
    }],
  });
  const result = await loadWhitelist(stub.client, ['bodyweight']);
  assertEquals(result.length, 1);
  assertEquals(result[0].muscle_secondary, []);
  assertEquals(result[0].equipment_required, []);
});

Deno.test('loadWhitelist: propagates DB errors', async () => {
  const stub = makeStub({ error: { message: 'connection refused' } });
  let thrown: Error | null = null;
  try {
    await loadWhitelist(stub.client, ['barbell']);
  } catch (err) {
    thrown = err as Error;
  }
  assert(thrown !== null, 'error thrown');
  assert(thrown!.message.includes('connection refused'), 'error message surfaced');
});

Deno.test('loadWhitelist: empty equipment input still includes bodyweight', async () => {
  const stub = makeStub({ rows: [] });
  await loadWhitelist(stub.client, []);
  const vals = stub.calls[0].overlapsVals ?? [];
  assertEquals(vals, ['bodyweight']);
});
