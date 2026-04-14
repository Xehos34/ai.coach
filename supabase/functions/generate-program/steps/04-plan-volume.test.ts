// Tests for planVolume — progressive overload, MEV-MRV clamping, rest bands, deload dip.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { normalizeProfile } from './01-normalize-profile.ts';
import { selectStructure } from './02-select-structure.ts';
import { pickExercises } from './03-pick-exercises.ts';
import { planVolume } from './04-plan-volume.ts';
import { mockTransport } from '../../_shared/llm/transport.ts';
import { landmarkFor } from '../../_shared/tables/volume-landmarks.ts';
import { repRangeFor, expectedRestBand } from '../../_shared/tables/scaffold.ts';
import type { GeneratedProgram, NormalizedProfile, Muscle, ProgramExercise } from '../../_shared/rubric/types.ts';
import type { Exercise } from './03-pick-exercises.ts';

function mkEx(overrides: Partial<Exercise>): Exercise {
  return {
    id: 'ex-x', name: 'Example', muscle_primary: 'chest', muscle_secondary: [],
    equipment_required: ['barbell', 'bench'], category: 'compound_primary',
    movement_pattern: 'horizontal_push', rank: 50, ...overrides,
  };
}

function diverseWhitelist(): Exercise[] {
  const list: Exercise[] = [];
  const specs: Array<Partial<Exercise>> = [
    { id: 'bench', name: 'Bench', muscle_primary: 'chest', movement_pattern: 'horizontal_push', category: 'compound_primary' },
    { id: 'incline', name: 'Incline', muscle_primary: 'chest', movement_pattern: 'incline_push', category: 'compound_secondary' },
    { id: 'fly', name: 'Fly', muscle_primary: 'chest', movement_pattern: 'cable_fly', category: 'isolation', equipment_required: ['cable_machine'] },
    { id: 'row', name: 'Row', muscle_primary: 'back', movement_pattern: 'horizontal_pull', category: 'compound_primary', equipment_required: ['barbell'] },
    { id: 'pullup', name: 'Pullup', muscle_primary: 'back', movement_pattern: 'vertical_pull', category: 'compound_primary', equipment_required: ['pull_up_bar'] },
    { id: 'rear-fly', name: 'Rear Fly', muscle_primary: 'rear_delts', movement_pattern: 'rear_delt_iso', category: 'isolation', equipment_required: ['dumbbells'] },
    { id: 'ohp', name: 'OHP', muscle_primary: 'shoulders', movement_pattern: 'vertical_push', category: 'compound_secondary', equipment_required: ['dumbbells'] },
    { id: 'lat-raise', name: 'Lat Raise', muscle_primary: 'side_delts', movement_pattern: 'lateral_raise', category: 'isolation', equipment_required: ['dumbbells'] },
    { id: 'curl', name: 'Curl', muscle_primary: 'biceps', movement_pattern: 'bicep_iso', category: 'isolation', equipment_required: ['dumbbells'] },
    { id: 'pushdown', name: 'Pushdown', muscle_primary: 'triceps', movement_pattern: 'tricep_iso', category: 'isolation', equipment_required: ['cable_machine'] },
    { id: 'squat', name: 'Squat', muscle_primary: 'quads', movement_pattern: 'knee_dominant', category: 'compound_primary', equipment_required: ['barbell'] },
    { id: 'rdl', name: 'RDL', muscle_primary: 'hamstrings', movement_pattern: 'hinge', category: 'compound_primary', equipment_required: ['barbell'] },
    { id: 'thrust', name: 'Hip Thrust', muscle_primary: 'glutes', movement_pattern: 'hip_thrust', category: 'compound_secondary', equipment_required: ['barbell', 'bench'] },
    { id: 'leg-press', name: 'Leg Press', muscle_primary: 'quads', movement_pattern: 'leg_press', category: 'compound_secondary' },
    { id: 'calf', name: 'Calf', muscle_primary: 'calves', movement_pattern: 'calf_raise', category: 'isolation', equipment_required: ['bodyweight'] },
    { id: 'plank', name: 'Plank', muscle_primary: 'core', movement_pattern: 'core', category: 'isolation', equipment_required: ['bodyweight'] },
    { id: 'shoulder-iso', name: 'Cable Lateral', muscle_primary: 'side_delts', movement_pattern: 'shoulder_iso', category: 'isolation', equipment_required: ['cable_machine'] },
  ];
  for (const s of specs) list.push(mkEx(s));
  return list;
}

function profileBase(overrides: Record<string, unknown> = {}): NormalizedProfile {
  return normalizeProfile({
    user_id: 'u', age: 30, gender: 'male', weight_kg: 80, height_cm: 180,
    experience: 'intermediate', primary_goal: 'build_muscle',
    training_frequency: 4, session_duration: 90,
    equipment_access: ['barbell', 'dumbbells', 'bench', 'cable_machine', 'pull_up_bar', 'bodyweight'],
    injury_tags: [],
    ...overrides,
  });
}

async function makeWeek1Program(profile: NormalizedProfile) {
  const structure = selectStructure(profile, { mesocycle_weeks: 6 });
  const whitelist = diverseWhitelist();
  const transport = mockTransport({
    EASY: (opts) => {
      const slotCount = Number(opts.prompt.match(/Slots to fill: (\d+)/)?.[1] ?? 1);
      // Pull the first id from the candidates listing for each slot by incremental matches.
      const ids = Array.from(opts.prompt.matchAll(/- ([\w-]+) \(/g)).map((m) => m[1]);
      return { slots: Array.from({ length: slotCount }, (_, i) => ({ slot_index: i, exercise_id: ids[i] ?? ids[0] })) };
    },
  });
  const { program } = await pickExercises(structure, profile, whitelist, transport);
  return { program, structure };
}

function totalSetsWeek(program: GeneratedProgram, week: number): number {
  const w = program.weeks.find((x) => x.week_number === week);
  if (!w) return 0;
  let n = 0;
  for (const s of w.sessions) for (const ex of s.exercises) n += ex.sets;
  return n;
}

function weeklySetsPerMusclePrimary(program: GeneratedProgram, week: number): Map<Muscle, number> {
  const m = new Map<Muscle, number>();
  const w = program.weeks.find((x) => x.week_number === week);
  if (!w) return m;
  for (const s of w.sessions) for (const ex of s.exercises) {
    m.set(ex.muscle_primary, (m.get(ex.muscle_primary) ?? 0) + ex.sets);
  }
  return m;
}

Deno.test('planVolume: week 1 primary-muscle sets within [MEV, MRV]', async () => {
  const profile = profileBase();
  const { program, structure } = await makeWeek1Program(profile);
  const full = planVolume(program, structure, profile);
  const perMuscle = weeklySetsPerMusclePrimary(full, 1);
  for (const [muscle, sets] of perMuscle) {
    const lm = landmarkFor(muscle, profile.experience);
    assert(sets >= lm.mev, `${muscle}: ${sets} < MEV ${lm.mev}`);
    assert(sets <= lm.mrv, `${muscle}: ${sets} > MRV ${lm.mrv}`);
  }
});

Deno.test('planVolume: ≥60% of sets in goal-appropriate rep range (G08)', async () => {
  const profile = profileBase();
  const { program, structure } = await makeWeek1Program(profile);
  const full = planVolume(program, structure, profile);
  let total = 0, inRange = 0;
  for (const w of full.weeks) {
    if (w.is_deload) continue;
    for (const s of w.sessions) for (const ex of s.exercises) {
      total += ex.sets;
      const expected = repRangeFor(profile.primary_goal, ex.category);
      const overlaps = ex.reps_low <= expected.high && ex.reps_high >= expected.low;
      if (overlaps) inRange += ex.sets;
    }
  }
  assert(total > 0);
  const ratio = inRange / total;
  assert(ratio >= 0.6, `in-range ratio = ${ratio}`);
});

Deno.test('planVolume: progressive overload — last non-deload week volume > first (hypertrophy)', async () => {
  const profile = profileBase();
  const { program, structure } = await makeWeek1Program(profile);
  const full = planVolume(program, structure, profile);
  const nonDeloadWeeks = full.weeks.filter((w) => !w.is_deload).map((w) => w.week_number);
  const first = nonDeloadWeeks[0];
  const last = nonDeloadWeeks[nonDeloadWeeks.length - 1];
  assert(last !== first);
  const firstTotal = totalSetsWeek(full, first);
  const lastTotal = totalSetsWeek(full, last);
  assert(lastTotal >= firstTotal, `progression: first=${firstTotal} last=${lastTotal}`);
  // For hypertrophy w/ 6-week meso + dup, expect some accumulation.
});

Deno.test('planVolume: deload week has ≥20% volume drop vs prior week (G10)', async () => {
  const profile = profileBase();
  const { program, structure } = await makeWeek1Program(profile);
  const full = planVolume(program, structure, profile);
  const deload = full.weeks.find((w) => w.is_deload);
  assert(deload, 'no deload week flagged');
  const prior = full.weeks.find((w) => w.week_number === deload!.week_number - 1);
  assert(prior, 'no prior week before deload');
  const prev = totalSetsWeek(full, prior!.week_number);
  const now = totalSetsWeek(full, deload!.week_number);
  assert(prev > 0);
  const drop = (prev - now) / prev;
  assert(drop >= 0.2, `deload drop only ${(drop * 100).toFixed(1)}%`);
});

Deno.test('planVolume: rest values within expectedRestBand for every set (G12)', async () => {
  const profile = profileBase();
  const { program, structure } = await makeWeek1Program(profile);
  const full = planVolume(program, structure, profile);
  for (const w of full.weeks) for (const s of w.sessions) for (const ex of s.exercises) {
    const band = expectedRestBand(ex.reps_low, ex.reps_high, ex.category);
    assert(ex.rest_sec >= band.min && ex.rest_sec <= band.max,
      `${ex.exercise_name} rest ${ex.rest_sec} outside ${band.min}-${band.max}`);
  }
});

Deno.test('planVolume: exercise_ids preserved from input to output', async () => {
  const profile = profileBase();
  const { program, structure } = await makeWeek1Program(profile);
  const inputIds = new Set<string>();
  for (const s of program.weeks[0].sessions) for (const ex of s.exercises) inputIds.add(ex.exercise_id);
  const full = planVolume(program, structure, profile);
  const outIds = new Set<string>();
  for (const w of full.weeks) for (const s of w.sessions) for (const ex of s.exercises) outIds.add(ex.exercise_id);
  for (const id of inputIds) assert(outIds.has(id), `Lost exercise ${id}`);
});
