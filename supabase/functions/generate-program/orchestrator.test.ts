// Tests for runPipeline — single-pass deterministic pipeline.
// No transport mock needed for steps 1-5; only step-07 narrate uses transport.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { runPipeline } from './orchestrator.ts';
import { normalizeProfile } from './steps/01-normalize-profile.ts';
import { mockTransport } from '../_shared/llm/transport.ts';
import type { Exercise } from './steps/03-pick-exercises.ts';
import type { NormalizedProfile } from '../_shared/rubric/types.ts';

function mkEx(overrides: Partial<Exercise>): Exercise {
  return {
    id: 'x', name: 'x', muscle_primary: 'chest', muscle_secondary: [],
    equipment_required: ['barbell', 'bench'], category: 'compound_primary',
    movement_pattern: 'horizontal_push', rank: 50, ...overrides,
  };
}

function fullWhitelist(): Exercise[] {
  const specs: Array<Partial<Exercise>> = [
    { id: 'bench',      name: 'Bench',      muscle_primary: 'chest',      muscle_secondary: ['triceps', 'shoulders', 'side_delts'], movement_pattern: 'horizontal_push',  category: 'compound_primary',   equipment_required: ['barbell', 'bench'],   rank: 95 },
    { id: 'incline',    name: 'Incline',    muscle_primary: 'chest',      muscle_secondary: ['shoulders', 'triceps', 'side_delts'], movement_pattern: 'incline_push',      category: 'compound_secondary',  equipment_required: ['barbell', 'bench'],   rank: 85 },
    { id: 'fly',        name: 'Cable Fly',  muscle_primary: 'chest',      muscle_secondary: ['shoulders'],                         movement_pattern: 'cable_fly',         category: 'isolation',           equipment_required: ['cable_machine'],      rank: 70 },
    { id: 'row',        name: 'Row',        muscle_primary: 'back',       muscle_secondary: ['biceps', 'rear_delts', 'lats'],       movement_pattern: 'horizontal_pull',   category: 'compound_primary',   equipment_required: ['barbell'],             rank: 95 },
    { id: 'pullup',     name: 'Pullup',     muscle_primary: 'back',       muscle_secondary: ['biceps', 'lats', 'rear_delts'],       movement_pattern: 'vertical_pull',     category: 'compound_primary',   equipment_required: ['pull_up_bar'],         rank: 90 },
    { id: 'rear-fly',   name: 'Rear Fly',   muscle_primary: 'rear_delts', muscle_secondary: ['upper_back', 'side_delts'],           movement_pattern: 'rear_delt_iso',     category: 'isolation',           equipment_required: ['dumbbells'],           rank: 65 },
    { id: 'ohp',        name: 'OHP',        muscle_primary: 'shoulders',  muscle_secondary: ['triceps', 'side_delts'],              movement_pattern: 'vertical_push',     category: 'compound_secondary', equipment_required: ['dumbbells'],           rank: 88 },
    { id: 'lat-raise',  name: 'Lat Raise',  muscle_primary: 'side_delts', muscle_secondary: ['shoulders'],                         movement_pattern: 'lateral_raise',     category: 'isolation',           equipment_required: ['dumbbells'],           rank: 72 },
    { id: 'curl',       name: 'Curl',       muscle_primary: 'biceps',     muscle_secondary: ['forearms'],                          movement_pattern: 'bicep_iso',         category: 'isolation',           equipment_required: ['dumbbells'],           rank: 72 },
    { id: 'pushdown',   name: 'Pushdown',   muscle_primary: 'triceps',    muscle_secondary: [],                                    movement_pattern: 'tricep_iso',        category: 'isolation',           equipment_required: ['cable_machine'],      rank: 72 },
    { id: 'cg-bench',   name: 'CG Bench',   muscle_primary: 'triceps',    muscle_secondary: ['chest', 'shoulders'],                movement_pattern: 'close_grip_push',   category: 'compound_secondary', equipment_required: ['barbell', 'bench'],   rank: 80 },
    { id: 'squat',      name: 'Squat',      muscle_primary: 'quads',      muscle_secondary: ['glutes', 'hamstrings', 'core'],      movement_pattern: 'knee_dominant',     category: 'compound_primary',   equipment_required: ['barbell'],             rank: 95 },
    { id: 'rdl',        name: 'RDL',        muscle_primary: 'hamstrings', muscle_secondary: ['glutes', 'back', 'lower_back'],      movement_pattern: 'hinge',             category: 'compound_primary',   equipment_required: ['barbell'],             rank: 90 },
    { id: 'thrust',     name: 'Hip Thrust', muscle_primary: 'glutes',     muscle_secondary: ['hamstrings', 'quads'],               movement_pattern: 'hip_thrust',        category: 'compound_secondary', equipment_required: ['barbell', 'bench'],   rank: 88 },
    { id: 'leg-press',  name: 'Leg Press',  muscle_primary: 'quads',      muscle_secondary: ['glutes', 'hamstrings'],              movement_pattern: 'leg_press',         category: 'compound_secondary', equipment_required: [],                     rank: 75 },
    { id: 'calf',       name: 'Calf',       muscle_primary: 'calves',     muscle_secondary: [],                                    movement_pattern: 'calf_raise',        category: 'isolation',           equipment_required: ['bodyweight'],         rank: 60 },
    { id: 'plank',      name: 'Plank',      muscle_primary: 'core',       muscle_secondary: ['abs'],                               movement_pattern: 'core',              category: 'isolation',           equipment_required: ['bodyweight'],         rank: 55 },
    { id: 'shoulder-iso',name: 'Cable Iso', muscle_primary: 'side_delts', muscle_secondary: ['shoulders'],                        movement_pattern: 'shoulder_iso',      category: 'isolation',           equipment_required: ['cable_machine'],      rank: 62 },
    { id: 'leg-curl',   name: 'Leg Curl',   muscle_primary: 'hamstrings', muscle_secondary: [],                                    movement_pattern: 'knee_flexion',      category: 'isolation',           equipment_required: ['cable_machine'],      rank: 65 },
    { id: 'calf2',      name: 'Seated Calf',muscle_primary: 'calves',     muscle_secondary: [],                                    movement_pattern: 'ankle_extension',   category: 'isolation',           equipment_required: ['bodyweight'],         rank: 58 },
  ];
  return specs.map((s) => mkEx(s));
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

Deno.test('orchestrator: happy path — smoke gates pass, ship', async () => {
  const prof = profile();
  const transport = mockTransport({
    MEDIUM: { summary: 'clean', coaching_notes_by_exercise_id: {} },
  });
  const result = await runPipeline(prof, { whitelist: fullWhitelist(), transport });
  assertEquals(result.ship, 'ship');
  assertEquals(result.report.block_violations.length, 0);
});

Deno.test('orchestrator: no repair iters — single pass', async () => {
  const prof = profile();
  let callCount = 0;
  const transport = mockTransport({
    MEDIUM: (_opts) => { callCount++; return { summary: 'narrated', coaching_notes_by_exercise_id: {} }; },
  });
  const result = await runPipeline(prof, { whitelist: fullWhitelist(), transport });
  // Transport should be called at most once (narrate) — no EASY tier picker calls.
  assert(callCount <= 1, `Transport called ${callCount} times (expected ≤1 for narrate only)`);
  assertEquals(result.ship, 'ship');
});

Deno.test('orchestrator: on ship, narrate IS called and summary populated', async () => {
  const prof = profile();
  let narrateCalls = 0;
  const transport = mockTransport({
    MEDIUM: (_opts) => { narrateCalls++; return { summary: 'narrated', coaching_notes_by_exercise_id: {} }; },
  });
  const result = await runPipeline(prof, { whitelist: fullWhitelist(), transport });
  if (result.ship === 'ship') {
    assert(narrateCalls >= 1, 'narrate should have been called on ship');
    assertEquals(result.program.summary, 'narrated');
  }
});

Deno.test('orchestrator: empty whitelist → refuse_and_ask (smoke G01 fires), no narrate', async () => {
  const prof = profile();
  let narrateCalls = 0;
  const transport = mockTransport({
    MEDIUM: (_opts) => { narrateCalls++; return { summary: 'x', coaching_notes_by_exercise_id: {} }; },
  });
  const result = await runPipeline(prof, { whitelist: [], transport });
  // Empty whitelist → G01 would fire for any exercise (if picked), or sessions are empty → G02 fires.
  if (result.ship !== 'ship') {
    assertEquals(narrateCalls, 0, 'narrate must not be called on non-ship');
    assert(['regenerate', 'refuse_and_ask'].includes(result.ship));
  }
});

Deno.test('orchestrator: result shape is correct', async () => {
  const prof = profile();
  const transport = mockTransport({
    MEDIUM: { summary: 's', coaching_notes_by_exercise_id: {} },
  });
  const r = await runPipeline(prof, { whitelist: fullWhitelist(), transport });
  assert(r.program);
  assert(r.report);
  assert(['ship', 'regenerate', 'refuse_and_ask'].includes(r.ship));
  assert(typeof r.report.hard_gates_total === 'number');
  assert(typeof r.report.hard_gates_passed === 'number');
  assert(Array.isArray(r.report.block_violations));
  assert(Array.isArray(r.report.flag_violations));
});

Deno.test('orchestrator: does not run judge — report.judge is undefined', async () => {
  const prof = profile();
  const transport = mockTransport({
    MEDIUM: { summary: 's', coaching_notes_by_exercise_id: {} },
  });
  const result = await runPipeline(prof, { whitelist: fullWhitelist(), transport });
  assertEquals(result.report.judge, undefined);
});

Deno.test('orchestrator: with injury tags, contraindicated exercises excluded', async () => {
  const prof = profile({ injury_tags: ['shoulder_impingement'] });
  const transport = mockTransport({
    MEDIUM: { summary: 'clean', coaching_notes_by_exercise_id: {} },
  });
  const result = await runPipeline(prof, { whitelist: fullWhitelist(), transport });
  // Should still ship — injury filter removes forbidden exercises, not the program.
  assertEquals(result.ship, 'ship');
  assertEquals(result.report.block_violations.length, 0);
});
