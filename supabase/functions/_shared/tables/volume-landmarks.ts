// Weekly volume landmarks (sets/muscle/week).
// MEV = minimum effective volume, MAV = max adaptive, MRV = max recoverable.
// Sources: Israetel RP volume landmarks + Schoenfeld 2017 dose-response meta.
// Expert-consensus, not RCT — flagged low_confidence where evidence is weakest.

import type { Muscle, Experience } from '../rubric/types.ts';

export interface VolumeLandmark {
  muscle: Muscle;
  experience: Experience;
  mev: number;
  mav: number;
  mrv: number;
  low_confidence?: boolean;
}

// 'unsure' maps to beginner bounds at runtime.
const ROWS: VolumeLandmark[] = [
  // Chest — RP published MEV 10 for intermediate; bumped from 8 per 2024 research review.
  { muscle: 'chest', experience: 'beginner',     mev: 7,  mav: 12, mrv: 16 },
  { muscle: 'chest', experience: 'intermediate', mev: 10, mav: 16, mrv: 22 },
  { muscle: 'chest', experience: 'advanced',     mev: 11, mav: 18, mrv: 24 },
  // Back (lats + upper_back collapsed)
  { muscle: 'back', experience: 'beginner',     mev: 8,  mav: 14, mrv: 20 },
  { muscle: 'back', experience: 'intermediate', mev: 10, mav: 18, mrv: 25 },
  { muscle: 'back', experience: 'advanced',     mev: 12, mav: 22, mrv: 30 },
  { muscle: 'lats', experience: 'beginner',     mev: 6,  mav: 12, mrv: 16, low_confidence: true },
  { muscle: 'lats', experience: 'intermediate', mev: 8,  mav: 14, mrv: 20, low_confidence: true },
  { muscle: 'lats', experience: 'advanced',     mev: 10, mav: 18, mrv: 24, low_confidence: true },
  { muscle: 'upper_back', experience: 'beginner',     mev: 6,  mav: 12, mrv: 18, low_confidence: true },
  { muscle: 'upper_back', experience: 'intermediate', mev: 8,  mav: 14, mrv: 22, low_confidence: true },
  { muscle: 'upper_back', experience: 'advanced',     mev: 10, mav: 18, mrv: 25, low_confidence: true },
  { muscle: 'traps', experience: 'beginner',     mev: 2, mav: 8,  mrv: 12, low_confidence: true },
  { muscle: 'traps', experience: 'intermediate', mev: 4, mav: 10, mrv: 16, low_confidence: true },
  { muscle: 'traps', experience: 'advanced',     mev: 6, mav: 12, mrv: 20, low_confidence: true },
  // Legs
  { muscle: 'quads', experience: 'beginner',     mev: 6,  mav: 12, mrv: 18 },
  { muscle: 'quads', experience: 'intermediate', mev: 8,  mav: 16, mrv: 22 },
  { muscle: 'quads', experience: 'advanced',     mev: 10, mav: 18, mrv: 25 },
  { muscle: 'hamstrings', experience: 'beginner',     mev: 4, mav: 10, mrv: 16 },
  { muscle: 'hamstrings', experience: 'intermediate', mev: 6, mav: 14, mrv: 20 },
  { muscle: 'hamstrings', experience: 'advanced',     mev: 8, mav: 16, mrv: 22 },
  { muscle: 'glutes', experience: 'beginner',     mev: 4, mav: 10, mrv: 16 },
  { muscle: 'glutes', experience: 'intermediate', mev: 6, mav: 14, mrv: 20 },
  { muscle: 'glutes', experience: 'advanced',     mev: 8, mav: 16, mrv: 22 },
  { muscle: 'calves', experience: 'beginner',     mev: 6,  mav: 12, mrv: 16, low_confidence: true },
  { muscle: 'calves', experience: 'intermediate', mev: 8,  mav: 16, mrv: 22, low_confidence: true },
  { muscle: 'calves', experience: 'advanced',     mev: 10, mav: 18, mrv: 25, low_confidence: true },
  // Shoulders
  { muscle: 'shoulders', experience: 'beginner',     mev: 6,  mav: 12, mrv: 18 },
  { muscle: 'shoulders', experience: 'intermediate', mev: 8,  mav: 16, mrv: 22 },
  { muscle: 'shoulders', experience: 'advanced',     mev: 10, mav: 18, mrv: 26 },
  // Side delts — RP publishes MRV 22–26 for intermediate; bumped ceiling from 20 to 24.
  { muscle: 'side_delts', experience: 'beginner',     mev: 4, mav: 12, mrv: 18, low_confidence: true },
  { muscle: 'side_delts', experience: 'intermediate', mev: 8, mav: 16, mrv: 24, low_confidence: true },
  { muscle: 'side_delts', experience: 'advanced',     mev: 8, mav: 20, mrv: 26, low_confidence: true },
  { muscle: 'rear_delts', experience: 'beginner',     mev: 4, mav: 10, mrv: 14, low_confidence: true },
  { muscle: 'rear_delts', experience: 'intermediate', mev: 6, mav: 12, mrv: 18, low_confidence: true },
  { muscle: 'rear_delts', experience: 'advanced',     mev: 8, mav: 16, mrv: 22, low_confidence: true },
  // Arms
  { muscle: 'biceps', experience: 'beginner',     mev: 4, mav: 10, mrv: 14 },
  { muscle: 'biceps', experience: 'intermediate', mev: 6, mav: 14, mrv: 20 },
  { muscle: 'biceps', experience: 'advanced',     mev: 8, mav: 16, mrv: 24 },
  { muscle: 'triceps', experience: 'beginner',     mev: 4, mav: 10, mrv: 14 },
  { muscle: 'triceps', experience: 'intermediate', mev: 6, mav: 14, mrv: 20 },
  { muscle: 'triceps', experience: 'advanced',     mev: 8, mav: 16, mrv: 22 },
  { muscle: 'forearms', experience: 'beginner',     mev: 0, mav: 4, mrv: 8,  low_confidence: true },
  { muscle: 'forearms', experience: 'intermediate', mev: 2, mav: 6, mrv: 10, low_confidence: true },
  { muscle: 'forearms', experience: 'advanced',     mev: 4, mav: 8, mrv: 14, low_confidence: true },
  // Core
  { muscle: 'core', experience: 'beginner',     mev: 4, mav: 10, mrv: 16 },
  { muscle: 'core', experience: 'intermediate', mev: 6, mav: 14, mrv: 20 },
  { muscle: 'core', experience: 'advanced',     mev: 8, mav: 16, mrv: 25 },
  { muscle: 'abs', experience: 'beginner',     mev: 0, mav: 8,  mrv: 16, low_confidence: true },
  { muscle: 'abs', experience: 'intermediate', mev: 4, mav: 12, mrv: 20, low_confidence: true },
  { muscle: 'abs', experience: 'advanced',     mev: 6, mav: 16, mrv: 25, low_confidence: true },
  { muscle: 'lower_back', experience: 'beginner',     mev: 0, mav: 4, mrv: 8,  low_confidence: true },
  { muscle: 'lower_back', experience: 'intermediate', mev: 2, mav: 6, mrv: 12, low_confidence: true },
  { muscle: 'lower_back', experience: 'advanced',     mev: 4, mav: 8, mrv: 14, low_confidence: true },
];

export function landmarkFor(muscle: Muscle, experience: Experience): VolumeLandmark {
  const exp = experience === 'unsure' ? 'beginner' : experience;
  const row = ROWS.find((r) => r.muscle === muscle && r.experience === exp);
  if (row) return row;
  // Safe fallback for any missing combo.
  return { muscle, experience: exp, mev: 0, mav: 10, mrv: 20, low_confidence: true };
}

export const VOLUME_LANDMARKS = ROWS;
