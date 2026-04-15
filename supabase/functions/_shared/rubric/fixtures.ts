// Test fixtures for rubric gates. Builds a minimal passing program + profile
// that every gate should green. Per-gate tests mutate clones to produce failures.

import type {
  GeneratedProgram, NormalizedProfile, ProgramExercise, ProgramSession, ProgramWeek,
} from './types.ts';

export function makeProfile(overrides: Partial<NormalizedProfile> = {}): NormalizedProfile {
  return {
    user_id: 'test-user',
    age: 35,
    gender: 'male',
    weight_kg: 75,
    height_cm: 175,
    experience: 'intermediate',
    primary_goal: 'build_muscle',
    secondary_goals: [],
    training_frequency: 4,
    session_duration: 60,
    equipment_access: ['barbell', 'dumbbells', 'cable_machine', 'bench', 'pull_up_bar', 'bodyweight'],
    injury_tags: [],
    exercise_preferences: [],
    exercise_dislikes: [],
    tdee: 2500,
    target_calories: 2700,
    protein_g: 150,         // 2.0 g/kg
    fat_g: 75,              // 1.0 g/kg
    carbs_g: 338,           // balances to ~2727 kcal
    ...overrides,
  };
}

export function makeExercise(overrides: Partial<ProgramExercise> = {}): ProgramExercise {
  return {
    exercise_id: 'bench-press',
    exercise_name: 'Barbell Bench Press',
    muscle_primary: 'chest',
    muscle_secondary: ['triceps', 'shoulders'],
    equipment_required: ['barbell', 'bench'],
    category: 'compound_primary',
    movement_pattern: 'horizontal_push',
    sets: 4,
    reps_low: 6,
    reps_high: 10,
    rir: 2,
    rest_sec: 180,
    ...overrides,
  };
}

// 4 sessions × exercises hitting each trained muscle ≥2×/wk above MEV.
// Intermediate landmarks drive these set counts (chest 8+, back 10+, quads 8+, etc.).
function buildBaseSessions(): ProgramSession[] {
  return [
    { week_number: 1, session_number: 1, estimated_duration_min: 55, exercises: [
      makeExercise({ exercise_id: 'bench', exercise_name: 'Bench Press', muscle_primary: 'chest', sets: 5 }),
      makeExercise({ exercise_id: 'row', exercise_name: 'Barbell Row', muscle_primary: 'back', muscle_secondary: ['biceps', 'upper_back'], movement_pattern: 'horizontal_pull', sets: 5, reps_low: 6, reps_high: 10, rest_sec: 180 }),
      makeExercise({ exercise_id: 'ohp-db', exercise_name: 'DB Shoulder Press', muscle_primary: 'shoulders', muscle_secondary: ['triceps', 'side_delts'], movement_pattern: 'vertical_push', equipment_required: ['dumbbells', 'bench'], sets: 4, reps_low: 8, reps_high: 12, rest_sec: 120, category: 'compound_secondary' }),
      makeExercise({ exercise_id: 'curl', exercise_name: 'DB Curl', muscle_primary: 'biceps', muscle_secondary: [], movement_pattern: 'elbow_flexion', equipment_required: ['dumbbells'], sets: 3, reps_low: 10, reps_high: 15, rest_sec: 75, category: 'isolation' }),
    ] },
    { week_number: 1, session_number: 2, estimated_duration_min: 55, exercises: [
      makeExercise({ exercise_id: 'squat', exercise_name: 'Back Squat', muscle_primary: 'quads', muscle_secondary: ['glutes'], movement_pattern: 'knee_dominant', equipment_required: ['barbell'], sets: 5, reps_low: 6, reps_high: 10, rest_sec: 180 }),
      makeExercise({ exercise_id: 'rdl', exercise_name: 'Romanian Deadlift', muscle_primary: 'hamstrings', muscle_secondary: ['glutes'], movement_pattern: 'hinge', equipment_required: ['barbell'], sets: 4, reps_low: 8, reps_high: 12, rest_sec: 180, category: 'compound_secondary' }),
      makeExercise({ exercise_id: 'leg-curl', exercise_name: 'Leg Curl', muscle_primary: 'hamstrings', muscle_secondary: [], movement_pattern: 'knee_flexion', equipment_required: ['cable_machine'], sets: 4, reps_low: 10, reps_high: 15, rest_sec: 75, category: 'isolation' }),
      makeExercise({ exercise_id: 'calf', exercise_name: 'Calf Raise', muscle_primary: 'calves', muscle_secondary: [], movement_pattern: 'ankle_extension', equipment_required: ['bodyweight'], sets: 4, reps_low: 10, reps_high: 15, rest_sec: 60, category: 'isolation' }),
    ] },
    { week_number: 1, session_number: 3, estimated_duration_min: 55, exercises: [
      makeExercise({ exercise_id: 'incline-bench', exercise_name: 'Incline Bench', muscle_primary: 'chest', muscle_secondary: ['shoulders', 'triceps'], movement_pattern: 'horizontal_push', sets: 5, reps_low: 8, reps_high: 12, rest_sec: 150, category: 'compound_secondary' }),
      makeExercise({ exercise_id: 'pullup', exercise_name: 'Pull-Up', muscle_primary: 'back', muscle_secondary: ['biceps', 'lats', 'rear_delts'], movement_pattern: 'vertical_pull', equipment_required: ['pull_up_bar'], sets: 5, reps_low: 6, reps_high: 10, rest_sec: 180 }),
      makeExercise({ exercise_id: 'lat-raise', exercise_name: 'Lateral Raise', muscle_primary: 'side_delts', muscle_secondary: ['shoulders'], movement_pattern: 'shoulder_abduction', equipment_required: ['dumbbells'], sets: 6, reps_low: 12, reps_high: 15, rest_sec: 60, category: 'isolation' }),
      makeExercise({ exercise_id: 'tri-push', exercise_name: 'Tricep Pushdown', muscle_primary: 'triceps', muscle_secondary: [], movement_pattern: 'elbow_extension', equipment_required: ['cable_machine'], sets: 4, reps_low: 10, reps_high: 15, rest_sec: 60, category: 'isolation' }),
    ] },
    { week_number: 1, session_number: 4, estimated_duration_min: 55, exercises: [
      makeExercise({ exercise_id: 'front-squat', exercise_name: 'Front Squat', muscle_primary: 'quads', muscle_secondary: ['glutes', 'core'], movement_pattern: 'knee_dominant', equipment_required: ['barbell'], sets: 4, reps_low: 6, reps_high: 10, rest_sec: 180, category: 'compound_secondary' }),
      makeExercise({ exercise_id: 'hip-thrust', exercise_name: 'Hip Thrust', muscle_primary: 'glutes', muscle_secondary: ['hamstrings'], movement_pattern: 'hip_extension', equipment_required: ['barbell', 'bench'], sets: 4, reps_low: 8, reps_high: 12, rest_sec: 120, category: 'compound_secondary' }),
      makeExercise({ exercise_id: 'calf2', exercise_name: 'Seated Calf', muscle_primary: 'calves', muscle_secondary: [], movement_pattern: 'ankle_extension', equipment_required: ['dumbbells'], sets: 4, reps_low: 10, reps_high: 15, rest_sec: 60, category: 'isolation' }),
      makeExercise({ exercise_id: 'face-pull', exercise_name: 'Face Pull', muscle_primary: 'rear_delts', muscle_secondary: ['upper_back'], movement_pattern: 'horizontal_pull', equipment_required: ['cable_machine'], sets: 6, reps_low: 12, reps_high: 15, rest_sec: 60, category: 'isolation' }),
    ] },
  ];
}

function cloneSessionForWeek(s: ProgramSession, weekNum: number): ProgramSession {
  return {
    ...s,
    week_number: weekNum,
    exercises: s.exercises.map((e) => ({ ...e, muscle_secondary: [...e.muscle_secondary], equipment_required: [...e.equipment_required] })),
  };
}

export function makeProgram(overrides: Partial<GeneratedProgram> = {}): GeneratedProgram {
  const base = buildBaseSessions();
  const weeks: ProgramWeek[] = [];
  for (let wk = 1; wk <= 6; wk++) {
    const sessions = base.map((s) => cloneSessionForWeek(s, wk));
    const is_deload = wk === 5;
    if (is_deload) {
      for (const s of sessions) for (const e of s.exercises) { e.sets = Math.max(1, Math.ceil(e.sets * 0.5)); }
    } else if (wk > 1) {
      // progressive overload: +1 rep at the top of the range across all non-deload weeks
      const bump = wk === 6 ? 4 : wk - 1;  // resume progression post-deload
      for (const s of sessions) for (const e of s.exercises) e.reps_high = e.reps_high + bump;
    }
    weeks.push({ week_number: wk, is_deload, sessions });
  }
  return {
    program_name: 'Test Program',
    primary_goal: 'build_muscle',
    mesocycle_weeks: weeks.length,
    split_name: 'UL4',
    periodization_model: 'linear',
    weeks,
    ...overrides,
  };
}

export function clone<T>(o: T): T {
  return JSON.parse(JSON.stringify(o));
}
