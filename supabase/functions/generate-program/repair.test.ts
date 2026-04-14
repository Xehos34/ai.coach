// Tests for repair — dispatches by Violation.suggested_step to correct step module.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { repair, type RepairContext } from './repair.ts';
import { normalizeProfile } from './steps/01-normalize-profile.ts';
import { selectStructure } from './steps/02-select-structure.ts';
import { pickExercises, type Exercise } from './steps/03-pick-exercises.ts';
import { planVolume } from './steps/04-plan-volume.ts';
import { mockTransport } from '../_shared/llm/transport.ts';
import type { NormalizedProfile, Violation, GeneratedProgram } from '../_shared/rubric/types.ts';
import { makeProgram } from '../_shared/rubric/fixtures.ts';

function mkEx(id: string, overrides: Partial<Exercise> = {}): Exercise {
  return {
    id, name: id, muscle_primary: 'chest', muscle_secondary: [],
    equipment_required: ['barbell', 'bench'], category: 'compound_primary',
    movement_pattern: 'horizontal_push', rank: 50, ...overrides,
  };
}

function bigWhitelist(): Exercise[] {
  const specs: Array<Partial<Exercise>> = [
    { id: 'bench', name: 'Bench', muscle_primary: 'chest', movement_pattern: 'horizontal_push' },
    { id: 'row', name: 'Row', muscle_primary: 'back', movement_pattern: 'horizontal_pull', category: 'compound_primary', equipment_required: ['barbell'] },
    { id: 'squat', name: 'Squat', muscle_primary: 'quads', movement_pattern: 'knee_dominant', category: 'compound_primary', equipment_required: ['barbell'] },
    { id: 'ohp', name: 'OHP', muscle_primary: 'shoulders', movement_pattern: 'vertical_push', category: 'compound_secondary', equipment_required: ['dumbbells'] },
    { id: 'curl', name: 'Curl', muscle_primary: 'biceps', movement_pattern: 'bicep_iso', category: 'isolation', equipment_required: ['dumbbells'] },
    { id: 'pushdown', name: 'Pushdown', muscle_primary: 'triceps', movement_pattern: 'tricep_iso', category: 'isolation', equipment_required: ['cable_machine'] },
    { id: 'rdl', name: 'RDL', muscle_primary: 'hamstrings', movement_pattern: 'hinge', category: 'compound_primary', equipment_required: ['barbell'] },
    { id: 'lat-raise', name: 'Lat Raise', muscle_primary: 'side_delts', movement_pattern: 'lateral_raise', category: 'isolation', equipment_required: ['dumbbells'] },
    { id: 'pullup', name: 'Pullup', muscle_primary: 'back', movement_pattern: 'vertical_pull', category: 'compound_primary', equipment_required: ['pull_up_bar'] },
    { id: 'thrust', name: 'Hip Thrust', muscle_primary: 'glutes', movement_pattern: 'hip_thrust', category: 'compound_secondary', equipment_required: ['barbell', 'bench'] },
    { id: 'calf', name: 'Calf', muscle_primary: 'calves', movement_pattern: 'calf_raise', category: 'isolation', equipment_required: ['bodyweight'] },
    { id: 'plank', name: 'Plank', muscle_primary: 'core', movement_pattern: 'core', category: 'isolation', equipment_required: ['bodyweight'] },
    { id: 'rear-fly', name: 'Rear Fly', muscle_primary: 'rear_delts', movement_pattern: 'rear_delt_iso', category: 'isolation', equipment_required: ['dumbbells'] },
    { id: 'shoulder-iso', name: 'Cable Iso', muscle_primary: 'side_delts', movement_pattern: 'shoulder_iso', category: 'isolation', equipment_required: ['cable_machine'] },
    { id: 'incline', name: 'Incline', muscle_primary: 'chest', movement_pattern: 'incline_push', category: 'compound_secondary' },
    { id: 'cable-fly', name: 'Cable Fly', muscle_primary: 'chest', movement_pattern: 'cable_fly', category: 'isolation', equipment_required: ['cable_machine'] },
    { id: 'leg-press', name: 'Leg Press', muscle_primary: 'quads', movement_pattern: 'leg_press', category: 'compound_secondary' },
  ];
  return specs.map((s) => mkEx(s.id!, s));
}

function profile(overrides: Record<string, unknown> = {}): NormalizedProfile {
  return normalizeProfile({
    user_id: 'u', age: 30, gender: 'male', weight_kg: 80, height_cm: 180,
    experience: 'intermediate', primary_goal: 'build_muscle',
    training_frequency: 4, session_duration: 90,
    equipment_access: ['barbell', 'dumbbells', 'bench', 'cable_machine', 'pull_up_bar', 'bodyweight'],
    injury_tags: [],
    ...overrides,
  });
}

function ctx(prof: NormalizedProfile): RepairContext {
  const transport = mockTransport({
    EASY: (opts) => {
      const slotCount = Number(opts.prompt.match(/Slots to fill: (\d+)/)?.[1] ?? 1);
      const ids = Array.from(opts.prompt.matchAll(/- ([\w-]+) \(/g)).map((m) => m[1]);
      return { slots: Array.from({ length: slotCount }, (_, i) => ({ slot_index: i, exercise_id: ids[i] ?? ids[0] })) };
    },
    MEDIUM: { summary: 'updated', coaching_notes_by_exercise_id: {} },
  });
  return {
    structure: selectStructure(prof),
    profile: prof,
    whitelist: bigWhitelist(),
    transport,
  };
}

Deno.test('repair: violations with suggested_step=4 trigger planVolume rerun', async () => {
  const prof = profile({});
  const c = ctx(prof);
  const { program } = await pickExercises(c.structure, prof, c.whitelist, c.transport);
  const initial = planVolume(program, c.structure, prof);
  const violations: Violation[] = [
    { gate_id: 'G03', severity: 'BLOCK', message: 'chest over MRV', locus: '/weeks/0', suggested_step: 4 },
    { gate_id: 'G03', severity: 'BLOCK', message: 'back under MEV', locus: '/weeks/0', suggested_step: 4 },
    { gate_id: 'G12', severity: 'FLAG', message: 'rest off', locus: '/weeks/0/sessions/0/exercises/0', suggested_step: 4 },
  ];
  const { program: repaired, unrepaired } = await repair(initial, violations, c);
  assertEquals(unrepaired.length, 0, 'all step-4 violations should be handled');
  assert(repaired.weeks.length === initial.weeks.length);
});

Deno.test('repair: suggested_step=2 re-runs structure selection', async () => {
  const prof = profile({});
  const c = ctx(prof);
  const { program } = await pickExercises(c.structure, prof, c.whitelist, c.transport);
  const violations: Violation[] = [
    { gate_id: 'G04', severity: 'BLOCK', message: 'wrong freq', suggested_step: 2 },
  ];
  const { unrepaired } = await repair(program, violations, c);
  assertEquals(unrepaired.length, 0);
});

Deno.test('repair: suggested_step=3 re-runs pickExercises with forbidden prior picks', async () => {
  const prof = profile({});
  const c = ctx(prof);
  const { program } = await pickExercises(c.structure, prof, c.whitelist, c.transport);
  const violations: Violation[] = [
    { gate_id: 'G07', severity: 'BLOCK', message: 'contraindicated', locus: '/weeks/0/sessions/0/exercises/0', suggested_step: 3 },
  ];
  const before = c.transport.callCount();
  await repair(program, violations, c);
  const after = c.transport.callCount();
  assert(after > before, 'transport should have been called for re-pick');
});

Deno.test('repair: suggested_step=5 re-runs prescribeLoad', async () => {
  const prof = profile({});
  const c = ctx(prof);
  const p0 = makeProgram();
  const violations: Violation[] = [
    { gate_id: 'G08', severity: 'BLOCK', message: 'rep range off', locus: '/weeks/0/sessions/0/exercises/0', suggested_step: 5 },
  ];
  const { program: repaired, unrepaired } = await repair(p0, violations, c);
  assertEquals(unrepaired.length, 0);
  assert(repaired.weeks.length > 0);
});

Deno.test('repair: suggested_step=7 re-invokes narrate', async () => {
  const prof = profile({});
  const c = ctx(prof);
  const p0 = makeProgram();
  const violations: Violation[] = [
    { gate_id: 'J3', severity: 'FLAG', message: 'weak narrative', suggested_step: 7 },
  ];
  const before = c.transport.callCount();
  const { program: repaired, unrepaired } = await repair(p0, violations, c);
  assertEquals(unrepaired.length, 0);
  const after = c.transport.callCount();
  assert(after > before, 'transport should have been called for narrate');
  assertEquals(repaired.summary, 'updated');
});

Deno.test('repair: unknown suggested_step → violation returned unrepaired', async () => {
  const prof = profile({});
  const c = ctx(prof);
  const p0 = makeProgram();
  const bogus: Violation[] = [
    { gate_id: 'Gxx', severity: 'BLOCK', message: 'unknown' }, // no suggested_step
  ];
  const { unrepaired } = await repair(p0, bogus, c);
  assertEquals(unrepaired.length, 1);
  assertEquals(unrepaired[0].gate_id, 'Gxx');
});

Deno.test('repair: multiple suggested_steps batched — one call per step (step-4 batch)', async () => {
  const prof = profile({});
  const c = ctx(prof);
  const { program } = await pickExercises(c.structure, prof, c.whitelist, c.transport);
  const initial = planVolume(program, c.structure, prof);
  const violations: Violation[] = [
    { gate_id: 'G03', severity: 'BLOCK', message: 'a', suggested_step: 4 },
    { gate_id: 'G03', severity: 'BLOCK', message: 'b', suggested_step: 4 },
    { gate_id: 'G03', severity: 'BLOCK', message: 'c', suggested_step: 4 },
  ];
  const { unrepaired } = await repair(initial, violations, c);
  // All handled by a single step-4 rerun.
  assertEquals(unrepaired.length, 0);
});
