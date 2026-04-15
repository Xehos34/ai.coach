// Shared synthetic whitelist used by eval-all-profiles.ts (and mirrored in
// orchestrator.test.ts). Covers every movement_pattern the picker can emit so
// the 4-pass fallback never has to punt. Equipment tags match the union across
// the 5 golden profiles.

import type { Exercise } from '../../supabase/functions/generate-program/steps/03-pick-exercises.ts';

export function goldenWhitelist(): Exercise[] {
  const specs: Array<Partial<Exercise>> = [
    { id: 'bench',      name: 'Bench',      muscle_primary: 'chest',      muscle_secondary: ['triceps', 'shoulders', 'side_delts'], movement_pattern: 'horizontal_push',  category: 'compound_primary',   equipment_required: ['barbell', 'bench'],   rank: 95 },
    { id: 'incline',    name: 'Incline',    muscle_primary: 'chest',      muscle_secondary: ['shoulders', 'triceps', 'side_delts'], movement_pattern: 'incline_push',      category: 'compound_secondary', equipment_required: ['barbell', 'bench'],   rank: 85 },
    { id: 'db-bench',   name: 'DB Bench',   muscle_primary: 'chest',      muscle_secondary: ['triceps', 'shoulders'],              movement_pattern: 'horizontal_push',   category: 'compound_primary',   equipment_required: ['dumbbells', 'bench'], rank: 90 },
    { id: 'pushup',     name: 'Pushup',     muscle_primary: 'chest',      muscle_secondary: ['triceps', 'shoulders'],              movement_pattern: 'horizontal_push',   category: 'compound_primary',   equipment_required: ['bodyweight'],         rank: 80 },
    { id: 'fly',        name: 'Cable Fly',  muscle_primary: 'chest',      muscle_secondary: ['shoulders'],                         movement_pattern: 'cable_fly',         category: 'isolation',           equipment_required: ['cable_machine'],      rank: 70 },
    { id: 'row',        name: 'Row',        muscle_primary: 'back',       muscle_secondary: ['biceps', 'rear_delts', 'lats'],       movement_pattern: 'horizontal_pull',   category: 'compound_primary',   equipment_required: ['barbell'],             rank: 95 },
    { id: 'db-row',     name: 'DB Row',     muscle_primary: 'back',       muscle_secondary: ['biceps', 'rear_delts'],               movement_pattern: 'horizontal_pull',   category: 'compound_primary',   equipment_required: ['dumbbells'],           rank: 85 },
    { id: 'pullup',     name: 'Pullup',     muscle_primary: 'back',       muscle_secondary: ['biceps', 'lats', 'rear_delts'],       movement_pattern: 'vertical_pull',     category: 'compound_primary',   equipment_required: ['pull_up_bar'],         rank: 90 },
    { id: 'lat-pull',   name: 'Lat Pull',   muscle_primary: 'back',       muscle_secondary: ['biceps', 'lats'],                     movement_pattern: 'vertical_pull',     category: 'compound_primary',   equipment_required: ['cable_machine'],       rank: 82 },
    { id: 'rear-fly',   name: 'Rear Fly',   muscle_primary: 'rear_delts', muscle_secondary: ['upper_back', 'side_delts'],           movement_pattern: 'rear_delt_iso',     category: 'isolation',           equipment_required: ['dumbbells'],           rank: 65 },
    { id: 'ohp',        name: 'OHP',        muscle_primary: 'shoulders',  muscle_secondary: ['triceps', 'side_delts'],              movement_pattern: 'vertical_push',     category: 'compound_secondary', equipment_required: ['dumbbells'],           rank: 88 },
    { id: 'db-ohp',     name: 'DB OHP',     muscle_primary: 'shoulders',  muscle_secondary: ['triceps', 'side_delts'],              movement_pattern: 'vertical_push',     category: 'compound_secondary', equipment_required: ['dumbbells'],           rank: 86 },
    { id: 'lat-raise',  name: 'Lat Raise',  muscle_primary: 'side_delts', muscle_secondary: ['shoulders'],                         movement_pattern: 'lateral_raise',     category: 'isolation',           equipment_required: ['dumbbells'],           rank: 72 },
    { id: 'curl',       name: 'Curl',       muscle_primary: 'biceps',     muscle_secondary: ['forearms'],                          movement_pattern: 'bicep_iso',         category: 'isolation',           equipment_required: ['dumbbells'],           rank: 72 },
    { id: 'band-curl',  name: 'Band Curl',  muscle_primary: 'biceps',     muscle_secondary: ['forearms'],                          movement_pattern: 'bicep_iso',         category: 'isolation',           equipment_required: ['resistance_band'],     rank: 60 },
    { id: 'pushdown',   name: 'Pushdown',   muscle_primary: 'triceps',    muscle_secondary: [],                                    movement_pattern: 'tricep_iso',        category: 'isolation',           equipment_required: ['cable_machine'],      rank: 72 },
    { id: 'dip',        name: 'Dip',        muscle_primary: 'triceps',    muscle_secondary: ['chest', 'shoulders'],                movement_pattern: 'tricep_iso',        category: 'isolation',           equipment_required: ['bodyweight'],         rank: 70 },
    { id: 'cg-bench',   name: 'CG Bench',   muscle_primary: 'triceps',    muscle_secondary: ['chest', 'shoulders'],                movement_pattern: 'close_grip_push',   category: 'compound_secondary', equipment_required: ['barbell', 'bench'],   rank: 80 },
    { id: 'squat',      name: 'Squat',      muscle_primary: 'quads',      muscle_secondary: ['glutes', 'hamstrings', 'core'],      movement_pattern: 'knee_dominant',     category: 'compound_primary',   equipment_required: ['barbell'],             rank: 95 },
    { id: 'goblet',     name: 'Goblet Sq',  muscle_primary: 'quads',      muscle_secondary: ['glutes', 'core'],                    movement_pattern: 'knee_dominant',     category: 'compound_primary',   equipment_required: ['dumbbells'],           rank: 82 },
    { id: 'rdl',        name: 'RDL',        muscle_primary: 'hamstrings', muscle_secondary: ['glutes', 'back'],                    movement_pattern: 'hinge',             category: 'compound_primary',   equipment_required: ['barbell'],             rank: 90 },
    { id: 'db-rdl',     name: 'DB RDL',     muscle_primary: 'hamstrings', muscle_secondary: ['glutes'],                             movement_pattern: 'hinge',             category: 'compound_primary',   equipment_required: ['dumbbells'],           rank: 80 },
    { id: 'thrust',     name: 'Hip Thrust', muscle_primary: 'glutes',     muscle_secondary: ['hamstrings', 'quads'],               movement_pattern: 'hip_thrust',        category: 'compound_secondary', equipment_required: ['barbell', 'bench'],   rank: 88 },
    { id: 'bw-thrust',  name: 'BW Thrust',  muscle_primary: 'glutes',     muscle_secondary: ['hamstrings'],                         movement_pattern: 'hip_thrust',        category: 'isolation',           equipment_required: ['bodyweight'],         rank: 55 },
    { id: 'leg-press',  name: 'Leg Press',  muscle_primary: 'quads',      muscle_secondary: ['glutes', 'hamstrings'],              movement_pattern: 'leg_press',         category: 'compound_secondary', equipment_required: ['leg_press_machine'],   rank: 75 },
    { id: 'calf',       name: 'Calf',       muscle_primary: 'calves',     muscle_secondary: [],                                    movement_pattern: 'calf_raise',        category: 'isolation',           equipment_required: ['bodyweight'],         rank: 60 },
    { id: 'plank',      name: 'Plank',      muscle_primary: 'core',       muscle_secondary: ['abs'],                               movement_pattern: 'core',              category: 'isolation',           equipment_required: ['bodyweight'],         rank: 55 },
    { id: 'shoulder-iso', name: 'Cable Iso', muscle_primary: 'side_delts', muscle_secondary: ['shoulders'],                       movement_pattern: 'shoulder_iso',      category: 'isolation',           equipment_required: ['cable_machine'],      rank: 62 },
    { id: 'leg-curl',   name: 'Leg Curl',   muscle_primary: 'hamstrings', muscle_secondary: [],                                    movement_pattern: 'knee_flexion',      category: 'isolation',           equipment_required: ['cable_machine'],      rank: 65 },
    { id: 'face-pull',  name: 'Face Pull',  muscle_primary: 'rear_delts', muscle_secondary: ['upper_back'],                         movement_pattern: 'rear_delt_iso',     category: 'isolation',           equipment_required: ['cable_machine'],      rank: 70 },
  ];

  return specs.map((s) => ({
    id: 'x', name: 'x', muscle_primary: 'chest', muscle_secondary: [],
    equipment_required: [], category: 'compound_primary',
    movement_pattern: 'horizontal_push', rank: 50, ...s,
  } as Exercise));
}
