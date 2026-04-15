// Production whitelist loader. Queries public.exercises for rows matching the
// user's available equipment (plus bodyweight as always-allowed) and maps the
// DB row shape to the picker's `Exercise` shape.
//
// Mapping notes:
//   - DB column names: muscle_group_primary / muscle_groups_secondary
//   - Picker field names: muscle_primary / muscle_secondary
//   - DB category values (compound, isolation, cardio, flexibility, plyometric)
//     collapse into picker categories (compound_primary | compound_secondary | isolation).
//     We treat 'compound' as compound_primary and anything non-compound as isolation.
//   - `rank` is not stored on the DB row; we leave it unset (defaults to 0 in picker).
//
// Kept deliberately small so it loads fast and stays easy to unit-test with a stub.

import type { Exercise } from './steps/03-pick-exercises.ts';
import type { Muscle, ExerciseCategory } from '../_shared/rubric/types.ts';

// Minimal Supabase surface used by this module. Decoupled from index.ts'
// SupabaseLike to keep the contract here explicit.
export interface WhitelistSupabase {
  from(table: string): {
    select(cols: string): {
      eq(col: string, val: unknown): {
        overlaps?: (col: string, values: unknown[]) => Promise<{ data: unknown[] | null; error: { message: string } | null }>;
        then(resolve: (v: { data: unknown[] | null; error: { message: string } | null }) => void): Promise<unknown>;
      };
      overlaps(col: string, values: unknown[]): Promise<{ data: unknown[] | null; error: { message: string } | null }>;
    };
  };
}

// Shape of a row coming back from the DB query. `unknown` fields fall through as
// best-effort casts — the mapper tolerates missing/null.
interface ExerciseRow {
  id: string;
  name: string;
  category: string | null;
  movement_pattern: string | null;
  muscle_group_primary: string | null;
  muscle_groups_secondary: string[] | null;
  equipment_required: string[] | null;
}

function mapCategory(dbCategory: string | null): ExerciseCategory {
  // DB stores: compound | isolation | cardio | flexibility | plyometric.
  // Picker consumes: compound_primary | compound_secondary | isolation.
  // There's no way to distinguish primary vs secondary compound from the DB today;
  // the picker's scoring handles ordering, and planVolume re-sorts, so collapsing
  // all compounds into compound_primary is safe for v1.
  if (dbCategory === 'compound') return 'compound_primary';
  return 'isolation';
}

// DB only stores coarse patterns (push/pull/hinge/squat/isometric/rotation/carry).
// Our split-selection templates reference a finer taxonomy (vertical_push, bicep_iso,
// knee_flexion, etc.). Enrich here by inspecting (db_pattern, primary_muscle, category, name)
// so the picker's pattern-match scoring works. Returns the finer pattern; falls back
// to the DB pattern when no refinement applies.
function enrichPattern(
  dbPattern: string | null,
  primary: string | null,
  category: string | null,
  name: string,
): string {
  const p = (dbPattern ?? '').toLowerCase();
  const m = (primary ?? '').toLowerCase();
  const nm = name.toLowerCase();
  const iso = category === 'isolation';

  if (p === 'push') {
    if (m === 'shoulders') {
      if (nm.includes('lateral') || nm.includes('side raise')) return 'lateral_raise';
      if (iso) return 'shoulder_iso';
      return 'vertical_push';
    }
    if (m === 'triceps') {
      if (iso) return 'tricep_iso';
      return 'close_grip_push';
    }
    if (m === 'chest') {
      if (nm.includes('fly') || nm.includes('flye')) return 'cable_fly';
      if (nm.includes('incline')) return 'incline_push';
      return 'horizontal_push';
    }
    return 'horizontal_push';
  }

  if (p === 'pull') {
    if (m === 'biceps') return 'bicep_iso';
    if (m === 'back') {
      if (nm.includes('pullup') || nm.includes('pull-up') || nm.includes('pulldown') || nm.includes('lat pull')) return 'vertical_pull';
      return 'horizontal_pull';
    }
    if (m === 'shoulders' && (nm.includes('rear') || nm.includes('face pull') || nm.includes('reverse fly'))) return 'rear_delt_iso';
    return 'horizontal_pull';
  }

  if (p === 'hinge') {
    if (m === 'hamstrings') {
      if (nm.includes('curl')) return 'knee_flexion';
      return 'hinge';
    }
    if (m === 'glutes') {
      if (nm.includes('thrust') || nm.includes('bridge')) return 'hip_thrust';
      return 'hip_thrust';
    }
    return 'hinge';
  }

  if (p === 'squat') {
    if (m === 'quads') {
      if (nm.includes('leg press')) return 'leg_press';
      return 'knee_dominant';
    }
    if (m === 'glutes') {
      if (nm.includes('thrust') || nm.includes('bridge')) return 'hip_thrust';
      return 'knee_dominant';
    }
    if (m === 'calves') return 'calf_raise';
    return 'knee_dominant';
  }

  if (p === 'isometric') {
    if (m === 'core') return 'core';
    return 'isometric';
  }

  return dbPattern ?? 'unknown';
}

function mapRow(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    name: row.name,
    muscle_primary: (row.muscle_group_primary ?? 'unknown') as Muscle,
    muscle_secondary: (row.muscle_groups_secondary ?? []) as Muscle[],
    equipment_required: row.equipment_required ?? [],
    category: mapCategory(row.category),
    movement_pattern: enrichPattern(row.movement_pattern, row.muscle_group_primary, row.category, row.name),
    // rank left unset; defaults to 0 in the picker's scoring.
  };
}

// Query the exercises table for rows whose equipment_required overlaps the user's
// available equipment set (bodyweight always included). Rows with NULL/empty
// equipment_required are treated as bodyweight (allowed).
export async function loadWhitelist(
  supabase: WhitelistSupabase,
  equipment: string[],
): Promise<Exercise[]> {
  const allowed = Array.from(new Set([...(equipment ?? []), 'bodyweight']));

  const selectCols =
    'id, name, category, movement_pattern, muscle_group_primary, muscle_groups_secondary, equipment_required';

  // `.eq('is_active', true).overlaps('equipment_required', allowed)` — Supabase
  // PostgREST `overlaps` with `{}` array uses the `&&` operator on PG arrays.
  const builder = supabase.from('exercises').select(selectCols).eq('is_active', true);

  let data: unknown[] | null = null;
  let error: { message: string } | null = null;

  if (typeof builder.overlaps === 'function') {
    const res = await builder.overlaps('equipment_required', allowed);
    data = res.data;
    error = res.error;
  } else {
    await new Promise<void>((resolve) => {
      builder.then((v) => { data = v.data; error = v.error; resolve(); });
    });
  }

  if (error) {
    throw new Error(`loadWhitelist: ${error.message}`);
  }

  const rows = (data ?? []) as ExerciseRow[];
  return rows.map(mapRow);
}
