'use strict';
const assert = require('assert');

// ============================================================
// MEV/MRV constants — mirrors n8n Code node / program generation
// Source: Israetel / Renaissance Periodization, Schoenfeld
// ============================================================

const MEV_MRV = {
  beginner: {
    chest:      { mev: 8,  mrv: 16 },
    back:       { mev: 8,  mrv: 18 },
    quads:      { mev: 8,  mrv: 16 },
    hamstrings: { mev: 6,  mrv: 12 },
    glutes:     { mev: 4,  mrv: 12 },
    shoulders:  { mev: 6,  mrv: 14 },
    biceps:     { mev: 6,  mrv: 14 },
    triceps:    { mev: 6,  mrv: 14 },
    core:       { mev: 6,  mrv: 16 },
    calves:     { mev: 6,  mrv: 16 }
  },
  intermediate: {
    chest:      { mev: 10, mrv: 20 },
    back:       { mev: 10, mrv: 22 },
    quads:      { mev: 10, mrv: 20 },
    hamstrings: { mev: 8,  mrv: 16 },
    glutes:     { mev: 6,  mrv: 16 },
    shoulders:  { mev: 8,  mrv: 18 },
    biceps:     { mev: 8,  mrv: 18 },
    triceps:    { mev: 8,  mrv: 18 },
    core:       { mev: 8,  mrv: 20 },
    calves:     { mev: 8,  mrv: 20 }
  },
  advanced: {
    chest:      { mev: 12, mrv: 24 },
    back:       { mev: 14, mrv: 26 },
    quads:      { mev: 12, mrv: 24 },
    hamstrings: { mev: 10, mrv: 20 },
    glutes:     { mev: 8,  mrv: 20 },
    shoulders:  { mev: 10, mrv: 22 },
    biceps:     { mev: 10, mrv: 26 },
    triceps:    { mev: 10, mrv: 22 },
    core:       { mev: 10, mrv: 25 },
    calves:     { mev: 10, mrv: 26 }
  }
};

// ============================================================
// Volume validator
// ============================================================

/**
 * Validate that a program's weekly sets per muscle group stay within MEV-MRV bounds.
 *
 * @param {Object} program_weekly_sets   - e.g. { chest: 16, back: 18, ... }
 * @param {string} experience_level      - 'beginner' | 'intermediate' | 'advanced'
 * @returns {{ valid: boolean, violations: Array<{muscle, sets, mrv, mev}>, warnings: Array<{muscle, sets, mev}> }}
 *
 * A violation occurs when sets > mrv for any muscle group.
 * A warning occurs when sets < mev (does not invalidate).
 */
function validateVolume(program_weekly_sets, experience_level) {
  const bounds = MEV_MRV[experience_level];
  if (!bounds) {
    throw new Error(`Unknown experience level: ${experience_level}`);
  }

  const violations = [];
  const warnings = [];

  for (const [muscle, sets] of Object.entries(program_weekly_sets)) {
    const bound = bounds[muscle];
    if (!bound) continue; // muscle group not in our table — skip

    if (sets > bound.mrv) {
      violations.push({ muscle, sets, mrv: bound.mrv, mev: bound.mev });
    } else if (sets < bound.mev) {
      warnings.push({ muscle, sets, mev: bound.mev });
    }
  }

  return {
    valid: violations.length === 0,
    violations,
    warnings
  };
}

// ============================================================
// Test helpers
// ============================================================

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`[PASS] ${description}`);
    passed++;
  } catch (err) {
    console.log(`[FAIL] ${description}: ${err.message}`);
    failed++;
  }
}

// ============================================================
// MEV_MRV constant structure tests
// ============================================================

test('MEV_MRV — has beginner, intermediate, advanced levels', () => {
  assert.ok(MEV_MRV.beginner, 'beginner missing');
  assert.ok(MEV_MRV.intermediate, 'intermediate missing');
  assert.ok(MEV_MRV.advanced, 'advanced missing');
});

test('MEV_MRV — each level has 10 muscle groups', () => {
  const expectedMuscles = ['chest', 'back', 'quads', 'hamstrings', 'glutes', 'shoulders', 'biceps', 'triceps', 'core', 'calves'];
  for (const level of ['beginner', 'intermediate', 'advanced']) {
    for (const muscle of expectedMuscles) {
      assert.ok(MEV_MRV[level][muscle], `${level}.${muscle} missing`);
    }
  }
});

test('MEV_MRV — each entry has mev and mrv', () => {
  for (const [level, muscles] of Object.entries(MEV_MRV)) {
    for (const [muscle, bounds] of Object.entries(muscles)) {
      assert.ok(typeof bounds.mev === 'number', `${level}.${muscle}.mev missing`);
      assert.ok(typeof bounds.mrv === 'number', `${level}.${muscle}.mrv missing`);
      assert.ok(bounds.mrv > bounds.mev, `${level}.${muscle}: mrv must exceed mev`);
    }
  }
});

test('MEV_MRV — beginner chest: mev=8, mrv=16', () => {
  assert.strictEqual(MEV_MRV.beginner.chest.mev, 8);
  assert.strictEqual(MEV_MRV.beginner.chest.mrv, 16);
});

test('MEV_MRV — intermediate back: mev=10, mrv=22', () => {
  assert.strictEqual(MEV_MRV.intermediate.back.mev, 10);
  assert.strictEqual(MEV_MRV.intermediate.back.mrv, 22);
});

test('MEV_MRV — advanced biceps: mev=10, mrv=26', () => {
  assert.strictEqual(MEV_MRV.advanced.biceps.mev, 10);
  assert.strictEqual(MEV_MRV.advanced.biceps.mrv, 26);
});

test('MEV_MRV — advanced progressive — higher than beginner', () => {
  // All muscles should have higher MRV for advanced vs beginner
  const muscles = Object.keys(MEV_MRV.beginner);
  for (const m of muscles) {
    assert.ok(MEV_MRV.advanced[m].mrv >= MEV_MRV.beginner[m].mrv,
      `${m}: advanced MRV (${MEV_MRV.advanced[m].mrv}) should be >= beginner MRV (${MEV_MRV.beginner[m].mrv})`);
  }
});

// ============================================================
// validateVolume tests
// ============================================================

test('validateVolume — beginner with 16 chest sets → valid (equals MRV)', () => {
  const result = validateVolume({ chest: 16 }, 'beginner');
  assert.ok(result.valid, `Expected valid, got violations: ${JSON.stringify(result.violations)}`);
  assert.strictEqual(result.violations.length, 0);
});

test('validateVolume — beginner with 17 chest sets → invalid (exceeds MRV of 16)', () => {
  const result = validateVolume({ chest: 17 }, 'beginner');
  assert.ok(!result.valid, 'Expected invalid');
  assert.strictEqual(result.violations.length, 1);
  assert.strictEqual(result.violations[0].muscle, 'chest');
  assert.strictEqual(result.violations[0].sets, 17);
  assert.strictEqual(result.violations[0].mrv, 16);
});

test('validateVolume — intermediate with 22 back sets → valid (equals MRV)', () => {
  const result = validateVolume({ back: 22 }, 'intermediate');
  assert.ok(result.valid, `Expected valid, got violations: ${JSON.stringify(result.violations)}`);
  assert.strictEqual(result.violations.length, 0);
});

test('validateVolume — intermediate with 23 back sets → invalid (exceeds MRV 22)', () => {
  const result = validateVolume({ back: 23 }, 'intermediate');
  assert.ok(!result.valid);
  assert.strictEqual(result.violations[0].muscle, 'back');
});

test('validateVolume — advanced all within bounds → valid', () => {
  // Use values within MRV bounds for all muscles
  const program = {
    chest: 20,      // mrv=24
    back: 20,       // mrv=26
    quads: 18,      // mrv=24
    hamstrings: 14, // mrv=20
    glutes: 14,     // mrv=20
    shoulders: 16,  // mrv=22
    biceps: 14,     // mrv=26
    triceps: 14,    // mrv=22
    core: 16,       // mrv=25
    calves: 16      // mrv=26
  };
  const result = validateVolume(program, 'advanced');
  assert.ok(result.valid, `Expected valid, got violations: ${JSON.stringify(result.violations)}`);
  assert.strictEqual(result.violations.length, 0);
});

test('validateVolume — mixed: some above MRV, some below MEV → invalid with specific violations', () => {
  const program = {
    chest: 18,      // beginner mrv=16 → violation
    back: 20,       // beginner mrv=18 → violation
    quads: 8,       // beginner mev=8 → at mev boundary (valid, no warning since = mev)
    hamstrings: 3,  // beginner mev=6 → warning (below mev, but not violation)
    shoulders: 12   // beginner mrv=14 → valid
  };
  const result = validateVolume(program, 'beginner');
  assert.ok(!result.valid, 'Expected invalid due to MRV violations');
  assert.strictEqual(result.violations.length, 2, `Expected 2 violations, got ${result.violations.length}: ${JSON.stringify(result.violations)}`);

  const violationMuscles = result.violations.map(v => v.muscle).sort();
  assert.deepStrictEqual(violationMuscles, ['back', 'chest']);

  // hamstrings should be in warnings (below MEV but not invalid)
  assert.ok(result.warnings.some(w => w.muscle === 'hamstrings'), 'hamstrings should have a warning for below MEV');
});

test('validateVolume — returns { valid, violations, warnings } shape', () => {
  const result = validateVolume({ chest: 10 }, 'beginner');
  assert.ok(typeof result.valid === 'boolean');
  assert.ok(Array.isArray(result.violations));
  assert.ok(Array.isArray(result.warnings));
});

test('validateVolume — violation object has muscle, sets, mrv, mev fields', () => {
  const result = validateVolume({ chest: 20 }, 'beginner');
  assert.ok(!result.valid);
  const v = result.violations[0];
  assert.ok(typeof v.muscle === 'string');
  assert.ok(typeof v.sets === 'number');
  assert.ok(typeof v.mrv === 'number');
  assert.ok(typeof v.mev === 'number');
});

test('validateVolume — below MEV produces warning not violation', () => {
  // beginner glutes mev=4, mrv=12 — 2 sets should be warning, not violation
  const result = validateVolume({ glutes: 2 }, 'beginner');
  assert.ok(result.valid, 'Below MEV should not invalidate');
  assert.strictEqual(result.violations.length, 0);
  assert.ok(result.warnings.some(w => w.muscle === 'glutes'), 'Should have warning for glutes below MEV');
});

test('validateVolume — unknown experience level throws', () => {
  assert.throws(() => validateVolume({ chest: 10 }, 'novice'), /Unknown experience level/);
});

test('validateVolume — empty program → valid', () => {
  const result = validateVolume({}, 'intermediate');
  assert.ok(result.valid);
  assert.strictEqual(result.violations.length, 0);
});

test('validateVolume — at MRV boundary exactly → valid (not violated)', () => {
  // intermediate chest mrv=20, exactly 20 sets
  const result = validateVolume({ chest: 20 }, 'intermediate');
  assert.ok(result.valid);
  assert.strictEqual(result.violations.length, 0);
});

// ============================================================
// Summary
// ============================================================

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}

// ============================================================
// Exports for n8n Code node reuse
// ============================================================

module.exports = { MEV_MRV, validateVolume };
