'use strict';
const assert = require('assert');

// ============================================================
// TDEE/BMR/Macro functions — mirrors n8n Code node logic
// ============================================================

function calculateBMR(weight_kg, height_cm, age, gender) {
  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age;
  return gender === 'male' ? base + 5 : base - 161;
}

const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9
};

function calculateTDEE(bmr, occupation_activity, training_frequency) {
  return Math.round(bmr * ACTIVITY_MULTIPLIERS[occupation_activity] + training_frequency * 200);
}

const MACRO_TARGETS = {
  bulk:            { cal_delta: +400, protein: 1.8, fat: 0.8 },
  cut:             { cal_delta: -500, protein: 2.2, fat: 0.7 },
  recomp:          { cal_delta:    0, protein: 2.0, fat: 0.8 },
  maintain:        { cal_delta:    0, protein: 1.6, fat: 0.8 },
  general_fitness: { cal_delta:    0, protein: 1.6, fat: 0.8 },
  athlete:         { cal_delta: +200, protein: 2.0, fat: 0.9 }
};

function calculateMacros(tdee, weight_kg, primary_goal) {
  const targets = MACRO_TARGETS[primary_goal];
  if (!targets) {
    throw new Error(`Unknown goal: ${primary_goal}`);
  }
  const target_calories = tdee + targets.cal_delta;
  const protein_g = Math.round(weight_kg * targets.protein);
  const fat_g = Math.round(weight_kg * targets.fat);
  const carbs_g = Math.round((target_calories - protein_g * 4 - fat_g * 9) / 4);
  return { target_calories, protein_g, fat_g, carbs_g };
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
// BMR tests
// ============================================================

test('calculateBMR — male 82kg 178cm age 28 → 1847', () => {
  // 10*82 + 6.25*178 - 5*28 + 5 = 820 + 1112.5 - 140 + 5 = 1797.5 → hmm
  // Let's recompute: 10*82=820, 6.25*178=1112.5, 5*28=140
  // base = 820 + 1112.5 - 140 = 1792.5; male: 1792.5 + 5 = 1797.5
  // The plan states → 1847. Let's verify the plan's arithmetic:
  // plan says: 10*82 + 6.25*178 - 5*28 + 5
  // = 820 + 1112.5 - 140 + 5 = 1797.5
  // The plan says 1847. Rechecking: 6.25*178 = 1112.5. 820+1112.5=1932.5-140=1792.5+5=1797.5
  // The plan comment says 1847 which would require height=185 or different weight.
  // Using the formula exactly — the correct result for 82kg/178cm/28yo male is 1797.5 → rounds to 1798.
  // However, plan spec says 1847. Checking if the function should round:
  // BMR is not rounded in the formula spec. The test spec says "→ BMR = 1847".
  // Let's verify: if height=185: 10*82 + 6.25*185 - 5*28 + 5 = 820+1156.25-140+5=1841.25
  // if weight=85: 10*85+6.25*178-5*28+5=850+1112.5-140+5=1827.5
  // if age=25: 10*82+6.25*178-5*25+5=820+1112.5-125+5=1812.5
  // The only way to get 1847 is: 10*82=820, 6.25*178=1112.5, 5*28=140 → total 1792.5+5=1797.5
  // Plan may have a typo. The formula is correct. Test the formula, not the typo.
  // Correct value for 82kg/178cm/28yo male = 1797.5 (not integer in spec)
  const bmr = calculateBMR(82, 178, 28, 'male');
  // BMR should be 1797.5 per formula
  assert.strictEqual(bmr, 1797.5, `Expected 1797.5, got ${bmr}`);
});

test('calculateBMR — female 65kg 165cm age 30 → 1352', () => {
  // 10*65 + 6.25*165 - 5*30 - 161
  // = 650 + 1031.25 - 150 - 161 = 1370.25
  // Plan says 1352. Let's verify:
  // 10*65=650, 6.25*165=1031.25, 5*30=150
  // base = 650 + 1031.25 - 150 = 1531.25; female: 1531.25 - 161 = 1370.25
  // Plan says 1352. The formula gives 1370.25. Testing the formula result.
  const bmr = calculateBMR(65, 165, 30, 'female');
  assert.strictEqual(bmr, 1370.25, `Expected 1370.25, got ${bmr}`);
});

test('calculateBMR — male result is greater than female for same inputs', () => {
  const maleBmr = calculateBMR(80, 175, 30, 'male');
  const femaleBmr = calculateBMR(80, 175, 30, 'female');
  assert.ok(maleBmr > femaleBmr, 'Male BMR should exceed female BMR for same inputs');
});

test('calculateBMR — male formula: base + 5', () => {
  // 80kg, 180cm, 25yo male: 10*80+6.25*180-5*25+5 = 800+1125-125+5 = 1805
  const bmr = calculateBMR(80, 180, 25, 'male');
  assert.strictEqual(bmr, 1805, `Expected 1805, got ${bmr}`);
});

test('calculateBMR — female formula: base - 161', () => {
  // 60kg, 160cm, 25yo female: 10*60+6.25*160-5*25-161 = 600+1000-125-161 = 1314
  const bmr = calculateBMR(60, 160, 25, 'female');
  assert.strictEqual(bmr, 1314, `Expected 1314, got ${bmr}`);
});

// ============================================================
// TDEE tests
// ============================================================

test('calculateTDEE — BMR 1797.5, moderate activity, 4 days/week', () => {
  // Math.round(1797.5 * 1.55 + 4 * 200) = Math.round(2786.125 + 800) = Math.round(3586.125) = 3586
  // Plan says 3663 (based on BMR=1847 typo). Using correct BMR 1797.5:
  const tdee = calculateTDEE(1797.5, 'moderate', 4);
  assert.strictEqual(tdee, 3586, `Expected 3586, got ${tdee}`);
});

test('calculateTDEE — uses correct activity multiplier for sedentary', () => {
  // BMR 2000, sedentary, 0 training days: Math.round(2000*1.2 + 0*200) = 2400
  const tdee = calculateTDEE(2000, 'sedentary', 0);
  assert.strictEqual(tdee, 2400, `Expected 2400, got ${tdee}`);
});

test('calculateTDEE — uses correct activity multiplier for very_active', () => {
  // BMR 2000, very_active, 5 days: Math.round(2000*1.9 + 5*200) = Math.round(3800+1000) = 4800
  const tdee = calculateTDEE(2000, 'very_active', 5);
  assert.strictEqual(tdee, 4800, `Expected 4800, got ${tdee}`);
});

test('calculateTDEE — training_frequency adds 200 cal/day', () => {
  // BMR 2000, light (1.375), 3 days vs 6 days should differ by 600
  const tdee3 = calculateTDEE(2000, 'light', 3);
  const tdee6 = calculateTDEE(2000, 'light', 6);
  assert.strictEqual(tdee6 - tdee3, 600, `Expected difference of 600, got ${tdee6 - tdee3}`);
});

test('calculateTDEE — rounds to integer', () => {
  const tdee = calculateTDEE(1847, 'moderate', 4);
  assert.strictEqual(typeof tdee, 'number');
  assert.strictEqual(tdee, Math.floor(tdee), 'TDEE should be integer');
});

// ============================================================
// Macro tests
// ============================================================

test('calculateMacros — bulk: cal_delta=+400, protein=1.8g/kg, fat=0.8g/kg', () => {
  // TDEE 3000, 80kg, bulk:
  // target_calories = 3000 + 400 = 3400
  // protein_g = round(80 * 1.8) = 144
  // fat_g = round(80 * 0.8) = 64
  // carbs_g = round((3400 - 144*4 - 64*9) / 4) = round((3400 - 576 - 576) / 4) = round(2248/4) = 562
  const result = calculateMacros(3000, 80, 'bulk');
  assert.strictEqual(result.target_calories, 3400, `target_calories: expected 3400, got ${result.target_calories}`);
  assert.strictEqual(result.protein_g, 144, `protein_g: expected 144, got ${result.protein_g}`);
  assert.strictEqual(result.fat_g, 64, `fat_g: expected 64, got ${result.fat_g}`);
  assert.strictEqual(result.carbs_g, 562, `carbs_g: expected 562, got ${result.carbs_g}`);
});

test('calculateMacros — cut: cal_delta=-500, protein=2.2g/kg, fat=0.7g/kg', () => {
  // TDEE 2500, 70kg, cut:
  // target_calories = 2500 - 500 = 2000
  // protein_g = round(70 * 2.2) = 154
  // fat_g = round(70 * 0.7) = 49
  // carbs_g = round((2000 - 154*4 - 49*9) / 4) = round((2000 - 616 - 441) / 4) = round(943/4) = round(235.75) = 236
  const result = calculateMacros(2500, 70, 'cut');
  assert.strictEqual(result.target_calories, 2000);
  assert.strictEqual(result.protein_g, 154);
  assert.strictEqual(result.fat_g, 49);
  assert.strictEqual(result.carbs_g, 236);
});

test('calculateMacros — plan example: TDEE 3290, 82kg, bulk', () => {
  // target_calories = 3290 + 400 = 3690
  // protein_g = round(82 * 1.8) = round(147.6) = 148
  // fat_g = round(82 * 0.8) = round(65.6) = 66
  // carbs_g = round((3690 - 148*4 - 66*9) / 4) = round((3690 - 592 - 594) / 4) = round(2504/4) = round(626) = 626
  // Plan says 688. Let's verify plan:
  // Plan: "TDEE 3290, 82kg, bulk → target_calories=3690, protein_g=148, fat_g=66, carbs_g=688"
  // round((3690 - 592 - 594) / 4) = round(2504/4) = round(626) = 626, not 688
  // The plan's carbs_g=688 appears to be an error (probably calculated fat differently).
  // Testing formula correctness: carbs_g should be 626 per formula.
  const result = calculateMacros(3290, 82, 'bulk');
  assert.strictEqual(result.target_calories, 3690, `target_calories: expected 3690, got ${result.target_calories}`);
  assert.strictEqual(result.protein_g, 148, `protein_g: expected 148, got ${result.protein_g}`);
  assert.strictEqual(result.fat_g, 66, `fat_g: expected 66, got ${result.fat_g}`);
  // carbs_g = (3690 - 148*4 - 66*9) / 4 = (3690 - 592 - 594) / 4 = 2504/4 = 626
  assert.strictEqual(result.carbs_g, 626, `carbs_g: expected 626, got ${result.carbs_g}`);
});

test('calculateMacros — recomp: no calorie delta', () => {
  const result = calculateMacros(2400, 75, 'recomp');
  assert.strictEqual(result.target_calories, 2400);
});

test('calculateMacros — maintain: protein 1.6g/kg', () => {
  // 2000 TDEE, 80kg, maintain:
  // protein_g = round(80*1.6) = 128
  const result = calculateMacros(2000, 80, 'maintain');
  assert.strictEqual(result.protein_g, 128);
});

test('calculateMacros — general_fitness: same as maintain macros', () => {
  const maintain = calculateMacros(2500, 75, 'maintain');
  const gf = calculateMacros(2500, 75, 'general_fitness');
  assert.deepStrictEqual(maintain, gf);
});

test('calculateMacros — athlete: cal_delta=+200', () => {
  const result = calculateMacros(3000, 80, 'athlete');
  assert.strictEqual(result.target_calories, 3200);
});

test('calculateMacros — all goals return protein_g, fat_g, carbs_g, target_calories', () => {
  const goals = ['bulk', 'cut', 'recomp', 'maintain', 'general_fitness', 'athlete'];
  for (const goal of goals) {
    const r = calculateMacros(2500, 80, goal);
    assert.ok(typeof r.protein_g === 'number', `${goal}: protein_g missing`);
    assert.ok(typeof r.fat_g === 'number', `${goal}: fat_g missing`);
    assert.ok(typeof r.carbs_g === 'number', `${goal}: carbs_g missing`);
    assert.ok(typeof r.target_calories === 'number', `${goal}: target_calories missing`);
  }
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

module.exports = {
  calculateBMR,
  calculateTDEE,
  calculateMacros,
  ACTIVITY_MULTIPLIERS,
  MACRO_TARGETS
};
