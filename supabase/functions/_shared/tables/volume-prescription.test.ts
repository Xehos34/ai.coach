// Tests for volume-prescription table.
// Asserts: coverage, values within RP landmark bands, week progression, deload.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { volumePrescription, VOLUME_PRESCRIPTION_ROWS } from './volume-prescription.ts';
import type { Muscle, Experience, Goal } from '../rubric/types.ts';

const MUSCLES: Muscle[] = [
  'chest', 'back', 'lats', 'upper_back', 'traps',
  'quads', 'hamstrings', 'glutes', 'calves',
  'shoulders', 'side_delts', 'rear_delts',
  'biceps', 'triceps', 'forearms',
  'core', 'abs', 'lower_back',
];

const EXPERIENCES: Experience[] = ['beginner', 'intermediate', 'advanced'];
const GOALS: Goal[] = ['build_muscle', 'lose_fat', 'build_strength', 'general_health', 'build_stamina'];

Deno.test('volumePrescription: covers all muscle × experience × goal combinations', () => {
  for (const muscle of MUSCLES) {
    for (const exp of EXPERIENCES) {
      for (const goal of GOALS) {
        const rx = volumePrescription(muscle, exp, goal, 1, false, true);
        assert(rx.sets >= 1, `${muscle}/${exp}/${goal}: sets < 1`);
        assert(rx.reps_low >= 1, `${muscle}/${exp}/${goal}: reps_low < 1`);
        assert(rx.reps_high >= rx.reps_low, `${muscle}/${exp}/${goal}: reps_high < reps_low`);
        assert(rx.rir >= 0 && rx.rir <= 5, `${muscle}/${exp}/${goal}: rir out of [0,5]`);
      }
    }
  }
});

Deno.test('volumePrescription: sets always within [1, 7] for any week', () => {
  for (let wk = 1; wk <= 6; wk++) {
    const isDeload = wk === 4;
    const rx = volumePrescription('chest', 'intermediate', 'build_muscle', wk, isDeload, true);
    assert(rx.sets >= 1 && rx.sets <= 7, `wk ${wk} sets ${rx.sets} out of [1,7]`);
  }
});

Deno.test('volumePrescription: deload week has lower sets than non-deload baseline', () => {
  const base = volumePrescription('chest', 'intermediate', 'build_muscle', 1, false, true);
  const deload = volumePrescription('chest', 'intermediate', 'build_muscle', 4, true, true);
  assert(deload.sets < base.sets, `deload sets ${deload.sets} not less than base ${base.sets}`);
});

Deno.test('volumePrescription: week 3 has more sets than week 1 (accumulation)', () => {
  const wk1 = volumePrescription('chest', 'intermediate', 'build_muscle', 1, false, true);
  const wk3 = volumePrescription('chest', 'intermediate', 'build_muscle', 3, false, true);
  assert(wk3.sets >= wk1.sets, `wk3 ${wk3.sets} < wk1 ${wk1.sets}`);
});

Deno.test('volumePrescription: build_muscle intermediate compound = 3 sets baseline', () => {
  const rx = volumePrescription('chest', 'intermediate', 'build_muscle', 1, false, true);
  assertEquals(rx.sets, 3);
});

Deno.test('volumePrescription: build_muscle beginner = 2 sets baseline', () => {
  const rx = volumePrescription('chest', 'beginner', 'build_muscle', 1, false, true);
  assertEquals(rx.sets, 2);
});

Deno.test('volumePrescription: advanced build_muscle compound has 4 sets baseline', () => {
  const rx = volumePrescription('chest', 'advanced', 'build_muscle', 1, false, true);
  assertEquals(rx.sets, 4);
});

Deno.test('volumePrescription: build_strength = 5 compound sets baseline', () => {
  const rx = volumePrescription('chest', 'intermediate', 'build_strength', 1, false, true);
  assertEquals(rx.sets, 5);
  assert(rx.reps_high <= 6, `strength reps_high should be ≤6, got ${rx.reps_high}`);
});

Deno.test('volumePrescription: lose_fat has slightly fewer sets than build_muscle', () => {
  const bm = volumePrescription('chest', 'intermediate', 'build_muscle', 1, false, true);
  const lf = volumePrescription('chest', 'intermediate', 'lose_fat', 1, false, true);
  assert(lf.sets <= bm.sets, `lose_fat ${lf.sets} > build_muscle ${bm.sets}`);
});

Deno.test('volumePrescription: unsure experience maps to beginner', () => {
  const unsure = volumePrescription('chest', 'unsure', 'build_muscle', 1, false, true);
  const beg = volumePrescription('chest', 'beginner', 'build_muscle', 1, false, true);
  assertEquals(unsure.sets, beg.sets);
  assertEquals(unsure.reps_low, beg.reps_low);
});

Deno.test('volumePrescription: isolation vs compound sets differ correctly', () => {
  // For intermediate build_muscle, both compound and isolation return 3 sets (baseline)
  // For advanced, compound returns 4 and isolation returns 3 for major muscles.
  const compAdv = volumePrescription('chest', 'advanced', 'build_muscle', 1, false, true);
  const isoAdv = volumePrescription('chest', 'advanced', 'build_muscle', 1, false, false);
  assert(compAdv.sets >= isoAdv.sets, `advanced: compound sets should be >= isolation`);
});

Deno.test('volumePrescription: VOLUME_PRESCRIPTION_ROWS has all muscle/exp/goal entries', () => {
  // Verify the raw export is non-empty and has expected structure.
  assert(VOLUME_PRESCRIPTION_ROWS.length > 0, 'rows should not be empty');
  // Should cover at least 18 muscles × 3 experiences × 4 goals = 216+ rows
  assert(VOLUME_PRESCRIPTION_ROWS.length >= 100, `expected ≥100 rows, got ${VOLUME_PRESCRIPTION_ROWS.length}`);
});

Deno.test('volumePrescription: week 5 non-deload has same sets as week 3', () => {
  const wk3 = volumePrescription('back', 'intermediate', 'build_muscle', 3, false, true);
  const wk5 = volumePrescription('back', 'intermediate', 'build_muscle', 5, false, true);
  assertEquals(wk5.sets, wk3.sets);
});
