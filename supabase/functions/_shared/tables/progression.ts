// Week-over-week progression deltas for the three periodization models.
//
// Sources (cited inline):
//   - Linear:  Helms et al. (2014) "Evidence-based recommendations for natural
//               bodybuilding contest preparation" + Helms (2018) Muscle + Strength
//               Pyramid Training (v1.0.3)
//   - DUP:     Rhea et al. (2002) "A comparison of linear and daily undulating
//               periodized programs with equated volume and intensity for strength"
//               J Strength Cond Res 16(2):250-255.
//   - Block:   Israetel, Hoffmann & Smith (2017) "Scientific Principles of Strength
//               Training" (Renaissance Periodization); Issurin (2010) block-period
//               framework.
//
// All deltas are *relative to week 1 baseline*. Stream D Step 4 walks them forward
// from the scaffold baseline to produce absolute week-N values.
//
// is_deload=true overrides any model-specific delta with a recovery week:
//   set_delta ≤ -1, rir_delta = +2, load and rep deltas = 0.

export type ProgressionModel = 'linear' | 'dup' | 'block';

export interface ProgressionDelta {
  set_delta: number;        // change in working sets vs week 1 (e.g. +1 = one extra set)
  rep_delta: number;        // change in reps_high vs week 1
  load_pct_delta: number;   // % load change vs week 1 (e.g. +5 = 5% heavier)
  rir_delta: number;        // change in target RIR (negative = harder; +2 on deload = easier)
  notes?: string;
}

// ---------------------------------------------------------------------------
// Deload override (shared across all models)
// Week 8 is the canonical deload in an 8-week meso; is_deload=true can be
// requested on any week if autoregulation triggers it.
// ---------------------------------------------------------------------------
const DELOAD: ProgressionDelta = {
  set_delta: -1,       // back off 1 set per muscle group
  rep_delta: 0,
  load_pct_delta: -10, // 10% load reduction (standard deload prescription)
  rir_delta: +2,       // keep 2 more reps in tank — near effort removed
  notes: 'Deload: -1 set, -10% load, RIR+2 for tissue recovery.',
};

// ---------------------------------------------------------------------------
// Linear progression (weeks 1..8)
// Strategy: +1 rep/week until top of range, then +5% load and reset reps.
// Intermediate variant: reps ramp first (weeks 1-3), then load up (weeks 4-7).
// Source: Helms 2014/2018.
// ---------------------------------------------------------------------------
const LINEAR: ProgressionDelta[] = [
  // Week 1 — baseline
  { set_delta: 0,  rep_delta: 0, load_pct_delta: 0,  rir_delta:  0, notes: 'Baseline week.' },
  // Week 2 — +1 rep
  { set_delta: 0,  rep_delta: 1, load_pct_delta: 0,  rir_delta: -1, notes: 'Add 1 rep, tighten RIR.' },
  // Week 3 — +1 rep
  { set_delta: 0,  rep_delta: 2, load_pct_delta: 0,  rir_delta: -1, notes: 'Add 1 rep.' },
  // Week 4 — load jump, rep reset (+5% load, reps reset)
  { set_delta: 0,  rep_delta: 0, load_pct_delta:  5, rir_delta:  1, notes: 'Load jump +5%; reps reset, RIR eases +1.' },
  // Week 5 — +1 rep on new load
  { set_delta: 0,  rep_delta: 1, load_pct_delta:  5, rir_delta:  0, notes: 'Ramp reps again on heavier load.' },
  // Week 6 — +1 rep
  { set_delta: 0,  rep_delta: 2, load_pct_delta:  5, rir_delta: -1, notes: 'Rep accumulation continues.' },
  // Week 7 — second load jump
  { set_delta: 0,  rep_delta: 0, load_pct_delta: 10, rir_delta:  1, notes: 'Second load jump +10% total; reps reset.' },
  // Week 8 — deload (standard 8-week meso)
  DELOAD,
];

// ---------------------------------------------------------------------------
// DUP — Daily Undulating Periodization (weeks 1..8)
// Strategy: three rep bands cycle every day (heavy/moderate/light).
// Week-level delta represents the net progressive overload accumulated across
// all three bands. Reps stay largely fixed; load climbs ~2.5-5% per week.
// Source: Rhea et al. (2002).
// ---------------------------------------------------------------------------
const DUP: ProgressionDelta[] = [
  // Week 1 — baseline
  { set_delta: 0, rep_delta: 0, load_pct_delta: 0,   rir_delta:  0, notes: 'Baseline DUP week (heavy/mod/light rotation).' },
  // Week 2
  { set_delta: 0, rep_delta: 0, load_pct_delta: 2.5, rir_delta: -1, notes: 'Load +2.5% across all bands.' },
  // Week 3
  { set_delta: 1, rep_delta: 0, load_pct_delta: 2.5, rir_delta: -1, notes: 'Add 1 set per session; load +2.5%.' },
  // Week 4
  { set_delta: 1, rep_delta: 0, load_pct_delta: 5,   rir_delta: -1, notes: 'Load +5% cumulative.' },
  // Week 5 — mini peak / intensity
  { set_delta: 0, rep_delta: 0, load_pct_delta: 7.5, rir_delta: -2, notes: 'Intensification: reduce sets back, load +7.5%.' },
  // Week 6
  { set_delta: 0, rep_delta: 0, load_pct_delta: 7.5, rir_delta: -2, notes: 'Hold intensity peak.' },
  // Week 7
  { set_delta: 1, rep_delta: 0, load_pct_delta: 5,   rir_delta: -1, notes: 'Back-off set + load step down ahead of deload.' },
  // Week 8 — deload
  DELOAD,
];

// ---------------------------------------------------------------------------
// Block periodization (weeks 1..8)
// Accumulation (weeks 1-3): sets ↑, load stays moderate, RIR eases slightly.
// Intensification (weeks 4-6): sets ↓, load ↑, RIR tightens.
// Realization (week 7): peak — minimum sets, max load.
// Deload (week 8).
// Source: Israetel et al. (2017); Issurin (2010).
// ---------------------------------------------------------------------------
const BLOCK: ProgressionDelta[] = [
  // --- Accumulation block ---
  // Week 1 — baseline
  { set_delta: 0, rep_delta: 0,  load_pct_delta: 0,  rir_delta:  0, notes: 'Accumulation: establish baseline volume.' },
  // Week 2 — volume ramp
  { set_delta: 1, rep_delta: 0,  load_pct_delta: 0,  rir_delta:  0, notes: 'Accumulation: +1 set; load holds.' },
  // Week 3 — volume peak
  { set_delta: 2, rep_delta: 0,  load_pct_delta: 0,  rir_delta: -1, notes: 'Accumulation: +2 sets total; RIR tightens.' },
  // --- Intensification block ---
  // Week 4 — drop sets, load up
  { set_delta: 0, rep_delta: -2, load_pct_delta: 5,  rir_delta:  0, notes: 'Intensification: reps ↓2, load +5%.' },
  // Week 5
  { set_delta: 0, rep_delta: -2, load_pct_delta: 7.5, rir_delta: -1, notes: 'Intensification: load +7.5%, RIR -1.' },
  // Week 6 — near-peak
  { set_delta: -1, rep_delta: -3, load_pct_delta: 10, rir_delta: -2, notes: 'Near-peak: -1 set, reps ↓3, load +10%.' },
  // --- Realization week ---
  // Week 7 — PR week
  { set_delta: -2, rep_delta: -4, load_pct_delta: 12.5, rir_delta: -3, notes: 'Realization/PR week: max load, minimal volume.' },
  // Week 8 — deload
  DELOAD,
];

// Map for O(1) lookup.
const MODEL_TABLE: Record<ProgressionModel, ProgressionDelta[]> = {
  linear: LINEAR,
  dup:    DUP,
  block:  BLOCK,
};

/**
 * Returns the progression delta for (model, week_in_mesocycle, is_deload).
 *
 * @param model  - 'linear' | 'dup' | 'block'
 * @param week   - 1-indexed week within the mesocycle (1..8 supported)
 * @param is_deload - if true, returns the deload override regardless of model/week
 */
export function progressionDelta(
  model: ProgressionModel,
  week: number,
  is_deload: boolean,
): ProgressionDelta {
  if (is_deload) return DELOAD;

  const table = MODEL_TABLE[model];
  // Week is 1-indexed; clamp to [1..8].
  const idx = Math.max(1, Math.min(8, Math.round(week))) - 1;
  return table[idx];
}

export const PROGRESSION_MODELS: ProgressionModel[] = ['linear', 'dup', 'block'];
export const DELOAD_DELTA = DELOAD;
