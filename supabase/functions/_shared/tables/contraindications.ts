// Injury contraindication model — pattern-based, not name-matched.
// Sources: McGill (low back disc mechanism — repeated flexion under compression),
// Kibler & Cools (shoulder impingement — humeral elevation + IR + end-range arc),
// Escamilla (deadlift shear analysis), Kolber (upright row & wide-grip bench risk).
// See .planning/phases/04-quality-pipeline/research for citations.

import type { InjuryTag, ProgramExercise } from '../rubric/types.ts';

// Attribute taxonomy we tag exercises with (side-table below until schema backfill).
export type SpinePosition = 'neutral' | 'flexion_required' | 'rotation_under_load' | 'flexion_likely_under_load';
export type Grip = 'pronated' | 'neutral' | 'supinated';
export type LoadVector = 'axial' | 'anterior' | 'posterior' | 'diagonal' | 'horizontal' | 'behind_neck';

export interface ExerciseAttrs {
  spine_position?: SpinePosition;
  grip?: Grip;
  load_vector?: LoadVector;
  // For movement-pattern refinement (beyond the DB's coarse push/pull/hinge).
  refined_pattern?: string;  // e.g. 'horizontal_push', 'vertical_pull', 'axial_hinge'
}

// Side-table: exercise_name (lowercased) → attributes. Used until schema backfill.
// Covers the ~50 most common exercises the generator produces. Unknown exercises
// fall through to default (treated as safe) — false negative beats false positive.
export const EXERCISE_ATTRS: Record<string, ExerciseAttrs> = {
  // Hinges — axial load + variable spine position
  'conventional deadlift':  { spine_position: 'flexion_likely_under_load', load_vector: 'axial', refined_pattern: 'axial_hinge' },
  'sumo deadlift':          { spine_position: 'flexion_likely_under_load', load_vector: 'axial', refined_pattern: 'axial_hinge' },
  'romanian deadlift':      { spine_position: 'flexion_likely_under_load', load_vector: 'axial', refined_pattern: 'axial_hinge' },
  'stiff leg deadlift':     { spine_position: 'flexion_likely_under_load', load_vector: 'axial', refined_pattern: 'axial_hinge' },
  'trap bar deadlift':      { spine_position: 'neutral', load_vector: 'axial', refined_pattern: 'axial_hinge_centered' },
  'good morning':           { spine_position: 'flexion_required', load_vector: 'axial', refined_pattern: 'axial_hinge' },
  'jefferson curl':         { spine_position: 'flexion_required', load_vector: 'axial' },
  'hip thrust':             { spine_position: 'neutral', load_vector: 'horizontal', refined_pattern: 'hip_extension_horizontal' },
  'glute bridge':           { spine_position: 'neutral', load_vector: 'horizontal', refined_pattern: 'hip_extension_horizontal' },
  '45-degree back extension': { spine_position: 'neutral', load_vector: 'anterior', refined_pattern: 'back_extension_limited' },
  'back extension':         { spine_position: 'flexion_required', load_vector: 'anterior', refined_pattern: 'back_extension_full' },
  'hyperextension':         { spine_position: 'flexion_required', load_vector: 'anterior' },

  // Squats
  'barbell back squat':     { spine_position: 'neutral', load_vector: 'posterior', refined_pattern: 'axial_squat' },
  'back squat':             { spine_position: 'neutral', load_vector: 'posterior', refined_pattern: 'axial_squat' },
  'low bar squat':          { spine_position: 'flexion_likely_under_load', load_vector: 'posterior' },
  'high bar squat':         { spine_position: 'neutral', load_vector: 'posterior' },
  'front squat':            { spine_position: 'neutral', load_vector: 'anterior', refined_pattern: 'axial_squat_anterior' },
  'goblet squat':           { spine_position: 'neutral', load_vector: 'anterior' },
  'bulgarian split squat':  { spine_position: 'neutral', load_vector: 'posterior' },
  'leg press':              { spine_position: 'neutral', load_vector: 'horizontal', refined_pattern: 'machine_squat' },

  // Rows — torso position matters
  'barbell row':            { spine_position: 'flexion_required', load_vector: 'horizontal', grip: 'pronated', refined_pattern: 'horizontal_pull_unsupported' },
  'bent-over row':          { spine_position: 'flexion_required', load_vector: 'horizontal', grip: 'pronated' },
  'pendlay row':            { spine_position: 'flexion_required', load_vector: 'horizontal', grip: 'pronated' },
  'chest-supported row':    { spine_position: 'neutral', load_vector: 'horizontal', refined_pattern: 'horizontal_pull_supported' },
  'cable row':              { spine_position: 'neutral', load_vector: 'horizontal', refined_pattern: 'horizontal_pull_supported' },
  'seated cable row':       { spine_position: 'neutral', load_vector: 'horizontal' },
  'seal row':               { spine_position: 'neutral', load_vector: 'horizontal' },

  // Vertical pulling
  'pull-up':                { grip: 'pronated', refined_pattern: 'vertical_pull' },
  'wide grip pull-up':      { grip: 'pronated', refined_pattern: 'vertical_pull' },
  'chin-up':                { grip: 'supinated', refined_pattern: 'vertical_pull' },
  'neutral grip pull-up':   { grip: 'neutral', refined_pattern: 'vertical_pull' },
  'lat pulldown':           { grip: 'pronated', refined_pattern: 'vertical_pull_machine' },
  'neutral grip lat pulldown': { grip: 'neutral', refined_pattern: 'vertical_pull_machine' },

  // Vertical pressing
  'barbell overhead press':  { load_vector: 'axial', grip: 'pronated', refined_pattern: 'vertical_push_bar' },
  'overhead press':          { load_vector: 'axial', grip: 'pronated', refined_pattern: 'vertical_push_bar' },
  'military press':          { load_vector: 'axial', grip: 'pronated', refined_pattern: 'vertical_push_bar' },
  'dumbbell overhead press': { load_vector: 'axial', grip: 'neutral', refined_pattern: 'vertical_push_db' },
  'dumbbell shoulder press': { load_vector: 'axial', grip: 'neutral', refined_pattern: 'vertical_push_db' },
  'arnold press':            { load_vector: 'axial', grip: 'pronated', refined_pattern: 'vertical_push_through_ir' },
  'behind the neck press':   { load_vector: 'behind_neck', grip: 'pronated', refined_pattern: 'behind_neck_press' },
  'behind-the-neck press':   { load_vector: 'behind_neck', grip: 'pronated' },
  'landmine press':          { load_vector: 'diagonal', grip: 'neutral', refined_pattern: 'diagonal_press' },

  // Horizontal pressing
  'bench press':             { load_vector: 'horizontal', grip: 'pronated', refined_pattern: 'horizontal_push' },
  'barbell bench press':     { load_vector: 'horizontal', grip: 'pronated', refined_pattern: 'horizontal_push' },
  'wide grip bench press':   { load_vector: 'horizontal', grip: 'pronated', refined_pattern: 'horizontal_push_wide' },
  'close grip bench press':  { load_vector: 'horizontal', grip: 'pronated', refined_pattern: 'horizontal_push_narrow' },
  'incline bench press':     { load_vector: 'anterior', grip: 'pronated', refined_pattern: 'incline_push' },
  'decline bench press':     { load_vector: 'horizontal', grip: 'pronated', refined_pattern: 'decline_push' },
  'dumbbell bench press':    { load_vector: 'horizontal', grip: 'neutral', refined_pattern: 'horizontal_push_db' },
  'floor press':             { load_vector: 'horizontal', grip: 'pronated', refined_pattern: 'limited_rom_press' },

  // Lateral / front raises
  'lateral raise':           { grip: 'pronated', refined_pattern: 'abduction_full_rom' },
  'dumbbell lateral raise':  { grip: 'pronated', refined_pattern: 'abduction_full_rom' },
  'cable lateral raise':     { grip: 'pronated', refined_pattern: 'abduction_full_rom' },
  'front raise':             { grip: 'pronated', refined_pattern: 'flexion_through_painful_arc' },

  // Dips
  'dips':                    { refined_pattern: 'dip_deep' },
  'bar dips':                { refined_pattern: 'dip_deep' },
  'ring dips':               { grip: 'neutral', refined_pattern: 'dip_shallow' },

  // Upright row (impingement-provocative)
  'upright row':             { grip: 'pronated', refined_pattern: 'upright_row' },
  'barbell upright row':     { grip: 'pronated', refined_pattern: 'upright_row' },

  // Core
  'hanging leg raise':       { spine_position: 'flexion_required', refined_pattern: 'loaded_hip_flexion_distal' },
  'toes to bar':             { spine_position: 'flexion_required', refined_pattern: 'loaded_hip_flexion_distal' },
  'weighted crunch':         { spine_position: 'flexion_required', refined_pattern: 'loaded_spinal_flexion' },
  'crunch':                  { spine_position: 'flexion_required', refined_pattern: 'spinal_flexion' },
  'sit-up':                  { spine_position: 'flexion_required', refined_pattern: 'spinal_flexion' },
  'russian twist':           { spine_position: 'rotation_under_load', refined_pattern: 'loaded_rotation' },
  'pallof press':            { spine_position: 'neutral', refined_pattern: 'anti_rotation' },
  'plank':                   { spine_position: 'neutral', refined_pattern: 'anti_extension' },
  'side plank':              { spine_position: 'neutral', refined_pattern: 'anti_lateral_flexion' },

  // Squat variations (knee)
  'jump squat':              { refined_pattern: 'plyometric_knee' },
  'box jump':                { refined_pattern: 'plyometric_knee' },
  'pistol squat':            { refined_pattern: 'deep_knee_flexion_unilateral' },
  'sissy squat':             { refined_pattern: 'deep_knee_flexion' },
  'atg squat':               { refined_pattern: 'deep_hip_flexion' },
  'deep squat':              { refined_pattern: 'deep_hip_flexion' },
};

export function attrsFor(exerciseName: string): ExerciseAttrs {
  return EXERCISE_ATTRS[exerciseName.toLowerCase()] ?? {};
}

export interface Contraindication {
  tag: InjuryTag;
  // Legacy string-match path (kept for exercises not in side-table).
  forbidden_movement_patterns: string[];
  forbidden_exercise_name_substrings: string[];
  // Pattern-based rules: each rule evaluates an exercise's attributes.
  pattern_rules: PatternRule[];
  notes?: string;
}

export interface PatternRule {
  severity: 'BLOCK' | 'CAUTION';
  // Rule passes (i.e. contraindicates) if all listed attribute-value combos match.
  when: {
    spine_position?: SpinePosition[];
    grip?: Grip[];
    load_vector?: LoadVector[];
    refined_pattern_in?: string[];
    refined_pattern_matches?: string;  // substring match
  };
  reason: string;
}

function matchesRule(attrs: ExerciseAttrs, rule: PatternRule): boolean {
  const w = rule.when;
  if (w.spine_position && (!attrs.spine_position || !w.spine_position.includes(attrs.spine_position))) return false;
  if (w.grip && (!attrs.grip || !w.grip.includes(attrs.grip))) return false;
  if (w.load_vector && (!attrs.load_vector || !w.load_vector.includes(attrs.load_vector))) return false;
  if (w.refined_pattern_in && (!attrs.refined_pattern || !w.refined_pattern_in.includes(attrs.refined_pattern))) return false;
  if (w.refined_pattern_matches && (!attrs.refined_pattern || !attrs.refined_pattern.includes(w.refined_pattern_matches))) return false;
  // Require at least one condition to be present so empty rules don't match everything.
  return Object.keys(w).length > 0;
}

export interface ContraindicationHit {
  tag: InjuryTag;
  severity: 'BLOCK' | 'CAUTION';
  reason: string;
}

// Evaluate all pattern rules for an exercise against a user's injury tags.
export function evaluateContraindications(
  exercise: ProgramExercise,
  injuryTags: InjuryTag[],
): ContraindicationHit[] {
  const attrs = attrsFor(exercise.exercise_name);
  const hits: ContraindicationHit[] = [];
  for (const tag of injuryTags) {
    const c = contraindicationFor(tag);
    if (!c) continue;
    for (const rule of c.pattern_rules) {
      if (matchesRule(attrs, rule)) {
        hits.push({ tag, severity: rule.severity, reason: rule.reason });
      }
    }
  }
  return hits;
}

const ROWS: Contraindication[] = [
  {
    tag: 'lower_back_disc',
    forbidden_movement_patterns: ['spinal_flexion', 'loaded_spinal_flexion', 'hinge_heavy'],
    forbidden_exercise_name_substrings: ['good morning', 'jefferson curl', 'sit-up', 'sit up', 'crunch', 'russian twist'],
    pattern_rules: [
      // HARD BLOCK: any loaded spinal flexion or rotation — the herniation mechanism (Callaghan & McGill 2001).
      { severity: 'BLOCK',
        when: { spine_position: ['flexion_required', 'rotation_under_load'] },
        reason: 'Spinal flexion/rotation under load contraindicated — disc herniation mechanism (McGill).' },
      // HARD BLOCK: loaded distal hip flexion pulls pelvis into flexion.
      { severity: 'BLOCK',
        when: { refined_pattern_in: ['loaded_hip_flexion_distal'] },
        reason: 'Hanging leg raise posteriorly tilts pelvis = lumbar flexion under load.' },
      { severity: 'BLOCK',
        when: { refined_pattern_in: ['back_extension_full'] },
        reason: 'Full-ROM Roman chair cycles end-range flexion — Callaghan/McGill herniation pattern.' },
      // CAUTION: axial hinges (any deadlift variant) — flexion-likely under load.
      { severity: 'CAUTION',
        when: { spine_position: ['flexion_likely_under_load'], load_vector: ['axial'] },
        reason: 'Loaded hip-hinge risks spinal flexion under load — use trap-bar or hip-thrust substitute.' },
      // CAUTION: barbell back squat (butt-wink risk).
      { severity: 'CAUTION',
        when: { refined_pattern_matches: 'axial_squat' },
        reason: 'Axial-loaded squat — risk of butt-wink at depth; prefer front/goblet squat.' },
      // CAUTION: unsupported bent-over row.
      { severity: 'CAUTION',
        when: { refined_pattern_in: ['horizontal_pull_unsupported'] },
        reason: 'Sustained loaded flexion posture — prefer chest-supported or cable row.' },
    ],
    notes: 'McGill: disc pathology contraindicates repeated loaded flexion and rotation. Axial load + flexion combined is the mechanism.',
  },
  {
    tag: 'lower_back_general',
    forbidden_movement_patterns: ['loaded_spinal_flexion'],
    forbidden_exercise_name_substrings: ['good morning', 'jefferson curl'],
    pattern_rules: [
      { severity: 'BLOCK',
        when: { spine_position: ['flexion_required'] },
        reason: 'Loaded spinal flexion contraindicated for general low-back pain.' },
      { severity: 'CAUTION',
        when: { refined_pattern_in: ['horizontal_pull_unsupported'] },
        reason: 'Prefer chest-supported rowing to reduce lumbar load.' },
    ],
  },
  {
    tag: 'shoulder_impingement',
    forbidden_movement_patterns: ['overhead_press_barbell', 'upright_row'],
    forbidden_exercise_name_substrings: ['upright row', 'behind the neck', 'behind-the-neck'],
    pattern_rules: [
      // HARD BLOCKS — provocative positions per Neer / Hawkins-Kennedy tests.
      { severity: 'BLOCK',
        when: { load_vector: ['behind_neck'] },
        reason: 'Behind-the-neck position = maximal abduction + ER under load (hard contraindication).' },
      { severity: 'BLOCK',
        when: { refined_pattern_in: ['upright_row'] },
        reason: 'Upright row = forced internal rotation + abduction (Kolber et al.).' },
      { severity: 'BLOCK',
        when: { refined_pattern_in: ['vertical_push_through_ir', 'flexion_through_painful_arc'] },
        reason: 'Drives humerus through Hawkins-Kennedy impingement arc under load.' },
      { severity: 'BLOCK',
        when: { refined_pattern_in: ['dip_deep'] },
        reason: 'Deep bar dips stress anterior capsule under full body weight.' },
      // CAUTIONS — modifiable with substitution or ROM/grip change.
      { severity: 'CAUTION',
        when: { refined_pattern_in: ['vertical_push_bar'] },
        reason: 'Barbell OHP forces fixed bar path; prefer DB neutral grip or landmine press.' },
      { severity: 'CAUTION',
        when: { refined_pattern_in: ['horizontal_push_wide', 'incline_push'] },
        reason: 'Wide/incline bench increases humeral abduction and anterior capsule stress.' },
      { severity: 'CAUTION',
        when: { refined_pattern_in: ['abduction_full_rom'] },
        reason: 'Lateral raise above 60° enters impingement arc; cap ROM or use scaption plane.' },
      { severity: 'CAUTION',
        when: { refined_pattern_in: ['vertical_pull'], grip: ['pronated'] },
        reason: 'Pronated-grip pull-up = end-range abduction in IR; prefer neutral or supinated grip.' },
    ],
    notes: 'Kibler/Cools: subacromial narrowing driven by humeral elevation + IR + end-range abduction under load.',
  },
  {
    tag: 'shoulder_general',
    forbidden_movement_patterns: ['upright_row'],
    forbidden_exercise_name_substrings: ['upright row', 'behind the neck'],
    pattern_rules: [
      { severity: 'BLOCK',
        when: { refined_pattern_in: ['upright_row'] },
        reason: 'Upright row is universally aggravating for shoulder pain.' },
      { severity: 'BLOCK',
        when: { load_vector: ['behind_neck'] },
        reason: 'Behind-the-neck positions aggravate general shoulder pain.' },
    ],
  },
  {
    tag: 'knee_pain',
    forbidden_movement_patterns: ['deep_squat_high_load', 'plyometric'],
    forbidden_exercise_name_substrings: ['jump squat', 'box jump', 'pistol squat'],
    pattern_rules: [
      { severity: 'BLOCK',
        when: { refined_pattern_in: ['plyometric_knee'] },
        reason: 'Plyometric knee loading aggravates knee pain.' },
      { severity: 'CAUTION',
        when: { refined_pattern_in: ['deep_knee_flexion', 'deep_knee_flexion_unilateral'] },
        reason: 'Deep-knee-flexion patterns can aggravate patellofemoral pain.' },
    ],
  },
  {
    tag: 'knee_meniscus',
    forbidden_movement_patterns: ['deep_squat_high_load', 'plyometric', 'deep_knee_flexion'],
    forbidden_exercise_name_substrings: ['jump squat', 'box jump', 'pistol squat', 'sissy squat'],
    pattern_rules: [
      { severity: 'BLOCK',
        when: { refined_pattern_in: ['plyometric_knee', 'deep_knee_flexion', 'deep_knee_flexion_unilateral'] },
        reason: 'Meniscus pathology contraindicates plyometric + deep-knee-flexion patterns.' },
    ],
  },
  {
    tag: 'hip_impingement',
    forbidden_movement_patterns: ['deep_hip_flexion'],
    forbidden_exercise_name_substrings: ['deep squat', 'atg squat'],
    pattern_rules: [
      { severity: 'BLOCK',
        when: { refined_pattern_in: ['deep_hip_flexion'] },
        reason: 'End-range hip flexion provokes FAI impingement.' },
    ],
  },
  {
    tag: 'hip_general',
    forbidden_movement_patterns: [],
    forbidden_exercise_name_substrings: [],
    pattern_rules: [],
  },
  {
    tag: 'elbow_tendinopathy',
    forbidden_movement_patterns: ['heavy_elbow_flexion_supinated'],
    forbidden_exercise_name_substrings: ['barbell curl', 'preacher curl'],
    pattern_rules: [],
  },
  {
    tag: 'wrist_pain',
    forbidden_movement_patterns: ['weighted_wrist_extension'],
    forbidden_exercise_name_substrings: ['barbell front squat'],
    pattern_rules: [],
  },
  {
    tag: 'neck_general',
    forbidden_movement_patterns: ['loaded_neck_flexion'],
    forbidden_exercise_name_substrings: ['weighted crunch', 'neck harness'],
    pattern_rules: [
      { severity: 'BLOCK',
        when: { refined_pattern_in: ['loaded_spinal_flexion'] },
        reason: 'Loaded cervical/upper-spine flexion aggravates neck pain.' },
    ],
  },
];

export function contraindicationFor(tag: InjuryTag): Contraindication | undefined {
  return ROWS.find((r) => r.tag === tag);
}

export const CONTRAINDICATIONS = ROWS;
