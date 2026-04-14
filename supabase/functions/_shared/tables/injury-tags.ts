// Closed-set InjuryTag vocabulary.
// Re-exports the canonical union from rubric/types.ts as a runtime array (for iteration)
// plus human-readable labels for UI and logging.
//
// Source of truth for the InjuryTag union is supabase/functions/_shared/rubric/types.ts.
// Any change to the union there must be reflected here.

import type { InjuryTag } from '../rubric/types.ts';

// Runtime iterable array — derive type from it to keep single source of truth.
export const INJURY_TAGS = [
  'lower_back_disc',
  'lower_back_general',
  'shoulder_impingement',
  'shoulder_general',
  'knee_pain',
  'knee_meniscus',
  'hip_impingement',
  'hip_general',
  'elbow_tendinopathy',
  'wrist_pain',
  'neck_general',
] as const satisfies readonly InjuryTag[];

export const INJURY_TAG_LABELS: Record<InjuryTag, string> = {
  lower_back_disc:      'Lower back — disc pathology',
  lower_back_general:   'Lower back — general pain',
  shoulder_impingement: 'Shoulder impingement',
  shoulder_general:     'Shoulder — general pain',
  knee_pain:            'Knee pain',
  knee_meniscus:        'Knee — meniscus issue',
  hip_impingement:      'Hip impingement (FAI)',
  hip_general:          'Hip — general pain',
  elbow_tendinopathy:   'Elbow tendinopathy (tennis/golfer elbow)',
  wrist_pain:           'Wrist pain',
  neck_general:         'Neck — general pain',
};
