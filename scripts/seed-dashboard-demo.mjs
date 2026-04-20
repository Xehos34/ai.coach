/**
 * Seed demo workout history for dashboard UX testing.
 *
 * Writes 8 completed workout sessions spaced every ~3 days over the last
 * ~24 days against Pablo's user account, each with 2-3 exercises x 3 sets,
 * progressive overload, plus one strength_benchmarks row per exercise.
 *
 * All rows tagged notes='SEED_DATA' for easy cleanup. See bottom of file.
 */
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const SUPABASE_URL = 'https://supabase.erasmus.casa';
const SERVICE_ROLE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2UiLCJpYXQiOjE3NzYxNTkxNDYsImV4cCI6MjA5MTUxOTE0Nn0.Hmy6SU2JnR4dtONFUFgfupH1weMEVB-goO8reTRz5K8';
const USER_ID = '9a334191-2095-4ca8-8692-c8ce31bd126f'; // only public.users row; telegram_id 1641428298

const SEED_NOTE = 'SEED_DATA';

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const EXERCISE_NAMES = [
  'Barbell Bench Press',
  'Back Squat',
  'Conventional Deadlift',
  'Overhead Press',
  'Barbell Row',
  'Romanian Deadlift',
  'Pull-Up',
  'Dumbbell Bench Press',
];

const TEMPLATES = [
  {
    day_name: 'Push',
    day_number: 1,
    picks: ['Barbell Bench Press', 'Overhead Press', 'Dumbbell Bench Press'],
    baseWeights: [80, 50, 30],
  },
  {
    day_name: 'Pull',
    day_number: 2,
    picks: ['Conventional Deadlift', 'Barbell Row', 'Pull-Up'],
    baseWeights: [120, 70, 0],
  },
  {
    day_name: 'Legs',
    day_number: 3,
    picks: ['Back Squat', 'Romanian Deadlift'],
    baseWeights: [100, 90],
  },
];

const iso = (d) => d.toISOString().slice(0, 10);
const rpeFor = (setIdx, total) => (setIdx === total - 1 ? 9 : setIdx === total - 2 ? 8 : 7);

async function main() {
  const { data: exRows, error: exErr } = await supabase
    .from('exercises')
    .select('id, name, muscle_group_primary')
    .in('name', EXERCISE_NAMES);
  if (exErr) throw exErr;
  const exByName = new Map(exRows.map((e) => [e.name, e]));
  for (const n of EXERCISE_NAMES) if (!exByName.has(n)) console.warn(`  ! missing: ${n}`);

  const today = new Date();
  const sessions = [];
  for (let i = 0; i < 8; i++) {
    const daysAgo = i * 3 + 1;
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    const tmpl = TEMPLATES[i % TEMPLATES.length];
    const overload = 1 + (8 - i - 1) * 0.015;
    sessions.push({
      date: d,
      tmpl,
      overload,
      // week_number just needs to be a non-null integer; use 1..4
      weekNumber: Math.max(1, 4 - Math.floor(daysAgo / 7)),
    });
  }

  let totalSets = 0;
  const prCandidates = [];

  for (const s of sessions) {
    const sessionId = randomUUID();
    const completedAt = new Date(s.date);
    completedAt.setHours(18, 30, 0, 0);
    const startedAt = new Date(completedAt.getTime() - 55 * 60 * 1000);

    const { error: sessErr } = await supabase.from('workout_sessions').insert({
      id: sessionId,
      user_id: USER_ID,
      scheduled_date: iso(s.date),
      status: 'completed',
      day_name: s.tmpl.day_name,
      day_number: s.tmpl.day_number,
      week_number: s.weekNumber,
      started_at: startedAt.toISOString(),
      completed_at: completedAt.toISOString(),
      duration_minutes: 55,
      session_rpe: 8,
      notes: SEED_NOTE,
    });
    if (sessErr) {
      console.error(`  session ${iso(s.date)} failed:`, sessErr.message);
      continue;
    }

    for (let exIdx = 0; exIdx < s.tmpl.picks.length; exIdx++) {
      const exName = s.tmpl.picks[exIdx];
      const ex = exByName.get(exName);
      if (!ex) continue;

      const weId = randomUUID();
      const targetReps = 8;
      const baseW = s.tmpl.baseWeights[exIdx];
      const topW = Math.round(baseW * s.overload * 2) / 2;

      const { error: weErr } = await supabase.from('workout_exercises').insert({
        id: weId,
        session_id: sessionId,
        exercise_id: ex.id,
        order_in_session: exIdx + 1,
        target_sets: 3,
        target_reps_min: targetReps,
        target_reps_max: targetReps + 2,
        target_weight_kg: topW,
        rest_seconds: 150,
        is_completed: true,
      });
      if (weErr) {
        console.error(`  we ${exName} failed:`, weErr.message);
        continue;
      }

      const setsPayload = [];
      const totalS = 3;
      for (let setN = 0; setN < totalS; setN++) {
        const w = Math.round((topW - (totalS - 1 - setN) * 2.5) * 2) / 2;
        const reps = targetReps - setN;
        const rpe = rpeFor(setN, totalS);
        setsPayload.push({
          id: randomUUID(),
          workout_exercise_id: weId,
          user_id: USER_ID,
          set_number: setN + 1,
          weight_kg: w,
          reps,
          rpe,
          rir: 10 - rpe,
          completed: true,
          skipped: false,
          logged_at: new Date(startedAt.getTime() + (exIdx * 15 + setN * 3) * 60000).toISOString(),
        });
        const est1rm = w * (1 + reps / 30);
        prCandidates.push({
          exercise_id: ex.id,
          session_id: sessionId,
          benchmark_date: iso(completedAt),
          weight_kg: w,
          reps,
          one_rep_max_kg: Math.round(est1rm * 10) / 10,
        });
      }

      const { error: setsErr } = await supabase.from('workout_sets').insert(setsPayload);
      if (setsErr) {
        console.error(`  sets ${exName} failed:`, setsErr.message);
        continue;
      }
      totalSets += setsPayload.length;
    }

    console.log(`  ✓ ${iso(s.date)} — ${s.tmpl.day_name}`);
  }

  // Best 1RM per exercise -> strength_benchmarks
  const bestByExercise = new Map();
  for (const p of prCandidates) {
    const cur = bestByExercise.get(p.exercise_id);
    if (!cur || p.one_rep_max_kg > cur.one_rep_max_kg) bestByExercise.set(p.exercise_id, p);
  }
  const bmRows = [...bestByExercise.values()].map((p) => ({
    id: randomUUID(),
    user_id: USER_ID,
    exercise_id: p.exercise_id,
    session_id: p.session_id,
    benchmark_date: p.benchmark_date,
    one_rep_max_kg: p.one_rep_max_kg,
    source_weight_kg: p.weight_kg,
    source_reps: p.reps,
    estimated: true,
    notes: SEED_NOTE,
  }));
  const { error: bmErr } = await supabase.from('strength_benchmarks').insert(bmRows);
  if (bmErr) console.error('  benchmarks failed:', bmErr.message);

  console.log(`\nDone. Sessions: ${sessions.length}, Sets: ${totalSets}, PRs: ${bmRows.length}`);
  console.log(`Cleanup:\n  DELETE FROM strength_benchmarks WHERE notes='${SEED_NOTE}';\n  DELETE FROM workout_sessions WHERE notes='${SEED_NOTE}';`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
