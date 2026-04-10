'use strict';

const assert = require('node:assert/strict');

const RE_KG_X_REPS_RPE = /^(\d+(?:\.\d+)?)\s*kg\s*[x*×]\s*(\d+)\s*(?:reps?\s*)?(?:rpe|@)\s*(\d+(?:\.\d+)?)$/i;
const RE_SPACE = /^(\d+(?:\.\d+)?)\s+(\d+)\s+(\d+(?:\.\d+)?)$/;
const RE_VERBOSE = /^(\d+(?:\.\d+)?)\s*kg\s*(\d+)\s*reps?\s*(\d+(?:\.\d+)?)\s*rpe$/i;

function normalizeMatch(match) {
  if (!match) return null;

  const parsed = {
    weight: Number(match[1]),
    reps: Number(match[2]),
    rpe: Number(match[3])
  };

  if (parsed.weight <= 0 || parsed.weight > 500) return null;
  if (parsed.reps <= 0 || parsed.reps > 100) return null;
  if (parsed.rpe < 1 || parsed.rpe > 10) return null;

  return parsed;
}

function parseSet(input) {
  return (
    normalizeMatch(input.match(RE_KG_X_REPS_RPE)) ||
    normalizeMatch(input.match(RE_SPACE)) ||
    normalizeMatch(input.match(RE_VERBOSE))
  );
}

function test(description, fn) {
  fn();
  console.log(`PASS: ${description}`);
}

test('80kg x 8 rpe 8 parses kg-x-reps-rpe format', () => {
  assert.deepStrictEqual(parseSet('80kg x 8 rpe 8'), { weight: 80, reps: 8, rpe: 8 });
});

test('82.5kg × 6 rpe 9 parses multiplication sign format', () => {
  assert.deepStrictEqual(parseSet('82.5kg × 6 rpe 9'), { weight: 82.5, reps: 6, rpe: 9 });
});

test('80kg x 8 @ 8.5 parses shorthand RPE marker', () => {
  assert.deepStrictEqual(parseSet('80kg x 8 @ 8.5'), { weight: 80, reps: 8, rpe: 8.5 });
});

test('80 8 8 parses space-separated shorthand', () => {
  assert.deepStrictEqual(parseSet('80 8 8'), { weight: 80, reps: 8, rpe: 8 });
});

test('80kg 8 reps 8 rpe parses verbose format', () => {
  assert.deepStrictEqual(parseSet('80kg 8 reps 8 rpe'), { weight: 80, reps: 8, rpe: 8 });
});

test('random garbage here returns null', () => {
  assert.strictEqual(parseSet('random garbage here'), null);
});

test('600kg x 8 rpe 8 is rejected as out-of-range weight', () => {
  assert.strictEqual(parseSet('600kg x 8 rpe 8'), null);
});

test('80 8 11 is rejected as out-of-range RPE', () => {
  assert.strictEqual(parseSet('80 8 11'), null);
});
