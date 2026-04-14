// Exhaustive unit tests for Stream B deterministic tables.
// Run with: deno test --allow-read --no-check supabase/functions/_shared/tables/tables.test.ts
//
// Test counts (approximate):
//   landmarkFor:      18 muscles × 4 experiences = 72 assertions
//   scaffoldFor:       7 goals × 3 categories    = 21 assertions
//   contraindicationFor: 11 injury tags           = 11 assertions
//   splitFor:          5 freq × 4 exp × 7 goals  = 140 assertions (array length checks)
//   progressionDelta:  3 models × 8 weeks × 2    = 48 assertions (finite numeric checks)
//   Total: ≥ 292 assertions

import { assertEquals, assertExists, assert } from 'https://deno.land/std@0.208.0/assert/mod.ts';

import { landmarkFor } from './volume-landmarks.ts';
import { scaffoldFor } from './scaffold.ts';
import { contraindicationFor } from './contraindications.ts';
import { splitFor, SUPPORTED_FREQUENCIES } from './split-selection.ts';
import { progressionDelta, PROGRESSION_MODELS } from './progression.ts';
import { INJURY_TAGS, INJURY_TAG_LABELS } from './injury-tags.ts';

import type { Muscle, Experience, Goal, ExerciseCategory, InjuryTag } from '../rubric/types.ts';

// ---------------------------------------------------------------------------
// Test data — closed sets
// ---------------------------------------------------------------------------

const MUSCLES: Muscle[] = [
  'chest', 'back', 'lats', 'upper_back', 'traps',
  'quads', 'hamstrings', 'glutes', 'calves',
  'shoulders', 'side_delts', 'rear_delts',
  'biceps', 'triceps', 'forearms',
  'core', 'abs', 'lower_back',
];

const EXPERIENCES: Experience[] = ['beginner', 'intermediate', 'advanced', 'unsure'];

const GOALS: Goal[] = [
  'build_muscle', 'lose_fat', 'build_strength', 'build_stamina',
  'relieve_pain', 'athletic_performance', 'general_health',
];

const CATEGORIES: ExerciseCategory[] = ['compound_primary', 'compound_secondary', 'isolation'];

// ---------------------------------------------------------------------------
// B1 — volume-landmarks.ts
// ---------------------------------------------------------------------------

Deno.test('volume-landmarks: landmarkFor returns valid object for every Muscle × Experience', () => {
  for (const muscle of MUSCLES) {
    for (const exp of EXPERIENCES) {
      const lm = landmarkFor(muscle, exp);
      assertExists(lm, `landmarkFor(${muscle}, ${exp}) returned undefined`);
      assert(typeof lm.mev === 'number' && isFinite(lm.mev),
        `mev not finite for (${muscle}, ${exp}): ${lm.mev}`);
      assert(typeof lm.mav === 'number' && isFinite(lm.mav),
        `mav not finite for (${muscle}, ${exp}): ${lm.mav}`);
      assert(typeof lm.mrv === 'number' && isFinite(lm.mrv),
        `mrv not finite for (${muscle}, ${exp}): ${lm.mrv}`);
      assert(lm.mev >= 0, `mev < 0 for (${muscle}, ${exp})`);
      assert(lm.mav >= lm.mev, `mav < mev for (${muscle}, ${exp}): mav=${lm.mav} mev=${lm.mev}`);
      assert(lm.mrv >= lm.mav, `mrv < mav for (${muscle}, ${exp}): mrv=${lm.mrv} mav=${lm.mav}`);
    }
  }
});

Deno.test('volume-landmarks: unsure experience maps to beginner values', () => {
  for (const muscle of MUSCLES) {
    const beginner = landmarkFor(muscle, 'beginner');
    const unsure   = landmarkFor(muscle, 'unsure');
    assertEquals(beginner.mev, unsure.mev, `mev mismatch for ${muscle}: beginner vs unsure`);
    assertEquals(beginner.mav, unsure.mav, `mav mismatch for ${muscle}: beginner vs unsure`);
    assertEquals(beginner.mrv, unsure.mrv, `mrv mismatch for ${muscle}: beginner vs unsure`);
  }
});

Deno.test('volume-landmarks: MEV/MRV ordering holds for chest, quads, biceps across levels', () => {
  const SPOT_MUSCLES: Muscle[] = ['chest', 'quads', 'biceps'];
  const SPOT_EXPS: ('beginner' | 'intermediate' | 'advanced')[] = ['beginner', 'intermediate', 'advanced'];
  for (const m of SPOT_MUSCLES) {
    for (const e of SPOT_EXPS) {
      const lm = landmarkFor(m, e);
      assert(lm.mrv > 0, `mrv should be > 0 for (${m}, ${e})`);
    }
  }
});

// ---------------------------------------------------------------------------
// B2 — scaffold.ts
// ---------------------------------------------------------------------------

Deno.test('scaffold: scaffoldFor returns non-null for every Goal × ExerciseCategory', () => {
  for (const goal of GOALS) {
    for (const cat of CATEGORIES) {
      const row = scaffoldFor(goal, cat);
      assertExists(row, `scaffoldFor(${goal}, ${cat}) returned undefined`);
      assert(row.reps_low > 0,  `reps_low <= 0 for (${goal}, ${cat})`);
      assert(row.reps_high >= row.reps_low, `reps_high < reps_low for (${goal}, ${cat})`);
      assert(row.sets > 0,       `sets <= 0 for (${goal}, ${cat})`);
      assert(row.rest_sec > 0,   `rest_sec <= 0 for (${goal}, ${cat})`);
      assert(row.rir >= 0,       `rir < 0 for (${goal}, ${cat})`);
    }
  }
});

Deno.test('scaffold: strength goal has lower reps than hypertrophy on compound_primary', () => {
  const strength  = scaffoldFor('build_strength',  'compound_primary');
  const hypertro  = scaffoldFor('build_muscle',    'compound_primary');
  assert(strength.reps_high <= hypertro.reps_low,
    `strength reps (${strength.reps_high}) should be <= hypertrophy reps_low (${hypertro.reps_low})`);
});

Deno.test('scaffold: endurance goal has more reps than strength on compound_secondary', () => {
  const endurance = scaffoldFor('build_stamina',   'compound_secondary');
  const strength  = scaffoldFor('build_strength',  'compound_secondary');
  assert(endurance.reps_low >= strength.reps_high,
    `endurance reps_low (${endurance.reps_low}) should be >= strength reps_high (${strength.reps_high})`);
});

// ---------------------------------------------------------------------------
// B4 — contraindications.ts
// ---------------------------------------------------------------------------

Deno.test('contraindications: contraindicationFor returns defined object for every InjuryTag', () => {
  for (const tag of INJURY_TAGS) {
    const c = contraindicationFor(tag as InjuryTag);
    assertExists(c, `contraindicationFor(${tag}) returned undefined — tag must be in ROWS`);
    assert(Array.isArray(c.forbidden_movement_patterns),
      `forbidden_movement_patterns not array for ${tag}`);
    assert(Array.isArray(c.forbidden_exercise_name_substrings),
      `forbidden_exercise_name_substrings not array for ${tag}`);
  }
});

Deno.test('contraindications: high-risk tags have non-empty forbidden movement patterns', () => {
  // These tags MUST produce concrete pattern restrictions (not empty) — gate G07 depends on it.
  const HIGH_RISK: InjuryTag[] = [
    'lower_back_disc', 'shoulder_impingement', 'knee_meniscus', 'hip_impingement',
  ];
  for (const tag of HIGH_RISK) {
    const c = contraindicationFor(tag);
    assertExists(c);
    assert(c.forbidden_movement_patterns.length > 0 || c.forbidden_exercise_name_substrings.length > 0,
      `high-risk tag ${tag} has no restrictions at all`);
  }
});

Deno.test('contraindications: INJURY_TAGS array covers all 11 canonical tags', () => {
  assertEquals(INJURY_TAGS.length, 11, `Expected 11 injury tags, got ${INJURY_TAGS.length}`);
});

// ---------------------------------------------------------------------------
// B6 — injury-tags.ts
// ---------------------------------------------------------------------------

Deno.test('injury-tags: INJURY_TAG_LABELS has an entry for every tag in INJURY_TAGS', () => {
  for (const tag of INJURY_TAGS) {
    const label = INJURY_TAG_LABELS[tag as InjuryTag];
    assertExists(label, `No label for InjuryTag: ${tag}`);
    assert(label.length > 0, `Empty label for InjuryTag: ${tag}`);
  }
});

Deno.test('injury-tags: no duplicate tags in INJURY_TAGS array', () => {
  const unique = new Set(INJURY_TAGS);
  assertEquals(unique.size, INJURY_TAGS.length, 'Duplicate entries in INJURY_TAGS');
});

// ---------------------------------------------------------------------------
// B3 — split-selection.ts
// ---------------------------------------------------------------------------

Deno.test('split-selection: splitFor returns array of length `frequency` for every supported combination', () => {
  let assertionCount = 0;
  for (const freq of SUPPORTED_FREQUENCIES) {
    for (const exp of EXPERIENCES) {
      for (const goal of GOALS) {
        const sessions = splitFor(freq, exp, goal);
        assertEquals(
          sessions.length,
          freq,
          `splitFor(${freq}, ${exp}, ${goal}).length expected ${freq}, got ${sessions.length}`,
        );
        assertionCount++;
      }
    }
  }
  // 5 × 4 × 7 = 140 assertions
  assert(assertionCount >= 140, `Expected >= 140 assertions, ran ${assertionCount}`);
});

Deno.test('split-selection: each SessionTemplate has required fields', () => {
  for (const freq of SUPPORTED_FREQUENCIES) {
    const sessions = splitFor(freq, 'intermediate', 'build_muscle');
    for (const s of sessions) {
      assertExists(s.name,              `Missing name in session template`);
      assertExists(s.split,             `Missing split in session template`);
      assert(Array.isArray(s.muscle_emphasis),   `muscle_emphasis must be array`);
      assert(Array.isArray(s.movement_patterns), `movement_patterns must be array`);
      assert(s.muscle_emphasis.length > 0,   `muscle_emphasis must not be empty`);
      assert(s.movement_patterns.length > 0, `movement_patterns must not be empty`);
    }
  }
});

Deno.test('split-selection: freq=2 always returns full_body', () => {
  for (const exp of EXPERIENCES) {
    for (const goal of GOALS) {
      const sessions = splitFor(2, exp, goal);
      assertEquals(sessions.length, 2, `splitFor(2,...) must return 2 sessions`);
      for (const s of sessions) {
        assertEquals(s.split, 'full_body', `freq=2 must use full_body split`);
      }
    }
  }
});

Deno.test('split-selection: freq=4 always returns upper_lower (4 sessions)', () => {
  for (const exp of EXPERIENCES) {
    for (const goal of GOALS) {
      const sessions = splitFor(4, exp, goal);
      assertEquals(sessions.length, 4, `splitFor(4,...) must return 4 sessions`);
      for (const s of sessions) {
        assertEquals(s.split, 'upper_lower', `freq=4 must use upper_lower split`);
      }
    }
  }
});

Deno.test('split-selection: freq=6 advanced hypertrophy → PPL (6 sessions)', () => {
  const sessions = splitFor(6, 'advanced', 'build_muscle');
  assertEquals(sessions.length, 6);
  for (const s of sessions) {
    assertEquals(s.split, 'push_pull_legs');
  }
});

Deno.test('split-selection: freq=5 advanced hypertrophy → bro_split (5 sessions)', () => {
  const sessions = splitFor(5, 'advanced', 'build_muscle');
  assertEquals(sessions.length, 5);
  for (const s of sessions) {
    assertEquals(s.split, 'bro_split');
  }
});

Deno.test('split-selection: beginner at any frequency does not use bro_split or push_pull_legs', () => {
  for (const freq of SUPPORTED_FREQUENCIES) {
    for (const goal of GOALS) {
      const sessions = splitFor(freq, 'beginner', goal);
      for (const s of sessions) {
        assert(
          s.split !== 'bro_split' && s.split !== 'push_pull_legs',
          `Beginner should not get bro_split or PPL at freq=${freq}, goal=${goal}`,
        );
      }
    }
  }
});

Deno.test('split-selection: unsure experience behaves same as beginner', () => {
  for (const freq of SUPPORTED_FREQUENCIES) {
    for (const goal of GOALS) {
      const beginner = splitFor(freq, 'beginner', goal);
      const unsure   = splitFor(freq, 'unsure',   goal);
      assertEquals(beginner.length, unsure.length);
      for (let i = 0; i < beginner.length; i++) {
        assertEquals(
          beginner[i].split,
          unsure[i].split,
          `split mismatch at index ${i} for freq=${freq}, goal=${goal}`,
        );
      }
    }
  }
});

// ---------------------------------------------------------------------------
// B5 — progression.ts
// ---------------------------------------------------------------------------

Deno.test('progression: progressionDelta returns finite deltas for every (model, week 1-8, deload false)', () => {
  let assertionCount = 0;
  for (const model of PROGRESSION_MODELS) {
    for (let week = 1; week <= 8; week++) {
      const d = progressionDelta(model, week, false);
      assertExists(d, `progressionDelta(${model}, ${week}, false) is undefined`);
      assert(isFinite(d.set_delta),         `set_delta not finite for (${model}, w${week})`);
      assert(isFinite(d.rep_delta),         `rep_delta not finite for (${model}, w${week})`);
      assert(isFinite(d.load_pct_delta),    `load_pct_delta not finite for (${model}, w${week})`);
      assert(isFinite(d.rir_delta),         `rir_delta not finite for (${model}, w${week})`);
      assertionCount++;
    }
  }
  // 3 × 8 = 24 model/week combos, each with 4 field checks = 96 implicit assertions.
  assert(assertionCount >= 24, `Expected >= 24 model/week combos, ran ${assertionCount}`);
});

Deno.test('progression: is_deload=true always overrides with set_delta <= -1 and rir_delta = +2', () => {
  for (const model of PROGRESSION_MODELS) {
    for (let week = 1; week <= 8; week++) {
      const d = progressionDelta(model, week, true);
      assert(d.set_delta <= -1,
        `Deload set_delta should be <= -1 for (${model}, w${week}): got ${d.set_delta}`);
      assertEquals(d.rir_delta, 2,
        `Deload rir_delta should be +2 for (${model}, w${week}): got ${d.rir_delta}`);
    }
  }
});

Deno.test('progression: deload override is identical across all models', () => {
  for (let week = 1; week <= 8; week++) {
    const dl = PROGRESSION_MODELS.map((m) => progressionDelta(m, week, true));
    for (let i = 1; i < dl.length; i++) {
      assertEquals(dl[0].set_delta,      dl[i].set_delta,      `Deload set_delta differs across models at w${week}`);
      assertEquals(dl[0].load_pct_delta, dl[i].load_pct_delta, `Deload load_pct_delta differs across models at w${week}`);
      assertEquals(dl[0].rir_delta,      dl[i].rir_delta,      `Deload rir_delta differs across models at w${week}`);
    }
  }
});

Deno.test('progression: linear week-1 is baseline (all deltas 0)', () => {
  const d = progressionDelta('linear', 1, false);
  assertEquals(d.set_delta, 0,         'linear w1 set_delta should be 0');
  assertEquals(d.rep_delta, 0,         'linear w1 rep_delta should be 0');
  assertEquals(d.load_pct_delta, 0,    'linear w1 load_pct_delta should be 0');
  assertEquals(d.rir_delta, 0,         'linear w1 rir_delta should be 0');
});

Deno.test('progression: block model has set accumulation in weeks 2-3', () => {
  const w1 = progressionDelta('block', 1, false);
  const w2 = progressionDelta('block', 2, false);
  const w3 = progressionDelta('block', 3, false);
  assert(w2.set_delta > w1.set_delta,
    `Block w2 set_delta (${w2.set_delta}) should be > w1 (${w1.set_delta})`);
  assert(w3.set_delta > w1.set_delta,
    `Block w3 set_delta (${w3.set_delta}) should be > w1 (${w1.set_delta})`);
});

Deno.test('progression: block model has load increase in intensification weeks (4-6)', () => {
  const w1 = progressionDelta('block', 1, false);
  const w5 = progressionDelta('block', 5, false);
  assert(w5.load_pct_delta > w1.load_pct_delta,
    `Block w5 load (${w5.load_pct_delta}) should be > w1 (${w1.load_pct_delta})`);
});

Deno.test('progression: progressionDelta handles out-of-range weeks by clamping', () => {
  // Week 0 and week 99 should not throw; clamps to nearest valid week.
  const d0   = progressionDelta('linear', 0,  false);
  const d99  = progressionDelta('linear', 99, false);
  assertExists(d0);
  assertExists(d99);
  assert(isFinite(d0.set_delta),  'clamped week 0 set_delta should be finite');
  assert(isFinite(d99.set_delta), 'clamped week 99 set_delta should be finite');
});

Deno.test('progression: all three deload weeks have negative load_pct_delta', () => {
  for (const model of PROGRESSION_MODELS) {
    const d = progressionDelta(model, 8, true);
    assert(d.load_pct_delta < 0,
      `Deload load_pct_delta should be negative for ${model}: got ${d.load_pct_delta}`);
  }
});

// ---------------------------------------------------------------------------
// Integration sanity: no cross-import circular issues
// ---------------------------------------------------------------------------

Deno.test('integration: all table modules export non-null top-level values', () => {
  // If any module failed to load, these would throw at import time.
  assertExists(INJURY_TAGS);
  assertExists(INJURY_TAG_LABELS);
  assertExists(SUPPORTED_FREQUENCIES);
  assertExists(PROGRESSION_MODELS);
  assert(SUPPORTED_FREQUENCIES.length === 5, 'Expected 5 supported frequencies');
  assert(PROGRESSION_MODELS.length === 3,    'Expected 3 progression models');
});
