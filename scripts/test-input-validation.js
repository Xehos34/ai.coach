'use strict';
const assert = require('assert');

// ============================================================
// Input validation — mirrors n8n Code node logic
// ============================================================

/**
 * Validate a single user input field.
 *
 * @param {string} field  - Field name (weight_kg, reps, rpe, calories, age, height_cm, training_frequency, session_duration)
 * @param {*}      value  - Value to validate (can be any type)
 * @returns {{ valid: boolean, message: string }}
 */
function validateInput(field, value) {
  // Reject non-numeric types outright
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (isNaN(parsed)) {
      return { valid: false, message: `${field} must be a number` };
    }
    value = parsed;
  }

  if (typeof value !== 'number' || isNaN(value)) {
    return { valid: false, message: `${field} must be a number` };
  }

  switch (field) {
    case 'weight_kg':
      // 0 < value <= 500
      if (value <= 0) return { valid: false, message: 'weight_kg must be greater than 0' };
      if (value > 500) return { valid: false, message: 'weight_kg must not exceed 500 kg' };
      return { valid: true, message: 'ok' };

    case 'reps':
      // 0 < value <= 100, integer
      if (!Number.isInteger(value)) return { valid: false, message: 'reps must be an integer' };
      if (value <= 0) return { valid: false, message: 'reps must be greater than 0' };
      if (value > 100) return { valid: false, message: 'reps must not exceed 100' };
      return { valid: true, message: 'ok' };

    case 'rpe':
      // 1 <= value <= 10, can be decimal
      if (value < 1) return { valid: false, message: 'rpe must be at least 1' };
      if (value > 10) return { valid: false, message: 'rpe must not exceed 10' };
      return { valid: true, message: 'ok' };

    case 'calories':
      // 0 <= value <= 10000, integer
      if (!Number.isInteger(value)) return { valid: false, message: 'calories must be an integer' };
      if (value < 0) return { valid: false, message: 'calories must be 0 or greater' };
      if (value > 10000) return { valid: false, message: 'calories must not exceed 10000' };
      return { valid: true, message: 'ok' };

    case 'age':
      // 13 <= value <= 120, integer
      if (!Number.isInteger(value)) return { valid: false, message: 'age must be an integer' };
      if (value < 13) return { valid: false, message: 'age must be at least 13' };
      if (value > 120) return { valid: false, message: 'age must not exceed 120' };
      return { valid: true, message: 'ok' };

    case 'height_cm':
      // 50 <= value <= 300, can be decimal
      if (value < 50) return { valid: false, message: 'height_cm must be at least 50 cm' };
      if (value > 300) return { valid: false, message: 'height_cm must not exceed 300 cm' };
      return { valid: true, message: 'ok' };

    case 'training_frequency':
      // 1 <= value <= 7, integer
      if (!Number.isInteger(value)) return { valid: false, message: 'training_frequency must be an integer' };
      if (value < 1) return { valid: false, message: 'training_frequency must be at least 1' };
      if (value > 7) return { valid: false, message: 'training_frequency must not exceed 7 days/week' };
      return { valid: true, message: 'ok' };

    case 'session_duration':
      // 15 <= value <= 240, integer
      if (!Number.isInteger(value)) return { valid: false, message: 'session_duration must be an integer' };
      if (value < 15) return { valid: false, message: 'session_duration must be at least 15 minutes' };
      if (value > 240) return { valid: false, message: 'session_duration must not exceed 240 minutes' };
      return { valid: true, message: 'ok' };

    default:
      return { valid: false, message: `Unknown field: ${field}` };
  }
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

function expectValid(field, value) {
  const r = validateInput(field, value);
  assert.ok(r.valid, `Expected valid for ${field}=${value}, got invalid: ${r.message}`);
}

function expectInvalid(field, value) {
  const r = validateInput(field, value);
  assert.ok(!r.valid, `Expected invalid for ${field}=${value}, got valid`);
}

// ============================================================
// weight_kg tests
// ============================================================

test('weight_kg — valid: 1 (lower boundary)', () => expectValid('weight_kg', 1));
test('weight_kg — valid: 250 (mid range)', () => expectValid('weight_kg', 250));
test('weight_kg — valid: 500 (upper boundary)', () => expectValid('weight_kg', 500));
test('weight_kg — valid: 0.1 (decimal)', () => expectValid('weight_kg', 0.1));
test('weight_kg — invalid: 0 (excluded lower bound)', () => expectInvalid('weight_kg', 0));
test('weight_kg — invalid: -1 (negative)', () => expectInvalid('weight_kg', -1));
test('weight_kg — invalid: 501 (exceeds 500)', () => expectInvalid('weight_kg', 501));
test('weight_kg — invalid: NaN', () => expectInvalid('weight_kg', NaN));
test('weight_kg — invalid: string "abc"', () => expectInvalid('weight_kg', 'abc'));

// ============================================================
// reps tests
// ============================================================

test('reps — valid: 1 (lower boundary)', () => expectValid('reps', 1));
test('reps — valid: 50 (mid range)', () => expectValid('reps', 50));
test('reps — valid: 100 (upper boundary)', () => expectValid('reps', 100));
test('reps — invalid: 0 (excluded lower bound)', () => expectInvalid('reps', 0));
test('reps — invalid: -1 (negative)', () => expectInvalid('reps', -1));
test('reps — invalid: 101 (exceeds 100)', () => expectInvalid('reps', 101));
test('reps — invalid: 5.5 (decimal not allowed)', () => expectInvalid('reps', 5.5));
test('reps — invalid: NaN', () => expectInvalid('reps', NaN));
test('reps — invalid: string "ten"', () => expectInvalid('reps', 'ten'));

// ============================================================
// rpe tests
// ============================================================

test('rpe — valid: 1 (lower boundary)', () => expectValid('rpe', 1));
test('rpe — valid: 10 (upper boundary)', () => expectValid('rpe', 10));
test('rpe — valid: 7.5 (decimal allowed)', () => expectValid('rpe', 7.5));
test('rpe — valid: 6 (integer)', () => expectValid('rpe', 6));
test('rpe — invalid: 0 (below 1)', () => expectInvalid('rpe', 0));
test('rpe — invalid: 0.9 (just below min)', () => expectInvalid('rpe', 0.9));
test('rpe — invalid: 10.1 (exceeds 10)', () => expectInvalid('rpe', 10.1));
test('rpe — invalid: -5', () => expectInvalid('rpe', -5));
test('rpe — invalid: NaN', () => expectInvalid('rpe', NaN));

// ============================================================
// calories tests
// ============================================================

test('calories — valid: 0 (lower boundary)', () => expectValid('calories', 0));
test('calories — valid: 2500 (normal range)', () => expectValid('calories', 2500));
test('calories — valid: 10000 (upper boundary)', () => expectValid('calories', 10000));
test('calories — invalid: -1 (negative)', () => expectInvalid('calories', -1));
test('calories — invalid: 10001 (exceeds 10000)', () => expectInvalid('calories', 10001));
test('calories — invalid: 2500.5 (decimal not allowed)', () => expectInvalid('calories', 2500.5));
test('calories — invalid: NaN', () => expectInvalid('calories', NaN));
test('calories — invalid: string "2500"', () => {
  // String that can be parsed as number is converted and validated
  const r = validateInput('calories', '2500');
  // "2500" parses to 2500 integer → valid
  assert.ok(r.valid, `Expected valid for string "2500" (parses to integer), got: ${r.message}`);
});

// ============================================================
// age tests
// ============================================================

test('age — valid: 13 (lower boundary)', () => expectValid('age', 13));
test('age — valid: 35 (normal)', () => expectValid('age', 35));
test('age — valid: 120 (upper boundary)', () => expectValid('age', 120));
test('age — invalid: 12 (below minimum)', () => expectInvalid('age', 12));
test('age — invalid: 121 (exceeds 120)', () => expectInvalid('age', 121));
test('age — invalid: 25.5 (decimal)', () => expectInvalid('age', 25.5));
test('age — invalid: NaN', () => expectInvalid('age', NaN));

// ============================================================
// height_cm tests
// ============================================================

test('height_cm — valid: 50 (lower boundary)', () => expectValid('height_cm', 50));
test('height_cm — valid: 175 (normal)', () => expectValid('height_cm', 175));
test('height_cm — valid: 300 (upper boundary)', () => expectValid('height_cm', 300));
test('height_cm — valid: 175.5 (decimal allowed)', () => expectValid('height_cm', 175.5));
test('height_cm — invalid: 49 (below min)', () => expectInvalid('height_cm', 49));
test('height_cm — invalid: 301 (exceeds 300)', () => expectInvalid('height_cm', 301));
test('height_cm — invalid: NaN', () => expectInvalid('height_cm', NaN));

// ============================================================
// training_frequency tests
// ============================================================

test('training_frequency — valid: 1 (lower boundary)', () => expectValid('training_frequency', 1));
test('training_frequency — valid: 4 (normal)', () => expectValid('training_frequency', 4));
test('training_frequency — valid: 7 (upper boundary)', () => expectValid('training_frequency', 7));
test('training_frequency — invalid: 0 (below min)', () => expectInvalid('training_frequency', 0));
test('training_frequency — invalid: 8 (exceeds 7)', () => expectInvalid('training_frequency', 8));
test('training_frequency — invalid: 3.5 (decimal)', () => expectInvalid('training_frequency', 3.5));
test('training_frequency — invalid: NaN', () => expectInvalid('training_frequency', NaN));

// ============================================================
// session_duration tests
// ============================================================

test('session_duration — valid: 15 (lower boundary)', () => expectValid('session_duration', 15));
test('session_duration — valid: 60 (normal)', () => expectValid('session_duration', 60));
test('session_duration — valid: 240 (upper boundary)', () => expectValid('session_duration', 240));
test('session_duration — invalid: 14 (below min)', () => expectInvalid('session_duration', 14));
test('session_duration — invalid: 241 (exceeds 240)', () => expectInvalid('session_duration', 241));
test('session_duration — invalid: 60.5 (decimal)', () => expectInvalid('session_duration', 60.5));
test('session_duration — invalid: NaN', () => expectInvalid('session_duration', NaN));
test('session_duration — invalid: negative', () => expectInvalid('session_duration', -30));

// ============================================================
// validateInput returns correct shape
// ============================================================

test('validateInput — returns { valid, message } object', () => {
  const r = validateInput('age', 25);
  assert.ok(typeof r === 'object');
  assert.ok(typeof r.valid === 'boolean');
  assert.ok(typeof r.message === 'string');
});

test('validateInput — unknown field returns invalid', () => {
  const r = validateInput('unknown_field', 10);
  assert.ok(!r.valid, 'Unknown field should be invalid');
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

module.exports = { validateInput };
