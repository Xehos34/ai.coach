/**
 * Seed a longer progression tail (6 months) for one exercise so the
 * ExerciseDetailSheet progression chart has visible range-toggle differences.
 *
 * Writes ~20 additional sessions spanning ~180 days before the short-term
 * seed (seed-dashboard-demo.mjs). Only touches Barbell Bench Press by default.
 *
 * All rows tagged notes='SEED_HISTORY' for easy cleanup.
 *
 * Cleanup:
 *   DELETE FROM workout_sessions WHERE notes='SEED_HISTORY';
 */
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const SUPABASE_URL = 'https://supabase.erasmus.casa';
const SERVICE_ROLE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2UiLCJpYXQiOjE3NzYxNTkxNDYsImV4cCI6MjA5MTUxOTE0Nn0.Hmy6SU2JnR4dtONFUFgfupH1weMEVB-goO8reTRz5K8';
const USER_ID = '9a334191-2095-4ca8-8692-c8ce31bd126f';
const SEED_NOTE = 'SEED_HISTORY';

const TARGET_EXERCISES = ['Barbell Bench Press', 'Back Squat', 'Conventional Deadlift'];

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const iso = (d) => d.toISOString().slice(0, 10);

async function main() {
  const { data: exRows, error: exErr } = await supabase
    .from('exercises')
    .select('id, name')
    .in('name', TARGET_EXERCISES);
  if (exErr) throw exErr;
  const exByName = new Map(exRows.map((e) => [e.name, e]));

  const today = new Date();
  // 20 additional sessions: starting 190 days ago down to 30 days ago, one every ~8 days
  let totalSets = 0;
  let totalSessions = 0;

  for (let i = 0; i < 20; i++) {
    const daysAgo = 190 - i * 8; // 190..38
    if (daysAgo < 30) break;
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    const completedAt = new Date(d);
    completedAt.setHours(18, 30, 0, 0);
    const startedAt = new Date(completedAt.getTime() - 50 * 60 * 1000);

    const sessionId = randomUUID();
    const { error: sessErr } = await supabase.from('workout_sessions').insert({
      id: sessionId,
      user_id: USER_ID,
      scheduled_date: iso(d),
      status: 'completed',
      day_name: i % 3 === 0 ? 'Push' : i % 3 === 1 ? 'Pull' : 'Legs',
      day_number: (i % 3) + 1,
      week_number: Math.max(1, Math.floor((190 - daysAgo) / 7) + 1),
      started_at: startedAt.toISOString(),
      completed_at: completedAt.toISOString(),
      duration_minutes: 50,
      session_rpe: 7 + (i % 3),
      notes: SEED_NOTE,
    });
    if (sessErr) {
      console.error(`  session ${iso(d)}:`, sessErr.message);
      continue;
    }
    totalSessions += 1;

    for (const exName of TARGET_EXERCISES) {
      const ex = exByName.get(exName);
      if (!ex) continue;
      const base = exName.includes('Deadlift') ? 100 : exName.includes('Squat') ? 80 : 70;
      // Progressive overload: older = lighter. daysAgo 190 -> +0kg, daysAgo 38 -> +25kg
      const progression = ((190 - daysAgo) / 152) * 25;
      const topW = Math.round((base + progression) * 2) / 2;

      const weId = randomUUID();
      const { error: weErr } = await supabase.from('workout_exercises').insert({
        id: weId,
        session_id: sessionId,
        exercise_id: ex.id,
        order_in_session: TARGET_EXERCISES.indexOf(exName) + 1,
        target_sets: 3,
        target_reps_min: 6,
        target_reps_max: 10,
        target_weight_kg: topW,
        rest_seconds: 150,
        is_completed: true,
      });
      if (weErr) {
        console.error(`  we ${exName}:`, weErr.message);
        continue;
      }

      const setsPayload = [];
      for (let setN = 0; setN < 3; setN++) {
        const w = Math.round((topW - (2 - setN) * 2.5) * 2) / 2;
        const reps = 8 - setN + (Math.random() < 0.3 ? 1 : 0);
        const rpe = setN === 2 ? 9 : setN === 1 ? 8 : 7;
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
          logged_at: new Date(startedAt.getTime() + setN * 3 * 60000).toISOString(),
        });
      }

      const { error: setsErr } = await supabase.from('workout_sets').insert(setsPayload);
      if (setsErr) {
        console.error(`  sets ${exName}:`, setsErr.message);
        continue;
      }
      totalSets += setsPayload.length;
    }

    console.log(`  ✓ ${iso(d)} (${daysAgo}d ago)`);
  }

  console.log(`\nDone. Sessions: ${totalSessions}, Sets: ${totalSets}`);
  console.log(`Cleanup:\n  DELETE FROM workout_sessions WHERE notes='${SEED_NOTE}';`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
