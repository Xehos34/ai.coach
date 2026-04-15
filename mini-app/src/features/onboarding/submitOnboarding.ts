import { supabase } from '@/lib/supabase';

export interface OnboardingAnswers {
  // Step 1: About you (required)
  age: number;
  gender: 'male' | 'female';
  height_cm: number;
  weight_kg: number;

  // Step 2: Goals (required, multi-select, ordered by priority)
  // Values: 'build_muscle' | 'lose_fat' | 'build_strength' | 'build_stamina'
  //       | 'relieve_pain' | 'athletic_performance' | 'general_health'
  goals: string[];

  // Step 3: Body targets (optional)
  target_weight_kg?: number;
  motivation_notes?: string;

  // Step 4: Training history (required level, skippable notes)
  training_experience: 'beginner' | 'intermediate' | 'advanced' | 'unsure';
  training_history_notes?: string;

  // Step 5: Pain / injuries / limitations (optional)
  injuries: string[];
  limitations_notes?: string;

  // Step 6: Schedule & equipment (required)
  training_frequency: number;
  session_duration: number;
  equipment_access: string[];
  training_location?: string;

  // Step 7: Lifestyle (all skippable)
  sleep_hours?: number;
  stress_level?: 'low' | 'moderate' | 'high' | 'very_high';
  daily_steps?: number;
  occupation_activity?: 'sedentary' | 'light' | 'moderate' | 'active';
  exercise_preferences: string[];
  exercise_dislikes: string[];
}

const GENERATE_PROGRAM_WEBHOOK_URL =
  import.meta.env.VITE_GENERATE_PROGRAM_WEBHOOK_URL ||
  'https://n8n.erasmus.casa/webhook/generate-program';

/**
 * Mifflin-St Jeor BMR (kcal/day)
 */
function calcBmr(weightKg: number, heightCm: number, age: number, gender: 'male' | 'female'): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return gender === 'male' ? base + 5 : base - 161;
}

/**
 * Activity multiplier — factors in both training frequency AND occupation activity.
 * Occupation dominates for low-training users; conservative overall since the generator refines.
 */
function activityMultiplier(
  daysPerWeek: number,
  occupation?: OnboardingAnswers['occupation_activity'],
): number {
  const occBase =
    occupation === 'active' ? 1.55 : occupation === 'moderate' ? 1.45 : occupation === 'light' ? 1.375 : 1.3;
  const trainingBump = daysPerWeek <= 2 ? 0.05 : daysPerWeek <= 4 ? 0.15 : 0.25;
  return Math.min(occBase + trainingBump, 1.9);
}

/**
 * Derive a primary goal from the ordered goals array for schema compatibility.
 * The full goals list is persisted in secondary_goals (which we overload to hold ALL goals in order).
 */
function derivePrimaryGoal(goals: string[]): string {
  if (!goals || goals.length === 0) return 'general_health';
  // Schema's primary_goal column is free-form varchar(50); use the first.
  return goals[0];
}

function calcMacros(
  tdee: number,
  goals: string[],
  weightKg: number,
): { target_calories: number; protein_g: number; fat_g: number; carbs_g: number } {
  // Goal-driven calorie adjustment — fat loss dominates if present
  let calorieAdjustment = 0;
  if (goals.includes('lose_fat')) calorieAdjustment = -500;
  else if (goals.includes('build_muscle') && !goals.includes('lose_fat')) calorieAdjustment = 250;
  else if (goals.includes('build_strength')) calorieAdjustment = 150;

  const target_calories = Math.round(tdee + calorieAdjustment);
  // Protein: 2.2g/kg for muscle/strength goals, 2.0g/kg otherwise
  const proteinPerKg =
    goals.includes('build_muscle') || goals.includes('build_strength') || goals.includes('lose_fat') ? 2.2 : 1.8;
  const protein_g = Math.round(weightKg * proteinPerKg);
  const fat_g = Math.round((target_calories * 0.25) / 9);
  const carbs_g = Math.max(0, Math.round((target_calories - protein_g * 4 - fat_g * 9) / 4));
  return { target_calories, protein_g, fat_g, carbs_g };
}

export async function submitOnboarding(userId: string, answers: OnboardingAnswers): Promise<void> {
  const bmr = Math.round(calcBmr(answers.weight_kg, answers.height_cm, answers.age, answers.gender));
  const tdee = Math.round(
    bmr * activityMultiplier(answers.training_frequency, answers.occupation_activity),
  );
  const macros = calcMacros(tdee, answers.goals, answers.weight_kg);

  const primary_goal = derivePrimaryGoal(answers.goals);
  // Store the full ordered goal list in secondary_goals (primary is answers.goals[0]).
  // Downstream generator reads the whole array.
  const secondary_goals = answers.goals.slice(1);

  // Merge motivation + training history + limitations notes into motivation_notes field
  // (single free-text column in schema) with clear prefixes for the LLM.
  const notesParts: string[] = [];
  if (answers.motivation_notes?.trim()) notesParts.push(`MOTIVATION: ${answers.motivation_notes.trim()}`);
  if (answers.training_history_notes?.trim())
    notesParts.push(`HISTORY: ${answers.training_history_notes.trim()}`);
  if (answers.limitations_notes?.trim())
    notesParts.push(`LIMITATIONS: ${answers.limitations_notes.trim()}`);
  const motivation_notes = notesParts.length > 0 ? notesParts.join('\n\n') : null;

  const profilePayload: Record<string, unknown> = {
    user_id: userId,
    age: answers.age,
    gender: answers.gender,
    height_cm: answers.height_cm,
    weight_kg: answers.weight_kg,
    primary_goal,
    secondary_goals,
    training_experience: answers.training_experience,
    training_frequency: answers.training_frequency,
    session_duration: answers.session_duration,
    equipment_access: answers.equipment_access,
    injuries: answers.injuries,
    exercise_preferences: answers.exercise_preferences,
    exercise_dislikes: answers.exercise_dislikes,
    bmr,
    tdee,
    ...macros,
  };

  // Optional fields — only set if provided (let defaults/NULLs stand otherwise)
  if (answers.target_weight_kg !== undefined) profilePayload.target_weight_kg = answers.target_weight_kg;
  if (motivation_notes) profilePayload.motivation_notes = motivation_notes;
  if (answers.training_location) profilePayload.training_location = answers.training_location;
  if (answers.sleep_hours !== undefined) profilePayload.sleep_hours = answers.sleep_hours;
  if (answers.stress_level) profilePayload.stress_level = answers.stress_level;
  if (answers.daily_steps !== undefined) profilePayload.daily_steps = answers.daily_steps;
  if (answers.occupation_activity) profilePayload.occupation_activity = answers.occupation_activity;

  // 1. Upsert user_profiles
  const { error: profileErr } = await supabase
    .from('user_profiles')
    .upsert(profilePayload, { onConflict: 'user_id' });
  if (profileErr) throw new Error(`Failed to save profile: ${profileErr.message}`);

  // 2. Flip users.onboarding_completed
  const { error: userErr } = await supabase
    .from('users')
    .update({ onboarding_completed: true, onboarding_step: 'completed' })
    .eq('id', userId);
  if (userErr) throw new Error(`Failed to mark onboarding complete: ${userErr.message}`);

  // 3. Insert placeholder workout_programs row with status='generating'.
  // The generator will UPDATE this row when done.
  const today = new Date().toISOString().slice(0, 10);
  const { error: progErr } = await supabase.from('workout_programs').insert({
    user_id: userId,
    program_name: 'Generating…',
    program_type: 'strength_hypertrophy',
    phase: 'hypertrophy',
    start_date: today,
    weeks_duration: 8,
    current_week: 1,
    frequency: answers.training_frequency,
    split_structure: {},
    status: 'generating',
  });
  if (progErr) throw new Error(`Failed to create program placeholder: ${progErr.message}`);

  // 4. Fire-and-forget webhook to n8n program generator.
  // Webhook errors aren't fatal — the row exists in 'generating' state and can be retried.
  try {
    await fetch(GENERATE_PROGRAM_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
  } catch (e) {
    console.warn('Generator webhook failed (non-fatal):', e);
  }
}
