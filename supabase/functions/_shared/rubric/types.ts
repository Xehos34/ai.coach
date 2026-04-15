// Rubric types — shared between eval harness (Node/Deno scripts) and Edge Function runtime.
// Pure types + small helpers, no I/O.

export type Severity = 'BLOCK' | 'FLAG';
export type Concern = 'none' | 'minor' | 'major';

// Canonical muscle vocabulary (matches exercises.muscle_group_primary values).
export type Muscle =
  | 'chest' | 'back' | 'lats' | 'upper_back' | 'traps'
  | 'quads' | 'hamstrings' | 'glutes' | 'calves'
  | 'shoulders' | 'side_delts' | 'rear_delts'
  | 'biceps' | 'triceps' | 'forearms'
  | 'core' | 'abs' | 'lower_back';

export type Goal =
  | 'build_muscle' | 'lose_fat' | 'build_strength'
  | 'build_stamina' | 'relieve_pain' | 'athletic_performance'
  | 'general_health';

export type Experience = 'beginner' | 'intermediate' | 'advanced' | 'unsure';

export type ExerciseCategory = 'compound_primary' | 'compound_secondary' | 'isolation';

// Contraindication tags — see supabase/functions/_shared/tables/injury-tags.ts.
// Vocabulary is closed; Step 2 maps free-text onto these.
export type InjuryTag =
  | 'lower_back_disc' | 'lower_back_general'
  | 'shoulder_impingement' | 'shoulder_general'
  | 'knee_pain' | 'knee_meniscus'
  | 'hip_impingement' | 'hip_general'
  | 'elbow_tendinopathy' | 'wrist_pain' | 'neck_general';

// The profile a program is generated for — post-interpretation shape (Step 2 output
// merged with the deterministic parts of onboarding). Anything the rubric needs.
export interface NormalizedProfile {
  user_id: string;
  age: number;
  gender: 'male' | 'female';
  weight_kg: number;
  height_cm: number;
  experience: Experience;
  primary_goal: Goal;
  secondary_goals: Goal[];           // ordered, primary excluded
  training_frequency: number;         // days/week
  session_duration: number;           // minutes
  equipment_access: string[];         // canonical slugs from exercises.equipment_required
  injury_tags: InjuryTag[];           // Step 2 output, controlled vocab
  exercise_preferences: string[];     // exercise names user likes
  exercise_dislikes: string[];        // exercise names to avoid
  // Nutrition — computed deterministically pre-LLM.
  tdee: number;
  target_calories: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
}

// Program shape the rubric validates. Flat enough that gates can iterate without
// traversing deeply-nested mesocycle objects; Step 5 (scaffolding) emits this shape.
export interface ProgramExercise {
  exercise_id: string;                // uuid from exercises table
  exercise_name: string;              // denormalized for debuggability
  muscle_primary: Muscle;
  muscle_secondary: Muscle[];
  equipment_required: string[];
  category: ExerciseCategory;
  movement_pattern: string;           // e.g. 'horizontal_push', 'hinge', 'knee_dominant'
  sets: number;
  reps_low: number;
  reps_high: number;
  rir: number;                        // reps in reserve
  rest_sec: number;
  tempo?: string;                     // optional, '2010' style
}

export interface ProgramSession {
  week_number: number;
  session_number: number;
  day_of_week?: number;               // 1..7, optional
  estimated_duration_min: number;
  exercises: ProgramExercise[];
}

export interface ProgramWeek {
  week_number: number;
  is_deload: boolean;
  sessions: ProgramSession[];
}

export interface GeneratedProgram {
  program_name: string;
  primary_goal: Goal;
  mesocycle_weeks: number;
  split_name: string;                 // e.g. 'UL4', 'PPL6', 'FB3'
  periodization_model: 'linear' | 'dup' | 'block';
  weeks: ProgramWeek[];
  // Optional narrative — only populated post-validation (Step 7).
  summary?: string;
  coaching_notes_by_exercise_id?: Record<string, string[]>;
}

// --- Rubric result types -----------------------------------------------------

export interface Violation {
  gate_id: string;                    // e.g. 'G03'
  severity: Severity;
  message: string;                    // human-readable
  locus?: string;                     // JSON pointer to failing region, e.g. '/weeks/0/sessions/1'
  data?: Record<string, unknown>;     // gate-specific numeric context (observed vs expected)
  suggested_step?: 2 | 3 | 4 | 5 | 6 | 7; // which pipeline step to re-run to fix
}

export interface GateResult {
  gate_id: string;
  passed: boolean;
  violations: Violation[];
}

export interface Gate {
  id: string;                         // 'G01'..'G14'
  name: string;                       // short label
  severity: Severity;                 // default severity of violations this gate emits
  check: (program: GeneratedProgram, profile: NormalizedProfile) => GateResult;
}

// --- Judge types (LLM-as-judge) ---------------------------------------------

export interface JudgedCheck {
  concern: Concern;
  rationale: string;
}

export interface JudgeResult {
  J1_exercise_selection: JudgedCheck;
  J2_progression_coherence: JudgedCheck;
  J3_narrative_quality: JudgedCheck;
  J4_injury_acknowledgment: JudgedCheck;
  overall_concerns: string[];
  specific_edits: Array<{
    step_to_rerun: 2 | 3 | 4 | 5 | 7;
    reason: string;
    constraint: string;
  }>;
}

// --- Top-level eval report --------------------------------------------------

export type ShipRecommendation = 'ship' | 'regenerate' | 'refuse_and_ask';

export interface EvalReport {
  program_name: string;
  hard_gates_passed: number;
  hard_gates_total: number;
  block_violations: Violation[];
  flag_violations: Violation[];
  judge?: JudgeResult;
  recommendation: ShipRecommendation;
  caveats: string[];
  // Telemetry
  rubric_ms: number;
  judge_ms?: number;
  judge_cost_usd?: number;
}

// --- Small helpers ----------------------------------------------------------

export function collectAllExercises(p: GeneratedProgram): ProgramExercise[] {
  const out: ProgramExercise[] = [];
  for (const w of p.weeks) for (const s of w.sessions) for (const ex of s.exercises) out.push(ex);
  return out;
}

export function weeklyExercisesFor(p: GeneratedProgram, weekNumber: number): ProgramExercise[] {
  const w = p.weeks.find((x) => x.week_number === weekNumber);
  if (!w) return [];
  return w.sessions.flatMap((s) => s.exercises);
}

export function isHypertrophyGoal(g: Goal): boolean {
  return g === 'build_muscle';
}
