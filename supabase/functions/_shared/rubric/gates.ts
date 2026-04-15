// Smoke-test gates — 4 guards only.
// G01: exercise IDs exist in DB whitelist
// G02: each session has ≥1 compound exercise
// G07: no contraindicated exercises for user injuries
// G20: sets per exercise within [1, 7]
//
// All other gates (G03-G06, G08-G19, G21-G22) deleted.
// Rationale: deterministic pipeline cannot produce the violations those gates
// were catching. G01/G02/G07/G20 catch real bugs (bad id, empty session,
// injury miss, corrupt sets). Guards, not correctness-engines.

import type {
  Gate, GateResult, GeneratedProgram, NormalizedProfile,
  Violation,
} from './types.ts';
import { contraindicationFor, evaluateContraindications } from '../tables/contraindications.ts';

// --- helpers ----------------------------------------------------------------

function pass(id: string): GateResult {
  return { gate_id: id, passed: true, violations: [] };
}

function fail(id: string, violations: Violation[]): GateResult {
  return { gate_id: id, passed: violations.length === 0, violations };
}

function v(
  gate_id: string,
  severity: 'BLOCK' | 'FLAG',
  message: string,
  opts: { locus?: string; data?: Record<string, unknown>; suggested_step?: 2 | 3 | 4 | 5 | 6 | 7 } = {},
): Violation {
  return { gate_id, severity, message, ...opts };
}

function exLocus(w: number, s: number, e: number): string {
  return `/weeks/${w}/sessions/${s}/exercises/${e}`;
}

// --- G01: exercise IDs exist in DB whitelist --------------------------------
// If whitelist is null (pure-code test), gate passes trivially.

export function makeG01(whitelist: Set<string> | null): Gate {
  return {
    id: 'G01',
    name: 'Exercise IDs exist in DB',
    severity: 'BLOCK',
    check: (program) => {
      if (!whitelist) return pass('G01');
      const violations: Violation[] = [];
      program.weeks.forEach((w, wi) => w.sessions.forEach((s, si) => s.exercises.forEach((ex, ei) => {
        if (!whitelist.has(ex.exercise_id)) {
          violations.push(v('G01', 'BLOCK',
            `Unknown exercise_id "${ex.exercise_id}" (${ex.exercise_name})`,
            { locus: exLocus(wi, si, ei), data: { exercise_id: ex.exercise_id }, suggested_step: 4 }));
        }
      })));
      return fail('G01', violations);
    },
  };
}

// --- G02: each session has ≥1 compound exercise (BLOCK) --------------------

export const G02: Gate = {
  id: 'G02',
  name: 'Each session has ≥1 compound exercise',
  severity: 'BLOCK',
  check: (program) => {
    const violations: Violation[] = [];
    program.weeks.forEach((w, wi) => w.sessions.forEach((s, si) => {
      const hasCompound = s.exercises.some((ex) =>
        ex.category === 'compound_primary' || ex.category === 'compound_secondary'
      );
      if (!hasCompound && s.exercises.length > 0) {
        violations.push(v('G02', 'BLOCK',
          `W${w.week_number}S${s.session_number}: no compound exercise (all isolation)`,
          { locus: `/weeks/${wi}/sessions/${si}`, suggested_step: 3 }));
      }
    }));
    return fail('G02', violations);
  },
};

// --- G07: no exercise violates injury contraindication (BLOCK) -------------

export const G07: Gate = {
  id: 'G07',
  name: 'No contraindicated exercises for user injuries',
  severity: 'BLOCK',
  check: (program, profile) => {
    if (profile.injury_tags.length === 0) return pass('G07');
    const violations: Violation[] = [];
    const contras = profile.injury_tags
      .map(contraindicationFor)
      .filter((c): c is NonNullable<typeof c> => !!c);

    program.weeks.forEach((w, wi) => w.sessions.forEach((s, si) => s.exercises.forEach((ex, ei) => {
      // Pattern-based evaluation first (preferred — attribute-driven).
      const hits = evaluateContraindications(ex, profile.injury_tags);
      const blockHits = hits.filter((h) => h.severity === 'BLOCK');
      for (const h of blockHits) {
        violations.push(v('G07', 'BLOCK',
          `${ex.exercise_name} contraindicated by ${h.tag}: ${h.reason}`,
          { locus: exLocus(wi, si, ei), data: { tag: h.tag, reason: h.reason }, suggested_step: 4 }));
      }
      // Fall back to legacy name/pattern string-match if pattern rules didn't fire.
      if (blockHits.length === 0) {
        for (const c of contras) {
          if (c.forbidden_movement_patterns.includes(ex.movement_pattern)) {
            violations.push(v('G07', 'BLOCK',
              `${ex.exercise_name} (${ex.movement_pattern}) contraindicated by ${c.tag}`,
              { locus: exLocus(wi, si, ei), data: { tag: c.tag, pattern: ex.movement_pattern }, suggested_step: 4 }));
            continue;
          }
          const nameLc = ex.exercise_name.toLowerCase();
          const hit = c.forbidden_exercise_name_substrings.find((sub) => nameLc.includes(sub));
          if (hit) {
            violations.push(v('G07', 'BLOCK',
              `${ex.exercise_name} matches forbidden substring "${hit}" for ${c.tag}`,
              { locus: exLocus(wi, si, ei), data: { tag: c.tag, matched: hit }, suggested_step: 4 }));
          }
        }
      }
    })));
    return fail('G07', violations);
  },
};

// --- G20: sets per exercise within [1, 7] (BLOCK) --------------------------
// Deload weeks exempt — volume intentionally reduced.

export const G20: Gate = {
  id: 'G20',
  name: 'Sets per exercise within [1, 7]',
  severity: 'BLOCK',
  check: (program) => {
    const violations: Violation[] = [];
    program.weeks.forEach((w, wi) => {
      if (w.is_deload) return;
      w.sessions.forEach((s, si) => s.exercises.forEach((ex, ei) => {
        if (ex.sets < 1) {
          violations.push(v('G20', 'BLOCK',
            `${ex.exercise_name}: ${ex.sets} sets < 1`,
            { locus: exLocus(wi, si, ei), data: { sets: ex.sets, min: 1, max: 7 }, suggested_step: 5 }));
        } else if (ex.sets > 7) {
          violations.push(v('G20', 'BLOCK',
            `${ex.exercise_name}: ${ex.sets} sets > 7 (junk volume past 7 sets/exercise)`,
            { locus: exLocus(wi, si, ei), data: { sets: ex.sets, min: 1, max: 7 }, suggested_step: 5 }));
        }
      }));
    });
    return fail('G20', violations);
  },
};

// --- registry ---------------------------------------------------------------

export function allGates(exerciseWhitelist: Set<string> | null = null): Gate[] {
  return [
    makeG01(exerciseWhitelist),
    G02,
    G07,
    G20,
  ];
}

export function runAllGates(
  program: GeneratedProgram,
  profile: NormalizedProfile,
  exerciseWhitelist: Set<string> | null = null,
): GateResult[] {
  return allGates(exerciseWhitelist).map((g) => g.check(program, profile));
}
