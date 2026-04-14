// Step 6: compute nutrition macros from profile.
// Pure function — Mifflin-St Jeor BMR × activity factor → TDEE → goal-adjusted kcal → macros.

import type { NormalizedProfile, Goal } from '../../_shared/rubric/types.ts';

export interface Macros {
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
}

function bmrMifflin(profile: NormalizedProfile): number {
  const { weight_kg, height_cm, age, gender } = profile;
  return gender === 'male'
    ? 10 * weight_kg + 6.25 * height_cm - 5 * age + 5
    : 10 * weight_kg + 6.25 * height_cm - 5 * age - 161;
}

// Default activity factor = moderate (no sessions field on NormalizedProfile).
function activityFactor(_profile: NormalizedProfile): number {
  return 1.55;
}

function goalKcalFactor(goal: Goal): number {
  switch (goal) {
    case 'lose_fat': return 0.80;
    case 'build_muscle': return 1.10;
    case 'athletic_performance': return 1.05;
    case 'build_strength': return 1.05;
    default: return 1.00;
  }
}

export function computeNutrition(profile: NormalizedProfile): Macros {
  const bmr = bmrMifflin(profile);
  const tdee = bmr * activityFactor(profile);
  const kcal = Math.round(tdee * goalKcalFactor(profile.primary_goal));

  // Protein: 1.8 g/kg baseline, clamped to [1.6, 2.2].
  const proteinPerKg = Math.max(1.6, Math.min(2.2, 1.8));
  const protein_g = Math.round(profile.weight_kg * proteinPerKg);

  // Fat: 25% of kcal from fat, at 9 kcal/g.
  const fat_g = Math.round((kcal * 0.25) / 9);

  // Carbs: remainder / 4.
  const carb_g = Math.max(0, Math.round((kcal - protein_g * 4 - fat_g * 9) / 4));

  return { kcal, protein_g, carb_g, fat_g };
}
