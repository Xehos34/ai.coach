import { createClient } from '@supabase/supabase-js';
const supabase = createClient(
  'https://supabase.erasmus.casa',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2UiLCJpYXQiOjE3NzYxNTkxNDYsImV4cCI6MjA5MTUxOTE0Nn0.Hmy6SU2JnR4dtONFUFgfupH1weMEVB-goO8reTRz5K8',
  { auth: { persistSession: false } }
);

// Probe strength_benchmarks with a minimal insert to see what else is required
const probe1 = await supabase.from('strength_benchmarks').insert({
  user_id: '9a334191-2095-4ca8-8692-c8ce31bd126f',
}).select();
console.log('bm probe 1:', probe1.error);

const probe2 = await supabase.from('strength_benchmarks').insert({
  user_id: '9a334191-2095-4ca8-8692-c8ce31bd126f',
  exercise_id: '7bcf709f-e505-4098-9633-5625a90d7427',
}).select();
console.log('bm probe 2:', probe2.error);

const probe3 = await supabase.from('strength_benchmarks').insert({
  user_id: '9a334191-2095-4ca8-8692-c8ce31bd126f',
  exercise_id: '7bcf709f-e505-4098-9633-5625a90d7427',
  benchmark_date: '2026-04-16',
  one_rep_max_kg: 100,
  source_weight_kg: 80,
  source_reps: 8,
}).select();
console.log('bm probe 3:', probe3.error);
console.log('bm row:', probe3.data);

// Now clean up anything accidentally inserted
await supabase.from('strength_benchmarks').delete().eq('user_id', '9a334191-2095-4ca8-8692-c8ce31bd126f');
