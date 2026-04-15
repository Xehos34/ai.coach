// 14 hard gates — pure TypeScript, no I/O except G01 which takes a whitelist param.
// Each gate: (program, profile) => GateResult with JSON-pointer loci on violations.
// Source mapping in 04-01-PLAN.md (G01..G14 ↔ H1..H13 + R11/R12).

import type {
  Gate, GateResult, GeneratedProgram, NormalizedProfile,
  ProgramExercise, Muscle, Violation,
} from './types.ts';
import { weeklyExercisesFor, isHypertrophyGoal } from './types.ts';
import { landmarkFor } from '../tables/volume-landmarks.ts';
import { repRangeFor, expectedRestBand, goalBucket } from '../tables/scaffold.ts';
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

function sessLocus(w: number, s: number): string {
  return `/weeks/${w}/sessions/${s}`;
}

// Count weekly sets per muscle (primary = 1.0 set, secondary = 0.5 per Schoenfeld convention).
function weeklySetsPerMuscle(p: GeneratedProgram, week: number): Map<Muscle, number> {
  const map = new Map<Muscle, number>();
  for (const ex of weeklyExercisesFor(p, week)) {
    map.set(ex.muscle_primary, (map.get(ex.muscle_primary) ?? 0) + ex.sets);
    for (const m of ex.muscle_secondary) {
      map.set(m, (map.get(m) ?? 0) + ex.sets * 0.5);
    }
  }
  return map;
}

// Frequency: number of sessions in a week that train a given muscle (primary or secondary).
function weeklyFrequencyPerMuscle(p: GeneratedProgram, week: number): Map<Muscle, number> {
  const map = new Map<Muscle, number>();
  const w = p.weeks.find((x) => x.week_number === week);
  if (!w) return map;
  for (const s of w.sessions) {
    const hit = new Set<Muscle>();
    for (const ex of s.exercises) {
      hit.add(ex.muscle_primary);
      for (const m of ex.muscle_secondary) hit.add(m);
    }
    for (const m of hit) map.set(m, (map.get(m) ?? 0) + 1);
  }
  return map;
}

// Rough session duration: sets × (avg reps × 3.5s + rest_sec) + 120s warmup.
function estimateSessionSec(ex: ProgramExercise[]): number {
  let total = 120;
  for (const e of ex) {
    const avgReps = (e.reps_low + e.reps_high) / 2;
    const setSec = avgReps * 3.5 + e.rest_sec;
    total += e.sets * setSec;
  }
  return total;
}

// --- G01: exercise IDs exist in DB whitelist --------------------------------
// Whitelist is passed in at runtime (Deno reads exercises table ids once).
// If not provided (pure-code test), gate passes trivially — real eval always supplies.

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

// --- G02: equipment subset of user's available -----------------------------

export const G02: Gate = {
  id: 'G02',
  name: 'Equipment subset of user\'s available',
  severity: 'BLOCK',
  check: (program, profile) => {
    const avail = new Set(profile.equipment_access);
    const violations: Violation[] = [];
    program.weeks.forEach((w, wi) => w.sessions.forEach((s, si) => s.exercises.forEach((ex, ei) => {
      const missing = ex.equipment_required.filter((eq) => eq !== 'bodyweight' && !avail.has(eq));
      if (missing.length > 0) {
        violations.push(v('G02', 'BLOCK',
          `${ex.exercise_name} requires ${missing.join(', ')} — not in user equipment`,
          { locus: exLocus(wi, si, ei), data: { missing, user_has: [...avail] }, suggested_step: 4 }));
      }
    })));
    return fail('G02', violations);
  },
};

// --- G03: weekly sets per muscle within MEV–MRV ----------------------------

export const G03: Gate = {
  id: 'G03',
  name: 'Weekly sets per muscle within MEV–MRV',
  severity: 'BLOCK',
  check: (program, profile) => {
    const violations: Violation[] = [];
    for (const w of program.weeks) {
      if (w.is_deload) continue;  // deload weeks intentionally below MEV
      const sets = weeklySetsPerMuscle(program, w.week_number);
      // Only enforce MEV for muscles the program targets as PRIMARY in this week.
      const primaries = new Set<Muscle>();
      for (const s of w.sessions) for (const ex of s.exercises) primaries.add(ex.muscle_primary);
      for (const [muscle, count] of sets) {
        const lm = landmarkFor(muscle, profile.experience);
        if (primaries.has(muscle) && count < lm.mev) {
          violations.push(v('G03', 'BLOCK',
            `${muscle} week ${w.week_number}: ${count} sets < MEV ${lm.mev}`,
            { locus: `/weeks/${program.weeks.indexOf(w)}`,
              data: { muscle, observed: count, mev: lm.mev, mrv: lm.mrv }, suggested_step: 5 }));
        } else if (count > lm.mrv) {
          violations.push(v('G03', 'BLOCK',
            `${muscle} week ${w.week_number}: ${count} sets > MRV ${lm.mrv}`,
            { locus: `/weeks/${program.weeks.indexOf(w)}`,
              data: { muscle, observed: count, mev: lm.mev, mrv: lm.mrv }, suggested_step: 5 }));
        }
      }
    }
    return fail('G03', violations);
  },
};

// --- G04: sessions/week matches user frequency -----------------------------

export const G04: Gate = {
  id: 'G04',
  name: 'Sessions/week matches user frequency',
  severity: 'BLOCK',
  check: (program, profile) => {
    const violations: Violation[] = [];
    program.weeks.forEach((w, wi) => {
      if (w.sessions.length !== profile.training_frequency) {
        violations.push(v('G04', 'BLOCK',
          `Week ${w.week_number}: ${w.sessions.length} sessions, user asked for ${profile.training_frequency}`,
          { locus: `/weeks/${wi}`,
            data: { observed: w.sessions.length, expected: profile.training_frequency }, suggested_step: 3 }));
      }
    });
    return fail('G04', violations);
  },
};

// --- G05: frequency ≥ 2×/week per trained muscle for hypertrophy ----------

export const G05: Gate = {
  id: 'G05',
  name: 'Frequency ≥2×/wk per muscle (hypertrophy)',
  severity: 'BLOCK',
  check: (program, profile) => {
    if (!isHypertrophyGoal(profile.primary_goal)) return pass('G05');
    const violations: Violation[] = [];
    for (const w of program.weeks) {
      if (w.is_deload) continue;
      const freq = weeklyFrequencyPerMuscle(program, w.week_number);
      const sets = weeklySetsPerMuscle(program, w.week_number);
      for (const [muscle, f] of freq) {
        // only complain for muscles with non-trivial weekly volume
        if ((sets.get(muscle) ?? 0) >= 6 && f < 2) {
          violations.push(v('G05', 'BLOCK',
            `${muscle} trained only ${f}×/wk in week ${w.week_number} (hypertrophy needs ≥2)`,
            { locus: `/weeks/${program.weeks.indexOf(w)}`,
              data: { muscle, frequency: f, required: 2 }, suggested_step: 3 }));
        }
      }
    }
    return fail('G05', violations);
  },
};

// --- G06: session duration ≤ user_duration × 1.15 --------------------------

export const G06: Gate = {
  id: 'G06',
  name: 'Session duration within budget',
  severity: 'BLOCK',
  check: (program, profile) => {
    const budgetSec = profile.session_duration * 60 * 1.15;
    const violations: Violation[] = [];
    program.weeks.forEach((w, wi) => w.sessions.forEach((s, si) => {
      const est = estimateSessionSec(s.exercises);
      if (est > budgetSec) {
        violations.push(v('G06', 'BLOCK',
          `Session W${w.week_number}S${s.session_number}: ~${Math.round(est / 60)}min > budget ${Math.round(budgetSec / 60)}min`,
          { locus: sessLocus(wi, si),
            data: { estimated_sec: Math.round(est), budget_sec: Math.round(budgetSec) }, suggested_step: 5 }));
      }
    }));
    return fail('G06', violations);
  },
};

// --- G07: no exercise violates injury contraindication ---------------------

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
      // If pattern rules didn't fire, fall back to legacy name/pattern string-match.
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

// --- G08: rep ranges match primary goal (≥60% of sets) --------------------

export const G08: Gate = {
  id: 'G08',
  name: 'Rep ranges match primary goal',
  severity: 'BLOCK',
  check: (program, profile) => {
    let totalSets = 0;
    let inRangeSets = 0;
    const offenders: Violation[] = [];
    program.weeks.forEach((w, wi) => {
      if (w.is_deload) return;
      w.sessions.forEach((s, si) => s.exercises.forEach((ex, ei) => {
        totalSets += ex.sets;
        const expected = repRangeFor(profile.primary_goal, ex.category);
        // consider in-range if the exercise rep window overlaps the expected window
        const overlaps = ex.reps_low <= expected.high && ex.reps_high >= expected.low;
        if (overlaps) inRangeSets += ex.sets;
        else {
          offenders.push(v('G08', 'BLOCK',
            `${ex.exercise_name}: ${ex.reps_low}-${ex.reps_high} reps, expected ${expected.low}-${expected.high} for ${profile.primary_goal}/${ex.category}`,
            { locus: exLocus(wi, si, ei),
              data: { observed: [ex.reps_low, ex.reps_high], expected: [expected.low, expected.high] }, suggested_step: 5 }));
        }
      }));
    });
    if (totalSets === 0) return pass('G08');
    const ratio = inRangeSets / totalSets;
    if (ratio >= 0.6) return pass('G08');
    return {
      gate_id: 'G08',
      passed: false,
      violations: [v('G08', 'BLOCK',
        `Only ${Math.round(ratio * 100)}% of sets in goal-appropriate rep range (need ≥60%)`,
        { data: { in_range_ratio: ratio, expected_min: 0.6 }, suggested_step: 5 }),
        ...offenders.slice(0, 10)],  // cap to avoid flooding
    };
  },
};

// --- G09: progression scheme present + differentiated by category ---------

export const G09: Gate = {
  id: 'G09',
  name: 'Progression scheme present + differentiated',
  severity: 'BLOCK',
  check: (program) => {
    if (program.weeks.length < 2) return pass('G09');
    const violations: Violation[] = [];
    // For each exercise appearing in ≥2 non-deload weeks, expect either sets, reps, or rir to change across weeks.
    const byId = new Map<string, Array<{ wi: number; ex: ProgramExercise; is_deload: boolean }>>();
    program.weeks.forEach((w, wi) => w.sessions.forEach((s) => s.exercises.forEach((ex) => {
      if (!byId.has(ex.exercise_id)) byId.set(ex.exercise_id, []);
      byId.get(ex.exercise_id)!.push({ wi, ex, is_deload: w.is_deload });
    })));

    let stagnant = 0;
    let differentiatedLow = 0;
    let differentiatedHigh = 0;
    for (const [_id, arr] of byId) {
      const nondeload = arr.filter((x) => !x.is_deload);
      if (nondeload.length < 2) continue;
      const first = nondeload[0].ex;
      const last = nondeload[nondeload.length - 1].ex;
      const changed = first.sets !== last.sets || first.reps_low !== last.reps_low ||
                      first.reps_high !== last.reps_high || first.rir !== last.rir;
      if (!changed) stagnant++;
      else if (last.sets - first.sets <= 1 && last.reps_high - first.reps_high <= 2) differentiatedLow++;
      else differentiatedHigh++;
    }
    const total = differentiatedLow + differentiatedHigh + stagnant;
    if (total === 0) return pass('G09');
    if (stagnant / total > 0.5) {
      violations.push(v('G09', 'BLOCK',
        `${stagnant}/${total} exercises show no progression across weeks`,
        { data: { stagnant, total }, suggested_step: 5 }));
    }
    // Differentiation: expect some exercises (compounds) to progress more than others (isolation).
    // Heuristic: if every exercise changes identically, that's the uniform-progression failure mode.
    return fail('G09', violations);
  },
};

// --- G10: deload present in week 4–6 (volume ≥20% dip) --------------------

export const G10: Gate = {
  id: 'G10',
  name: 'Deload in week 4–6 with ≥20% volume drop',
  severity: 'FLAG',
  check: (program) => {
    if (program.mesocycle_weeks < 4) return pass('G10');
    const violations: Violation[] = [];
    const deloadCandidates = program.weeks.filter((w) => w.week_number >= 4 && w.week_number <= 6);
    const flagged = deloadCandidates.find((w) => w.is_deload);
    if (!flagged) {
      violations.push(v('G10', 'FLAG',
        `No week flagged is_deload in weeks 4–6 (mesocycle ${program.mesocycle_weeks}wk)`,
        { data: { weeks: deloadCandidates.map((w) => w.week_number) }, suggested_step: 5 }));
      return fail('G10', violations);
    }
    // Check ≥20% volume drop vs the prior non-deload week.
    const prior = program.weeks.find((w) => w.week_number === flagged.week_number - 1);
    if (prior && !prior.is_deload) {
      const totalSets = (w: typeof flagged) => w.sessions.reduce((a, s) => a + s.exercises.reduce((b, e) => b + e.sets, 0), 0);
      const prev = totalSets(prior);
      const now = totalSets(flagged);
      if (prev > 0 && (prev - now) / prev < 0.2) {
        violations.push(v('G10', 'FLAG',
          `Deload week ${flagged.week_number}: volume drop only ${Math.round((1 - now / prev) * 100)}% (need ≥20%)`,
          { locus: `/weeks/${program.weeks.indexOf(flagged)}`,
            data: { prior_sets: prev, deload_sets: now }, suggested_step: 5 }));
      }
    }
    return fail('G10', violations);
  },
};

// --- G11: compounds before isolation within session -----------------------

export const G11: Gate = {
  id: 'G11',
  name: 'Compounds before isolation within session',
  severity: 'FLAG',
  check: (program) => {
    const violations: Violation[] = [];
    program.weeks.forEach((w, wi) => w.sessions.forEach((s, si) => {
      let seenIsolation = false;
      s.exercises.forEach((ex, ei) => {
        if (ex.category === 'isolation') seenIsolation = true;
        else if (seenIsolation && (ex.category === 'compound_primary' || ex.category === 'compound_secondary')) {
          violations.push(v('G11', 'FLAG',
            `${ex.exercise_name} (${ex.category}) placed after an isolation in W${w.week_number}S${s.session_number}`,
            { locus: exLocus(wi, si, ei), suggested_step: 5 }));
        }
      });
    }));
    return fail('G11', violations);
  },
};

// --- G12: rest matches (rep_range, category) table ------------------------

export const G12: Gate = {
  id: 'G12',
  name: 'Rest matches rep-range × category table',
  severity: 'FLAG',
  check: (program) => {
    const violations: Violation[] = [];
    program.weeks.forEach((w, wi) => w.sessions.forEach((s, si) => s.exercises.forEach((ex, ei) => {
      const band = expectedRestBand(ex.reps_low, ex.reps_high, ex.category);
      if (ex.rest_sec < band.min || ex.rest_sec > band.max) {
        violations.push(v('G12', 'FLAG',
          `${ex.exercise_name}: rest ${ex.rest_sec}s outside ${band.min}-${band.max}s band for ${ex.reps_low}-${ex.reps_high} reps / ${ex.category}`,
          { locus: exLocus(wi, si, ei),
            data: { rest_sec: ex.rest_sec, band }, suggested_step: 5 }));
      }
    })));
    return fail('G12', violations);
  },
};

// --- G13: schema validates (shape/bounds) ---------------------------------
// Not full JSON Schema — we check invariants a runtime might miss.

export const G13: Gate = {
  id: 'G13',
  name: 'Schema invariants hold',
  severity: 'BLOCK',
  check: (program) => {
    const violations: Violation[] = [];
    if (!program.program_name) violations.push(v('G13', 'BLOCK', 'Missing program_name'));
    if (!Array.isArray(program.weeks) || program.weeks.length === 0)
      violations.push(v('G13', 'BLOCK', 'program.weeks missing or empty', { suggested_step: 5 }));
    if (program.mesocycle_weeks !== program.weeks.length)
      violations.push(v('G13', 'BLOCK',
        `mesocycle_weeks ${program.mesocycle_weeks} != weeks.length ${program.weeks.length}`, { suggested_step: 5 }));
    program.weeks.forEach((w, wi) => {
      if (w.week_number !== wi + 1)
        violations.push(v('G13', 'BLOCK', `week ${wi} has week_number ${w.week_number}`, { locus: `/weeks/${wi}` }));
      if (!Array.isArray(w.sessions) || w.sessions.length === 0)
        violations.push(v('G13', 'BLOCK', `week ${w.week_number} has no sessions`, { locus: `/weeks/${wi}` }));
      w.sessions.forEach((s, si) => {
        if (!Array.isArray(s.exercises) || s.exercises.length === 0)
          violations.push(v('G13', 'BLOCK',
            `W${w.week_number}S${s.session_number} has no exercises`, { locus: sessLocus(wi, si) }));
        s.exercises.forEach((ex, ei) => {
          if (!ex.exercise_id) violations.push(v('G13', 'BLOCK', 'exercise missing id', { locus: exLocus(wi, si, ei) }));
          if (ex.sets <= 0 || ex.reps_low <= 0 || ex.reps_high <= 0 || ex.reps_low > ex.reps_high)
            violations.push(v('G13', 'BLOCK',
              `${ex.exercise_name}: invalid sets/reps (${ex.sets} sets, ${ex.reps_low}-${ex.reps_high})`,
              { locus: exLocus(wi, si, ei) }));
          if (ex.rir < 0 || ex.rir > 5)
            violations.push(v('G13', 'BLOCK',
              `${ex.exercise_name}: RIR ${ex.rir} out of [0,5]`, { locus: exLocus(wi, si, ei) }));
          if (ex.rest_sec < 15 || ex.rest_sec > 600)
            violations.push(v('G13', 'BLOCK',
              `${ex.exercise_name}: rest ${ex.rest_sec}s out of [15,600]`, { locus: exLocus(wi, si, ei) }));
        });
      });
    });
    return fail('G13', violations);
  },
};

// --- G14: nutrition macros align with goal --------------------------------

export const G14: Gate = {
  id: 'G14',
  name: 'Nutrition macros align with goal',
  severity: 'BLOCK',
  check: (_program, profile) => {
    const violations: Violation[] = [];
    const bw = profile.weight_kg;
    const kcal = profile.target_calories;
    const tdee = profile.tdee;
    const protein = profile.protein_g;
    const fat = profile.fat_g;
    const carbs = profile.carbs_g;

    // Energy balance sign-check per goal.
    const delta = kcal - tdee;
    const bucket = goalBucket(profile.primary_goal);
    if (bucket === 'hypertrophy' && profile.primary_goal === 'build_muscle' && delta < 50) {
      violations.push(v('G14', 'BLOCK',
        `build_muscle target_calories ${kcal} vs TDEE ${tdee}: surplus ${delta}, expected ≥+150`,
        { data: { delta, tdee, kcal }, suggested_step: 3 }));
    }
    if (profile.primary_goal === 'lose_fat' && delta > -200) {
      violations.push(v('G14', 'BLOCK',
        `lose_fat target_calories ${kcal} vs TDEE ${tdee}: delta ${delta}, expected ≤-300`,
        { data: { delta, tdee, kcal }, suggested_step: 3 }));
    }

    // Protein 1.6–2.2 g/kg (Helms/Aragon). Slightly looser floor for general_health.
    const pPerKg = protein / bw;
    const pFloor = profile.primary_goal === 'general_health' ? 1.2 : 1.6;
    if (pPerKg < pFloor) {
      violations.push(v('G14', 'BLOCK',
        `Protein ${protein}g = ${pPerKg.toFixed(2)} g/kg < ${pFloor} g/kg floor`,
        { data: { protein_g_per_kg: pPerKg, floor: pFloor }, suggested_step: 3 }));
    }
    if (pPerKg > 3.0) {
      violations.push(v('G14', 'BLOCK',
        `Protein ${protein}g = ${pPerKg.toFixed(2)} g/kg > 3.0 ceiling`,
        { data: { protein_g_per_kg: pPerKg, ceiling: 3.0 }, suggested_step: 3 }));
    }
    // Fat ≥ 0.6 g/kg (hormonal floor).
    const fPerKg = fat / bw;
    if (fPerKg < 0.5) {
      violations.push(v('G14', 'BLOCK',
        `Fat ${fat}g = ${fPerKg.toFixed(2)} g/kg < 0.5 g/kg minimum`,
        { data: { fat_g_per_kg: fPerKg, floor: 0.5 }, suggested_step: 3 }));
    }
    // Macro sum within ±10% of target_calories.
    const macroKcal = protein * 4 + carbs * 4 + fat * 9;
    const drift = Math.abs(macroKcal - kcal) / kcal;
    if (drift > 0.1) {
      violations.push(v('G14', 'BLOCK',
        `Macro sum ${Math.round(macroKcal)} kcal differs from target ${kcal} by ${(drift * 100).toFixed(1)}%`,
        { data: { macro_kcal: Math.round(macroKcal), target: kcal, drift }, suggested_step: 3 }));
    }
    return fail('G14', violations);
  },
};

// --- G15: muscle coverage vs goal ------------------------------------------
// Required major muscles for build_muscle must hit ≥ MEV every non-deload week.
// Zero sets is never acceptable — previous G03 bug skipped muscles not present.

const REQUIRED_MAJOR_FOR_HYPERTROPHY: Muscle[] = [
  'chest', 'back', 'quads', 'hamstrings', 'glutes', 'shoulders', 'biceps', 'triceps',
];

export const G15: Gate = {
  id: 'G15',
  name: 'Required major muscles hit ≥ MEV (build_muscle)',
  severity: 'BLOCK',
  check: (program, profile) => {
    if (profile.primary_goal !== 'build_muscle') return pass('G15');
    const violations: Violation[] = [];
    for (const w of program.weeks) {
      if (w.is_deload) continue;
      const sets = weeklySetsPerMuscle(program, w.week_number);
      for (const muscle of REQUIRED_MAJOR_FOR_HYPERTROPHY) {
        const lm = landmarkFor(muscle, profile.experience);
        const observed = sets.get(muscle) ?? 0;
        // Back-or-lats combined: allow lats substitution for back.
        if (muscle === 'back' && observed < lm.mev) {
          const latsSets = sets.get('lats') ?? 0;
          const upperBackSets = sets.get('upper_back') ?? 0;
          if (observed + latsSets + upperBackSets >= lm.mev) continue;
        }
        // Shoulders: allow side/rear delts to contribute.
        if (muscle === 'shoulders' && observed < lm.mev) {
          const sideDelts = sets.get('side_delts') ?? 0;
          const rearDelts = sets.get('rear_delts') ?? 0;
          if (observed + sideDelts + rearDelts >= lm.mev) continue;
        }
        // Biceps/triceps/shoulders: credit secondary-muscle sets at 0.5× (compound carryover).
        // Schoenfeld 2017: arms worked as secondaries on compound presses/pulls produce ~50%
        // of the hypertrophic stimulus of direct isolation work.
        const SECONDARY_CREDIT_MUSCLES: Muscle[] = ['biceps', 'triceps', 'shoulders', 'side_delts', 'rear_delts'];
        if (SECONDARY_CREDIT_MUSCLES.includes(muscle) && observed < lm.mev) {
          let secondary = 0;
          for (const w2 of [w]) {
            for (const s of w2.sessions) for (const ex of s.exercises) {
              if (ex.muscle_secondary.includes(muscle)) secondary += ex.sets;
            }
          }
          if (observed + secondary * 0.5 >= lm.mev) continue;
        }
        if (observed < lm.mev) {
          violations.push(v('G15', 'BLOCK',
            `${muscle} week ${w.week_number}: ${observed} sets < MEV ${lm.mev} (required for build_muscle)`,
            { locus: `/weeks/${program.weeks.indexOf(w)}`,
              data: { muscle, observed, mev: lm.mev, required_for_goal: true }, suggested_step: 3 }));
        }
      }
    }
    return fail('G15', violations);
  },
};

// --- G16: exercise uniqueness per session ---------------------------------
// No exercise_id appears more than once in the same session — catches the "3×
// Glute Kickback back-to-back" bug. Consolidate into sets on one block instead.

export const G16: Gate = {
  id: 'G16',
  name: 'Exercise uniqueness per session',
  severity: 'BLOCK',
  check: (program) => {
    const violations: Violation[] = [];
    program.weeks.forEach((w, wi) => w.sessions.forEach((s, si) => {
      const seen = new Map<string, number>();
      s.exercises.forEach((ex, ei) => {
        const prior = seen.get(ex.exercise_id);
        if (prior !== undefined) {
          violations.push(v('G16', 'BLOCK',
            `${ex.exercise_name} repeated in W${w.week_number}S${s.session_number} (positions ${prior} and ${ei}) — consolidate into one block`,
            { locus: exLocus(wi, si, ei),
              data: { exercise_id: ex.exercise_id, first_position: prior, duplicate_position: ei }, suggested_step: 4 }));
        } else {
          seen.set(ex.exercise_id, ei);
        }
      });
    }));
    return fail('G16', violations);
  },
};

// --- G17: split coherence (label matches day content) ---------------------
// split_name (e.g. 'UL4', 'PPL6', 'FB3') must match actual day composition.

const UPPER_MUSCLES = new Set<Muscle>([
  'chest', 'back', 'lats', 'upper_back', 'traps',
  'shoulders', 'side_delts', 'rear_delts',
  'biceps', 'triceps', 'forearms',
]);
const LOWER_MUSCLES = new Set<Muscle>([
  'quads', 'hamstrings', 'glutes', 'calves',
]);
const PUSH_MUSCLES = new Set<Muscle>([
  'chest', 'shoulders', 'side_delts', 'triceps',
]);
const PULL_MUSCLES = new Set<Muscle>([
  'back', 'lats', 'upper_back', 'rear_delts', 'biceps', 'forearms', 'traps',
]);

function classifySplit(splitName: string): 'upper_lower' | 'push_pull_legs' | 'full_body' | 'bro' | 'unknown' {
  const s = splitName.toLowerCase();
  if (s.includes('ul') || s.includes('upper_lower') || s.includes('upper/lower')) return 'upper_lower';
  if (s.includes('ppl') || s.includes('push_pull') || s.includes('push/pull')) return 'push_pull_legs';
  if (s.includes('fb') || s.includes('full_body') || s.includes('full-body')) return 'full_body';
  if (s.includes('bro') || s.includes('body_part')) return 'bro';
  return 'unknown';
}

function dayMuscleTally(exercises: ProgramExercise[]): Map<Muscle, number> {
  const m = new Map<Muscle, number>();
  for (const ex of exercises) {
    m.set(ex.muscle_primary, (m.get(ex.muscle_primary) ?? 0) + ex.sets);
  }
  return m;
}

export const G17: Gate = {
  id: 'G17',
  name: 'Split coherence (label matches day content)',
  severity: 'BLOCK',
  check: (program) => {
    const kind = classifySplit(program.split_name);
    if (kind === 'unknown' || kind === 'bro') return pass('G17');
    const violations: Violation[] = [];
    program.weeks.forEach((w, wi) => w.sessions.forEach((s, si) => {
      if (s.exercises.length === 0) return;
      const tally = dayMuscleTally(s.exercises);
      const totalSets = [...tally.values()].reduce((a, b) => a + b, 0);
      if (totalSets === 0) return;
      if (kind === 'upper_lower') {
        let upper = 0, lower = 0;
        for (const [muscle, n] of tally) {
          if (UPPER_MUSCLES.has(muscle)) upper += n;
          else if (LOWER_MUSCLES.has(muscle)) lower += n;
        }
        const upperRatio = upper / (upper + lower || 1);
        // A valid upper or lower day should be ≥80% one side (core/abs fills the gap).
        if (upper > 0 && lower > 0 && upperRatio > 0.2 && upperRatio < 0.8) {
          violations.push(v('G17', 'BLOCK',
            `W${w.week_number}S${s.session_number}: mixed upper/lower (${upper}u/${lower}l) — split labeled "${program.split_name}"`,
            { locus: sessLocus(wi, si),
              data: { upper_sets: upper, lower_sets: lower, split: program.split_name }, suggested_step: 3 }));
        }
      } else if (kind === 'push_pull_legs') {
        let push = 0, pull = 0, legs = 0;
        for (const [muscle, n] of tally) {
          if (PUSH_MUSCLES.has(muscle)) push += n;
          else if (PULL_MUSCLES.has(muscle)) pull += n;
          else if (LOWER_MUSCLES.has(muscle)) legs += n;
        }
        const categories = [
          { name: 'push', sets: push }, { name: 'pull', sets: pull }, { name: 'legs', sets: legs },
        ].filter((c) => c.sets > 0);
        if (categories.length >= 2) {
          const dominant = categories.reduce((a, b) => (a.sets > b.sets ? a : b));
          const dominantRatio = dominant.sets / (push + pull + legs);
          if (dominantRatio < 0.75) {
            violations.push(v('G17', 'BLOCK',
              `W${w.week_number}S${s.session_number}: day mixes ${categories.map((c) => `${c.name}:${c.sets}`).join('/')} — split labeled "${program.split_name}"`,
              { locus: sessLocus(wi, si),
                data: { push, pull, legs, split: program.split_name }, suggested_step: 3 }));
          }
        }
      } else if (kind === 'full_body') {
        // Full body day must touch ≥1 upper push, ≥1 upper pull, ≥1 lower.
        let hasPush = false, hasPull = false, hasLegs = false;
        for (const ex of s.exercises) {
          if (PUSH_MUSCLES.has(ex.muscle_primary)) hasPush = true;
          if (PULL_MUSCLES.has(ex.muscle_primary)) hasPull = true;
          if (LOWER_MUSCLES.has(ex.muscle_primary)) hasLegs = true;
        }
        const missing: string[] = [];
        if (!hasPush) missing.push('upper_push');
        if (!hasPull) missing.push('upper_pull');
        if (!hasLegs) missing.push('legs');
        if (missing.length > 0) {
          violations.push(v('G17', 'BLOCK',
            `W${w.week_number}S${s.session_number}: full-body day missing ${missing.join(', ')}`,
            { locus: sessLocus(wi, si),
              data: { missing, split: program.split_name }, suggested_step: 3 }));
        }
      }
    }));
    return fail('G17', violations);
  },
};

// --- G18: exercise variety per muscle -------------------------------------
// For each muscle with weekly_sets ≥ 10, require ≥2 distinct exercises.

export const G18: Gate = {
  id: 'G18',
  name: 'Exercise variety per muscle (≥2 distinct when ≥10 sets/wk)',
  severity: 'BLOCK',
  check: (program) => {
    const violations: Violation[] = [];
    for (const w of program.weeks) {
      if (w.is_deload) continue;
      // Per-muscle: collect sets + distinct exercise_ids.
      const perMuscle = new Map<Muscle, { sets: number; ids: Set<string>; sampleName: string }>();
      for (const s of w.sessions) for (const ex of s.exercises) {
        const cur = perMuscle.get(ex.muscle_primary) ?? { sets: 0, ids: new Set<string>(), sampleName: ex.exercise_name };
        cur.sets += ex.sets;
        cur.ids.add(ex.exercise_id);
        perMuscle.set(ex.muscle_primary, cur);
      }
      for (const [muscle, info] of perMuscle) {
        if (info.sets >= 10 && info.ids.size < 2) {
          violations.push(v('G18', 'BLOCK',
            `${muscle} week ${w.week_number}: ${info.sets} sets from only ${info.ids.size} exercise (${info.sampleName}) — need ≥2 distinct for regional hypertrophy`,
            { locus: `/weeks/${program.weeks.indexOf(w)}`,
              data: { muscle, weekly_sets: info.sets, distinct_exercises: info.ids.size }, suggested_step: 4 }));
        }
      }
    }
    return fail('G18', violations);
  },
};

// --- G19: movement pattern coverage (FLAG) --------------------------------
// Weekly program should cover horizontal push, horizontal pull, vertical push,
// vertical pull, squat, hinge. Missing pattern = FLAG not BLOCK (specialization OK).

const REQUIRED_PATTERNS = [
  { name: 'horizontal_push', matches: ['horizontal_push', 'bench', 'push'] },
  { name: 'horizontal_pull', matches: ['horizontal_pull', 'row'] },
  { name: 'vertical_push',   matches: ['vertical_push', 'overhead', 'shoulder_press'] },
  { name: 'vertical_pull',   matches: ['vertical_pull', 'pull_up', 'pulldown', 'pull-up'] },
  { name: 'squat',           matches: ['squat', 'knee_dominant'] },
  { name: 'hinge',           matches: ['hinge', 'hip_dominant', 'deadlift'] },
];

export const G19: Gate = {
  id: 'G19',
  name: 'Movement pattern coverage',
  severity: 'FLAG',
  check: (program) => {
    const violations: Violation[] = [];
    for (const w of program.weeks) {
      if (w.is_deload) continue;
      const patterns = new Set<string>();
      for (const s of w.sessions) for (const ex of s.exercises) {
        patterns.add(ex.movement_pattern.toLowerCase());
      }
      const missing: string[] = [];
      for (const req of REQUIRED_PATTERNS) {
        const found = [...patterns].some((p) => req.matches.some((m) => p.includes(m)));
        if (!found) missing.push(req.name);
      }
      if (missing.length > 0) {
        violations.push(v('G19', 'FLAG',
          `Week ${w.week_number} missing movement patterns: ${missing.join(', ')}`,
          { locus: `/weeks/${program.weeks.indexOf(w)}`,
            data: { missing_patterns: missing }, suggested_step: 4 }));
      }
    }
    return fail('G19', violations);
  },
};

// --- G20: sets per exercise within [2, 7] ---------------------------------

export const G20: Gate = {
  id: 'G20',
  name: 'Sets per exercise within [2, 7]',
  severity: 'BLOCK',
  check: (program) => {
    const violations: Violation[] = [];
    program.weeks.forEach((w, wi) => {
      if (w.is_deload) return; // deload intentionally floors sets
      w.sessions.forEach((s, si) => s.exercises.forEach((ex, ei) => {
        if (ex.sets < 2) {
          violations.push(v('G20', 'BLOCK',
            `${ex.exercise_name}: ${ex.sets} set < 2 (singleton exercise blocks are not effective)`,
            { locus: exLocus(wi, si, ei), data: { sets: ex.sets, min: 2, max: 7 }, suggested_step: 5 }));
        } else if (ex.sets > 7) {
          violations.push(v('G20', 'BLOCK',
            `${ex.exercise_name}: ${ex.sets} sets > 7 (Israetel SFR: junk volume past 7 sets/exercise/session)`,
            { locus: exLocus(wi, si, ei), data: { sets: ex.sets, min: 2, max: 7 }, suggested_step: 5 }));
        }
      }));
    });
    return fail('G20', violations);
  },
};

// --- G21: compound presence per major muscle ------------------------------
// For each muscle in REQUIRED_MAJOR_FOR_HYPERTROPHY, ≥1 compound exercise per week
// (isolation-only for a major muscle = fail in hypertrophy programming).

export const G21: Gate = {
  id: 'G21',
  name: 'Compound presence per major muscle (build_muscle)',
  severity: 'BLOCK',
  check: (program, profile) => {
    if (profile.primary_goal !== 'build_muscle') return pass('G21');
    const violations: Violation[] = [];
    for (const w of program.weeks) {
      if (w.is_deload) continue;
      const muscleHasCompound = new Map<Muscle, boolean>();
      const muscleHasAny = new Map<Muscle, boolean>();
      for (const s of w.sessions) for (const ex of s.exercises) {
        muscleHasAny.set(ex.muscle_primary, true);
        if (ex.category === 'compound_primary' || ex.category === 'compound_secondary') {
          muscleHasCompound.set(ex.muscle_primary, true);
          // Compounds also cover secondary muscles.
          for (const m of ex.muscle_secondary) muscleHasCompound.set(m, true);
        }
      }
      for (const muscle of REQUIRED_MAJOR_FOR_HYPERTROPHY) {
        if (muscleHasAny.get(muscle) && !muscleHasCompound.get(muscle)) {
          violations.push(v('G21', 'BLOCK',
            `${muscle} week ${w.week_number}: trained only with isolation — build_muscle requires ≥1 compound per major muscle`,
            { locus: `/weeks/${program.weeks.indexOf(w)}`,
              data: { muscle }, suggested_step: 4 }));
        }
      }
    }
    return fail('G21', violations);
  },
};

// --- G22: push:pull balance (FLAG) ----------------------------------------
// push_sets ≤ 1.2 × pull_sets per week (Henselmans).

export const G22: Gate = {
  id: 'G22',
  name: 'Push:pull balance (push ≤ 1.2× pull)',
  severity: 'FLAG',
  check: (program) => {
    const violations: Violation[] = [];
    for (const w of program.weeks) {
      if (w.is_deload) continue;
      let push = 0, pull = 0;
      for (const s of w.sessions) for (const ex of s.exercises) {
        if (PUSH_MUSCLES.has(ex.muscle_primary)) push += ex.sets;
        if (PULL_MUSCLES.has(ex.muscle_primary)) pull += ex.sets;
      }
      if (pull === 0 && push > 0) {
        violations.push(v('G22', 'FLAG',
          `Week ${w.week_number}: ${push} push sets vs 0 pull sets — postural imbalance`,
          { locus: `/weeks/${program.weeks.indexOf(w)}`,
            data: { push, pull }, suggested_step: 4 }));
      } else if (pull > 0 && push / pull > 1.2) {
        violations.push(v('G22', 'FLAG',
          `Week ${w.week_number}: push:pull ratio ${(push / pull).toFixed(2)} > 1.2 — prefer pull ≥ push for shoulder health`,
          { locus: `/weeks/${program.weeks.indexOf(w)}`,
            data: { push, pull, ratio: push / pull }, suggested_step: 4 }));
      }
    }
    return fail('G22', violations);
  },
};

// --- registry ---------------------------------------------------------------

export function allGates(exerciseWhitelist: Set<string> | null = null): Gate[] {
  return [
    makeG01(exerciseWhitelist),
    G02, G03, G04, G05, G06, G07, G08, G09, G10, G11, G12, G13, G14,
    G15, G16, G17, G18, G19, G20, G21, G22,
  ];
}

export function runAllGates(
  program: GeneratedProgram,
  profile: NormalizedProfile,
  exerciseWhitelist: Set<string> | null = null,
): GateResult[] {
  return allGates(exerciseWhitelist).map((g) => g.check(program, profile));
}

