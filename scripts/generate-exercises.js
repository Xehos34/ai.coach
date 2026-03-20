'use strict';
const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------
function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// ---------------------------------------------------------------------------
// Hand-crafted compound lifts (50 key exercises with full detail)
// ---------------------------------------------------------------------------
const HAND_CRAFTED = [
  {
    name: 'Barbell Back Squat',
    name_slug: 'barbell-back-squat',
    aliases: ['back squat', 'squat', 'low bar squat'],
    category: 'compound',
    movement_pattern: 'squat',
    muscle_group_primary: 'quads',
    muscle_groups_secondary: ['glutes', 'hamstrings', 'core', 'upper_back'],
    equipment_required: ['barbell', 'squat_rack'],
    equipment_optional: ['belt', 'knee_sleeves'],
    difficulty: 'intermediate',
    form_cues: ['Brace core before unracking', 'Break at hips and knees simultaneously', 'Keep chest tall and elbows down', 'Drive knees out over toes'],
    common_mistakes: ['Knees caving inward', 'Excessive forward lean', 'Rising onto toes', 'Half-depth squats'],
    breathing_pattern: 'Inhale and brace before descent, exhale at top',
    video_url: null,
    description: 'The barbell back squat is the king of lower-body exercises. Begin with the barbell resting across your upper traps. Stand with feet shoulder-width apart and toes slightly flared. Brace your core, take a deep breath, and descend by breaking at the hips and knees simultaneously. Reach parallel depth or below, then drive through the floor to return to standing. Keep your chest tall throughout and knees tracking over your toes.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Barbell Front Squat',
    name_slug: 'barbell-front-squat',
    aliases: ['front squat'],
    category: 'compound',
    movement_pattern: 'squat',
    muscle_group_primary: 'quads',
    muscle_groups_secondary: ['glutes', 'core', 'upper_back'],
    equipment_required: ['barbell', 'squat_rack'],
    equipment_optional: ['wrist_wraps'],
    difficulty: 'advanced',
    form_cues: ['Keep elbows high throughout movement', 'Maintain upright torso', 'Drive knees out', 'Full depth'],
    common_mistakes: ['Dropping elbows', 'Forward lean causing bar to roll', 'Insufficient wrist mobility'],
    breathing_pattern: 'Inhale and brace before descent, exhale at top',
    video_url: null,
    description: 'The barbell front squat places the bar across the front deltoids, demanding a more upright torso compared to the back squat. Position the bar in a clean grip or cross-arm position with elbows high. Descend with a vertical torso, reaching full depth, then drive up through the floor. The front squat places greater demand on the quads and core, and requires significant wrist and thoracic mobility.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Conventional Deadlift',
    name_slug: 'conventional-deadlift',
    aliases: ['deadlift', 'conventional pull'],
    category: 'compound',
    movement_pattern: 'hinge',
    muscle_group_primary: 'back',
    muscle_groups_secondary: ['hamstrings', 'glutes', 'core', 'quads', 'traps'],
    equipment_required: ['barbell'],
    equipment_optional: ['belt', 'straps', 'chalk'],
    difficulty: 'intermediate',
    form_cues: ['Bar over mid-foot', 'Hinge to grip, then push floor away', 'Lat engagement before lift-off', 'Lock out hips and knees simultaneously'],
    common_mistakes: ['Bar drifting from body', 'Jerking the bar', 'Rounding lower back', 'Hyperextending at lockout'],
    breathing_pattern: 'Inhale and brace before lift, exhale at top',
    video_url: null,
    description: 'The conventional deadlift is a fundamental hip hinge pattern that trains the entire posterior chain. Stand with feet hip-width apart and bar over mid-foot. Hinge at the hips to grip the bar just outside your legs. Take slack out of the bar by engaging your lats, brace your core, then drive the floor away as you stand tall. Keep the bar dragging up your shins and thighs to lockout. Lower under control by hinging at the hips first.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Sumo Deadlift',
    name_slug: 'sumo-deadlift',
    aliases: ['sumo pull', 'wide-stance deadlift'],
    category: 'compound',
    movement_pattern: 'hinge',
    muscle_group_primary: 'glutes',
    muscle_groups_secondary: ['hamstrings', 'back', 'quads', 'adductors'],
    equipment_required: ['barbell'],
    equipment_optional: ['belt', 'chalk'],
    difficulty: 'intermediate',
    form_cues: ['Point toes out 45 degrees', 'Drop hips close to bar', 'Push knees out over toes', 'Drive hips to bar at lockout'],
    common_mistakes: ['Hips too high at setup', 'Knees collapsing inward', 'Bar drifting forward'],
    breathing_pattern: 'Inhale and brace before lift, exhale at top',
    video_url: null,
    description: 'The sumo deadlift uses a wide stance with toes flared out, allowing for a more upright torso and greater glute and hip involvement. Set up with feet wider than shoulder-width and toes pointed out 45 degrees. Drop your hips down close to the bar height, grip the bar inside your legs, then drive the floor away while keeping your chest tall. Push your knees out throughout the movement to maintain proper alignment.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Romanian Deadlift',
    name_slug: 'romanian-deadlift',
    aliases: ['RDL', 'stiff-leg deadlift'],
    category: 'compound',
    movement_pattern: 'hinge',
    muscle_group_primary: 'hamstrings',
    muscle_groups_secondary: ['glutes', 'back', 'core'],
    equipment_required: ['barbell'],
    equipment_optional: ['straps'],
    difficulty: 'intermediate',
    form_cues: ['Soft bend in knees throughout', 'Push hips back, not down', 'Bar stays close to body', 'Feel stretch in hamstrings at bottom'],
    common_mistakes: ['Bending knees too much', 'Rounding lower back', 'Bar drifting away from body'],
    breathing_pattern: 'Inhale before hinge, exhale on return',
    video_url: null,
    description: 'The Romanian deadlift emphasizes the hamstrings through a hip hinge with minimal knee bend. Start standing with bar at hip height. Initiate by pushing the hips back while keeping a soft knee bend. Lower the bar along your legs until you feel a strong hamstring stretch, typically mid-shin level. Drive hips forward to return to standing. Maintain a flat back and keep the bar close to your body throughout.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Barbell Bench Press',
    name_slug: 'barbell-bench-press',
    aliases: ['bench press', 'flat bench', 'chest press'],
    category: 'compound',
    movement_pattern: 'push',
    muscle_group_primary: 'chest',
    muscle_groups_secondary: ['triceps', 'shoulders'],
    equipment_required: ['barbell', 'bench', 'squat_rack'],
    equipment_optional: ['wrist_wraps'],
    difficulty: 'intermediate',
    form_cues: ['Retract and depress scapula', 'Maintain arch in lower back', 'Bar to lower chest, elbows 45-75 degrees', 'Drive feet into floor'],
    common_mistakes: ['Flared elbows', 'Bouncing bar off chest', 'Butt lifting off bench', 'Wrists bending back'],
    breathing_pattern: 'Inhale before descent, exhale on press',
    video_url: null,
    description: 'The barbell bench press is the primary horizontal push exercise. Lie on the bench with eyes under the bar. Grip slightly wider than shoulder-width. Retract and depress your shoulder blades, creating a stable base. Lower the bar to your lower chest with elbows at 45-75 degrees from your torso. Press the bar back to lockout while maintaining your arch and shoulder blade position. Keep feet flat on the floor for leg drive.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Incline Barbell Bench Press',
    name_slug: 'incline-barbell-bench-press',
    aliases: ['incline bench press', 'incline press'],
    category: 'compound',
    movement_pattern: 'push',
    muscle_group_primary: 'chest',
    muscle_groups_secondary: ['shoulders', 'triceps'],
    equipment_required: ['barbell', 'incline_bench'],
    equipment_optional: ['wrist_wraps'],
    difficulty: 'intermediate',
    form_cues: ['Set bench to 30-45 degrees', 'Retract shoulder blades', 'Bar to upper chest', 'Control the descent'],
    common_mistakes: ['Bench angle too steep', 'Shoulder impingement from flared elbows', 'Not reaching full ROM'],
    breathing_pattern: 'Inhale before descent, exhale on press',
    video_url: null,
    description: 'The incline barbell bench press targets the upper portion of the pectoralis major with greater anterior deltoid involvement. Set the bench between 30-45 degrees. Grip the bar slightly wider than shoulder-width, retract your shoulder blades, and lower the bar to your upper chest. Press back to lockout. The incline angle shifts emphasis to the clavicular head of the pec and requires careful shoulder positioning to avoid impingement.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Overhead Press',
    name_slug: 'overhead-press',
    aliases: ['OHP', 'military press', 'standing press', 'barbell overhead press'],
    category: 'compound',
    movement_pattern: 'push',
    muscle_group_primary: 'shoulders',
    muscle_groups_secondary: ['triceps', 'core', 'traps'],
    equipment_required: ['barbell'],
    equipment_optional: ['belt'],
    difficulty: 'intermediate',
    form_cues: ['Grip just outside shoulders', 'Bar rests on front delts', 'Brace core and glutes', 'Push bar in straight path, shift head back and through'],
    common_mistakes: ['Excessive lumbar extension', 'Bar path drifting forward', 'Flaring elbows excessively'],
    breathing_pattern: 'Inhale and brace before press, exhale at top',
    video_url: null,
    description: 'The barbell overhead press is the foundational vertical pressing movement for shoulder development. Begin with the bar resting on your front deltoids at chin height. Grip just outside shoulder-width with elbows slightly in front of the bar. Take a deep breath, brace your core and glutes, then press the bar straight up while shifting your head back. At lockout, the bar is directly over your heels and your ears are in front of your arms. Lower under control back to the starting position.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Seated Dumbbell Overhead Press',
    name_slug: 'seated-dumbbell-overhead-press',
    aliases: ['dumbbell shoulder press', 'seated OHP'],
    category: 'compound',
    movement_pattern: 'push',
    muscle_group_primary: 'shoulders',
    muscle_groups_secondary: ['triceps'],
    equipment_required: ['dumbbells', 'adjustable_bench'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Start at ear level', 'Press to full extension overhead', 'Control descent', 'Keep core engaged'],
    common_mistakes: ['Pressing forward instead of up', 'Partial range of motion', 'Arching lower back'],
    breathing_pattern: 'Exhale on press, inhale on descent',
    video_url: null,
    description: 'The seated dumbbell overhead press provides independent arm training for shoulder development. Sit on an adjustable bench set to 90 degrees. Hold dumbbells at ear level with elbows bent at 90 degrees and palms facing forward. Press the dumbbells up and slightly inward until arms are fully extended overhead. Lower under control back to the starting position. The seated position reduces lower back stress compared to the standing variation.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Barbell Row',
    name_slug: 'barbell-row',
    aliases: ['bent-over row', 'barbell bent-over row', 'overhand row'],
    category: 'compound',
    movement_pattern: 'pull',
    muscle_group_primary: 'back',
    muscle_groups_secondary: ['biceps', 'rear_deltoids', 'core'],
    equipment_required: ['barbell'],
    equipment_optional: ['straps'],
    difficulty: 'intermediate',
    form_cues: ['Hinge to 45-degree torso angle', 'Drive elbows past torso', 'Squeeze shoulder blades at top', 'Maintain neutral spine'],
    common_mistakes: ['Excessive torso movement', 'Insufficient range of motion', 'Using too much bicep'],
    breathing_pattern: 'Exhale on row, inhale on descent',
    video_url: null,
    description: 'The barbell bent-over row is a fundamental pulling exercise for back thickness. Hinge at the hips to a 45-degree torso angle with a neutral spine. Hold the bar with a double-overhand grip slightly wider than shoulder-width. Drive your elbows back past your torso, rowing the bar to your lower rib cage. Squeeze your shoulder blades together at the top before lowering under control. Keep the torso stable throughout with minimal upper body movement.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Pull-Up',
    name_slug: 'pull-up',
    aliases: ['chinup', 'overhand pull-up'],
    category: 'compound',
    movement_pattern: 'pull',
    muscle_group_primary: 'back',
    muscle_groups_secondary: ['biceps', 'rear_deltoids', 'core'],
    equipment_required: ['pull_up_bar'],
    equipment_optional: ['resistance_band'],
    difficulty: 'intermediate',
    form_cues: ['Start from dead hang', 'Depress shoulder blades before pulling', 'Drive elbows to hips', 'Chin clears bar at top'],
    common_mistakes: ['Kipping excessively', 'Partial range of motion', 'Not using full shoulder depression'],
    breathing_pattern: 'Exhale on ascent, inhale on descent',
    video_url: null,
    description: 'The pull-up is a bodyweight compound movement for upper back and bicep development. Start from a dead hang with hands slightly wider than shoulder-width and a pronated grip. Depress your shoulder blades, then drive your elbows down and back toward your hips, pulling your chin above the bar. Lower with control back to a full dead hang. The pull-up requires significant relative strength and can be scaled with resistance band assistance.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Chin-Up',
    name_slug: 'chin-up',
    aliases: ['supinated pull-up', 'underhand pull-up'],
    category: 'compound',
    movement_pattern: 'pull',
    muscle_group_primary: 'back',
    muscle_groups_secondary: ['biceps', 'core'],
    equipment_required: ['pull_up_bar'],
    equipment_optional: ['resistance_band'],
    difficulty: 'intermediate',
    form_cues: ['Supinated grip shoulder-width', 'Pull elbows down and back', 'Squeeze biceps at top', 'Full dead hang at bottom'],
    common_mistakes: ['Using momentum', 'Partial range of motion', 'Neglecting shoulder blade depression'],
    breathing_pattern: 'Exhale on ascent, inhale on descent',
    video_url: null,
    description: 'The chin-up uses a supinated (underhand) grip, increasing bicep activation compared to the standard pull-up. Grip the bar shoulder-width with palms facing you. From a dead hang, drive your elbows toward your hips and pull your chin above the bar. The supinated position naturally reduces shoulder impingement risk and allows greater elbow flexion, making this an excellent exercise for both back width and bicep development.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Lat Pulldown',
    name_slug: 'lat-pulldown',
    aliases: ['wide grip lat pulldown', 'cable pulldown'],
    category: 'compound',
    movement_pattern: 'pull',
    muscle_group_primary: 'back',
    muscle_groups_secondary: ['biceps', 'rear_deltoids'],
    equipment_required: ['cable_machine', 'lat_pulldown_bar'],
    equipment_optional: ['straps'],
    difficulty: 'beginner',
    form_cues: ['Lean slightly back', 'Drive elbows down and back', 'Touch bar to upper chest', 'Control the return'],
    common_mistakes: ['Pulling behind the neck', 'Using momentum', 'Insufficient range of motion'],
    breathing_pattern: 'Exhale on pull, inhale on return',
    video_url: null,
    description: 'The lat pulldown is a machine-based vertical pulling exercise ideal for building back width. Sit with thighs secured under the pads and grip the bar wider than shoulder-width. Lean slightly back and depress your shoulder blades. Drive your elbows down and back, pulling the bar to your upper chest. Squeeze your lats at the bottom before returning the bar under control. This exercise is an excellent regression for pull-ups and allows easy load adjustment.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Dumbbell Row',
    name_slug: 'dumbbell-row',
    aliases: ['one-arm dumbbell row', 'single-arm row', 'DB row'],
    category: 'compound',
    movement_pattern: 'pull',
    muscle_group_primary: 'back',
    muscle_groups_secondary: ['biceps', 'rear_deltoids'],
    equipment_required: ['dumbbell', 'bench'],
    equipment_optional: ['straps'],
    difficulty: 'beginner',
    form_cues: ['Knee and hand on bench for support', 'Elbow drives back past torso', 'Avoid twisting at top', 'Full stretch at bottom'],
    common_mistakes: ['Rotating hips', 'Not reaching full extension', 'Using only biceps'],
    breathing_pattern: 'Exhale on row, inhale on descent',
    video_url: null,
    description: 'The single-arm dumbbell row allows a greater range of motion than bilateral rows. Place one knee and hand on a bench for support, back parallel to the floor. Grip the dumbbell with your free hand and let it hang at full extension. Drive your elbow back past your torso, pulling the dumbbell to your hip. Squeeze at the top without rotating your hips. Lower under control to a full stretch. This unilateral approach helps address strength imbalances.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Dip',
    name_slug: 'dip',
    aliases: ['parallel bar dip', 'chest dip', 'tricep dip'],
    category: 'compound',
    movement_pattern: 'push',
    muscle_group_primary: 'chest',
    muscle_groups_secondary: ['triceps', 'shoulders'],
    equipment_required: ['dip_bars'],
    equipment_optional: ['dip_belt'],
    difficulty: 'intermediate',
    form_cues: ['Lean forward for chest emphasis', 'Elbows slightly flared', 'Descend until shoulders below elbows', 'Press to full lockout'],
    common_mistakes: ['Insufficient depth', 'Excessively flared elbows causing shoulder strain', 'Kipping'],
    breathing_pattern: 'Inhale on descent, exhale on press',
    video_url: null,
    description: 'Dips are a compound bodyweight pushing exercise for chest and tricep development. Mount the parallel bars and lean forward slightly to emphasize the chest. Lower yourself under control until your shoulders are below your elbows or you feel a stretch in your chest. Press back to full lockout. Forward lean increases chest activation; a vertical torso shifts emphasis to the triceps. Add weight via a dip belt for progression.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Dumbbell Bench Press',
    name_slug: 'dumbbell-bench-press',
    aliases: ['DB bench press', 'flat dumbbell press'],
    category: 'compound',
    movement_pattern: 'push',
    muscle_group_primary: 'chest',
    muscle_groups_secondary: ['triceps', 'shoulders'],
    equipment_required: ['dumbbells', 'bench'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Start with dumbbells at chest level', 'Press up and slightly inward', 'Full extension at top', 'Controlled descent with full stretch'],
    common_mistakes: ['Not reaching full range of motion', 'Uneven pressing', 'Wrists bending back'],
    breathing_pattern: 'Inhale before descent, exhale on press',
    video_url: null,
    description: 'The dumbbell bench press offers greater range of motion than the barbell variation and addresses unilateral strength imbalances. Lie on a flat bench with dumbbells at chest level, elbows bent at 45-75 degrees. Press the dumbbells up and slightly inward until arms are extended, then lower with control until you feel a full chest stretch. Dumbbells allow each arm to move independently, reducing the bar path restrictions of the barbell version.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Cable Row',
    name_slug: 'cable-row',
    aliases: ['seated cable row', 'low cable row'],
    category: 'compound',
    movement_pattern: 'pull',
    muscle_group_primary: 'back',
    muscle_groups_secondary: ['biceps', 'rear_deltoids'],
    equipment_required: ['cable_machine'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Sit upright with slight lean forward', 'Drive elbows back past torso', 'Squeeze shoulder blades together', 'Keep chest up'],
    common_mistakes: ['Excessive torso momentum', 'Rounded lower back', 'Not fully retracting shoulder blades'],
    breathing_pattern: 'Exhale on row, inhale on return',
    video_url: null,
    description: 'The seated cable row provides constant tension throughout the pulling movement for back thickness. Sit at the cable row station with feet on the pads and a slight forward lean at the start. Grip the handle and drive your elbows back past your torso, squeezing your shoulder blades together. Hold briefly at the peak contraction before returning under control to a full stretch. Maintain an upright torso during the pulling phase.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Hip Thrust',
    name_slug: 'hip-thrust',
    aliases: ['barbell hip thrust', 'glute bridge'],
    category: 'compound',
    movement_pattern: 'hinge',
    muscle_group_primary: 'glutes',
    muscle_groups_secondary: ['hamstrings', 'core'],
    equipment_required: ['barbell', 'bench'],
    equipment_optional: ['hip_pad', 'belt'],
    difficulty: 'intermediate',
    form_cues: ['Upper back on bench edge', 'Drive through heels', 'Squeeze glutes at top', 'Neutral spine at lockout'],
    common_mistakes: ['Hyperextending lumbar spine at top', 'Not achieving full hip extension', 'Bar rolling forward'],
    breathing_pattern: 'Exhale at top of thrust, inhale on descent',
    video_url: null,
    description: 'The barbell hip thrust is the premier exercise for glute development. Sit with your upper back against a bench, barbell across your hips. Plant feet flat on the floor hip-width apart. Drive through your heels to extend your hips toward the ceiling, squeezing your glutes hard at the top. Your torso should be parallel to the floor at the peak position with a neutral spine. Lower under control and repeat. Use a pad to protect your hips from bar pressure.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Goblet Squat',
    name_slug: 'goblet-squat',
    aliases: ['kettlebell squat'],
    category: 'compound',
    movement_pattern: 'squat',
    muscle_group_primary: 'quads',
    muscle_groups_secondary: ['glutes', 'core'],
    equipment_required: ['dumbbell'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Hold dumbbell vertically at chest', 'Elbows inside knees at bottom', 'Upright torso throughout', 'Full depth'],
    common_mistakes: ['Not reaching full depth', 'Heels rising', 'Forward lean'],
    breathing_pattern: 'Inhale before descent, exhale at top',
    video_url: null,
    description: 'The goblet squat is an excellent introductory squat variation that reinforces proper mechanics. Hold a dumbbell or kettlebell vertically at chest height. Squat down until your elbows touch the inside of your knees, keeping your torso upright. The counterbalance of the weight naturally promotes a vertical torso and deep squat position. Drive through the floor to return to standing. Ideal for beginners learning squat mechanics.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Bulgarian Split Squat',
    name_slug: 'bulgarian-split-squat',
    aliases: ['rear foot elevated split squat', 'RFESS'],
    category: 'compound',
    movement_pattern: 'squat',
    muscle_group_primary: 'quads',
    muscle_groups_secondary: ['glutes', 'hamstrings', 'core'],
    equipment_required: ['dumbbells', 'bench'],
    equipment_optional: [],
    difficulty: 'intermediate',
    form_cues: ['Rear foot elevated on bench', 'Vertical shin on front leg', 'Descend straight down', 'Full range of motion'],
    common_mistakes: ['Stance too short causing forward knee travel', 'Leaning excessively forward', 'Using arms for balance'],
    breathing_pattern: 'Inhale before descent, exhale on rise',
    video_url: null,
    description: 'The Bulgarian split squat is a unilateral lower body exercise that builds quad and glute strength while improving hip flexibility. Place your rear foot on a bench hip height behind you. Stand on your front leg with a dumbbell in each hand. Descend by dropping your rear knee toward the floor, keeping the front shin as vertical as possible. Drive through your front foot to return to the start. This exercise exposes and corrects bilateral strength imbalances.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Leg Press',
    name_slug: 'leg-press',
    aliases: ['machine leg press', '45 degree leg press'],
    category: 'compound',
    movement_pattern: 'squat',
    muscle_group_primary: 'quads',
    muscle_groups_secondary: ['glutes', 'hamstrings'],
    equipment_required: ['leg_press_machine'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Feet shoulder-width on platform', 'Lower until 90 degree knee bend', 'Do not lock out at top', 'Keep lower back flat on pad'],
    common_mistakes: ['Too shallow a range of motion', 'Feet too low causing knee travel beyond toes', 'Locking knees at top'],
    breathing_pattern: 'Inhale on descent, exhale on press',
    video_url: null,
    description: 'The leg press is a machine-based compound exercise for overall quad development. Sit in the machine with your back flat against the pad. Place feet shoulder-width apart on the platform. Lower the sled until your knees reach approximately 90 degrees, then press back to near lockout. The leg press is joint-friendly and allows significant load. Foot position affects muscle emphasis: higher feet recruit more glutes and hamstrings, lower placement targets the quads.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Nordic Hamstring Curl',
    name_slug: 'nordic-hamstring-curl',
    aliases: ['Nordic curl', 'natural leg curl', 'Russian leg curl'],
    category: 'compound',
    movement_pattern: 'hinge',
    muscle_group_primary: 'hamstrings',
    muscle_groups_secondary: ['glutes', 'core'],
    equipment_required: ['nordic_curl_bench'],
    equipment_optional: [],
    difficulty: 'advanced',
    form_cues: ['Ankles secured, knees hip-width', 'Maintain rigid torso', 'Lower slowly and controlled', 'Push up with hands at bottom if needed'],
    common_mistakes: ['Hips flexing during descent', 'Descending too quickly', 'Insufficient range of motion'],
    breathing_pattern: 'Inhale at top, exhale on return',
    video_url: null,
    description: 'The Nordic hamstring curl is one of the most effective eccentric hamstring exercises for injury prevention and strength. Kneel with ankles secured, and lower yourself toward the floor as slowly as possible by eccentrically contracting your hamstrings. Use your hands to push off the floor at the bottom and return to the start. The extreme eccentric demand makes this highly effective for hamstring hypertrophy and reducing injury risk. Beginners may use bands for assistance.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Leg Curl',
    name_slug: 'leg-curl',
    aliases: ['lying leg curl', 'hamstring curl', 'machine leg curl'],
    category: 'isolation',
    movement_pattern: 'hinge',
    muscle_group_primary: 'hamstrings',
    muscle_groups_secondary: ['calves'],
    equipment_required: ['leg_curl_machine'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Lie face down with pad behind ankles', 'Curl heels toward glutes', 'Squeeze at top', 'Lower under control'],
    common_mistakes: ['Hips rising off pad', 'Using momentum', 'Insufficient range of motion'],
    breathing_pattern: 'Exhale on curl, inhale on return',
    video_url: null,
    description: 'The lying leg curl is an isolation exercise targeting the hamstrings through knee flexion. Lie face down on the machine with the roller pad positioned just above your ankles. Curl your heels toward your glutes, squeezing the hamstrings hard at the top. Lower under control, resisting the weight throughout. This exercise provides direct hamstring isolation when full hip extension exercises may not adequately target the distal hamstring.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Leg Extension',
    name_slug: 'leg-extension',
    aliases: ['machine leg extension', 'quad extension'],
    category: 'isolation',
    movement_pattern: 'squat',
    muscle_group_primary: 'quads',
    muscle_groups_secondary: [],
    equipment_required: ['leg_extension_machine'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Pad just above ankles', 'Extend to full lockout', 'Squeeze quads at top', 'Control descent'],
    common_mistakes: ['Using momentum', 'Not reaching full extension', 'Excessive load causing knee pain'],
    breathing_pattern: 'Exhale on extension, inhale on return',
    video_url: null,
    description: 'The leg extension is an isolation exercise for the quadriceps. Sit in the machine with the pad positioned just above your ankles. Extend your legs to full lockout, squeezing your quads hard at the top before lowering under control. This exercise is useful for direct quad isolation, particularly for developing the vastus medialis. Use controlled tempo to maximize tension and minimize joint stress.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Calf Raise',
    name_slug: 'calf-raise',
    aliases: ['standing calf raise', 'gastroc raise'],
    category: 'isolation',
    movement_pattern: 'push',
    muscle_group_primary: 'calves',
    muscle_groups_secondary: [],
    equipment_required: [],
    equipment_optional: ['calf_raise_machine', 'dumbbells'],
    difficulty: 'beginner',
    form_cues: ['Full range from stretch to squeeze', 'Pause at top', 'Controlled descent', 'Full heel drop at bottom'],
    common_mistakes: ['Partial range of motion', 'Bouncing at bottom', 'Rushing through reps'],
    breathing_pattern: 'Exhale on raise, inhale on descent',
    video_url: null,
    description: 'The standing calf raise targets the gastrocnemius through plantar flexion. Stand with the balls of your feet on a raised surface and heels hanging off the edge. Lower your heels to a full stretch, then rise up onto your tiptoes as high as possible, squeezing the calves. Pause at the top before lowering under control. Perform with a straight knee to emphasize the gastrocnemius, or a bent knee to emphasize the soleus.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Seated Calf Raise',
    name_slug: 'seated-calf-raise',
    aliases: ['soleus raise'],
    category: 'isolation',
    movement_pattern: 'push',
    muscle_group_primary: 'calves',
    muscle_groups_secondary: [],
    equipment_required: ['seated_calf_raise_machine'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Knees bent 90 degrees', 'Full range from stretch to squeeze', 'Pause at top', 'Slow controlled descent'],
    common_mistakes: ['Partial range of motion', 'Bouncing', 'Insufficient pause at top'],
    breathing_pattern: 'Exhale on raise, inhale on descent',
    video_url: null,
    description: 'The seated calf raise targets the soleus muscle, which lies beneath the gastrocnemius. The bent-knee position removes the gastrocnemius from the movement, isolating the soleus. Sit with the pad resting on your lower thighs, balls of feet on the platform. Lower your heels to a full stretch, then rise as high as possible, squeezing the calves. The soleus is primarily a slow-twitch muscle that responds well to higher rep ranges.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Plank',
    name_slug: 'plank',
    aliases: ['front plank', 'prone plank'],
    category: 'isolation',
    movement_pattern: 'isometric',
    muscle_group_primary: 'core',
    muscle_groups_secondary: ['shoulders', 'glutes'],
    equipment_required: [],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Forearms on floor, elbows under shoulders', 'Body in straight line', 'Squeeze glutes and core', 'Breathe steadily'],
    common_mistakes: ['Hips sagging', 'Hips too high', 'Holding breath'],
    breathing_pattern: 'Steady breathing throughout hold',
    video_url: null,
    description: 'The plank is a fundamental isometric core exercise. Support yourself on your forearms and toes with your body forming a straight line from head to heels. Engage your core by drawing your navel toward your spine, squeeze your glutes, and maintain a rigid body position. Breathe steadily throughout the hold. Progress by increasing hold duration or adding movement challenges like shoulder taps or leg lifts.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Ab Wheel Rollout',
    name_slug: 'ab-wheel-rollout',
    aliases: ['wheel rollout', 'ab roller'],
    category: 'isolation',
    movement_pattern: 'isometric',
    muscle_group_primary: 'core',
    muscle_groups_secondary: ['shoulders', 'lats'],
    equipment_required: ['ab_wheel'],
    equipment_optional: [],
    difficulty: 'intermediate',
    form_cues: ['Start kneeling', 'Maintain hollow body position', 'Roll out until hips extend', 'Engage lats to return'],
    common_mistakes: ['Hips dropping during rollout', 'Going beyond ability level', 'Using only arms'],
    breathing_pattern: 'Exhale on rollout, inhale on return',
    video_url: null,
    description: 'The ab wheel rollout is an advanced anti-extension core exercise. Start kneeling with the ab wheel in front of you. Roll forward, maintaining a hollow body position by engaging your core and keeping your hips from sagging. Extend as far as you can control, then use your lats and core to pull back to the start. This exercise develops exceptional anterior core strength and stability. Begin with partial rollouts and progress to full extension over time.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Hanging Leg Raise',
    name_slug: 'hanging-leg-raise',
    aliases: ['hanging knee raise', 'captain chair leg raise'],
    category: 'isolation',
    movement_pattern: 'rotation',
    muscle_group_primary: 'core',
    muscle_groups_secondary: ['hip_flexors'],
    equipment_required: ['pull_up_bar'],
    equipment_optional: [],
    difficulty: 'intermediate',
    form_cues: ['Dead hang position', 'Curl pelvis up as legs rise', 'Slow controlled descent', 'Avoid swinging'],
    common_mistakes: ['Swinging momentum', 'Not curling pelvis', 'Letting legs drop uncontrolled'],
    breathing_pattern: 'Exhale on raise, inhale on descent',
    video_url: null,
    description: 'The hanging leg raise is an effective lower abdominal exercise. Hang from a pull-up bar with a firm grip. Raise your legs by first curling your pelvis, then bringing your legs toward your chest. The key is initiating with pelvic tilt rather than just lifting from the hips. Lower under control without swinging. Beginners can start with bent-knee raises and progress to straight-leg variations.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Russian Twist',
    name_slug: 'russian-twist',
    aliases: ['seated twist'],
    category: 'isolation',
    movement_pattern: 'rotation',
    muscle_group_primary: 'core',
    muscle_groups_secondary: ['obliques'],
    equipment_required: [],
    equipment_optional: ['weight_plate', 'medicine_ball'],
    difficulty: 'beginner',
    form_cues: ['Sit at 45 degree angle', 'Rotate from thorax, not arms', 'Keep feet off ground for difficulty', 'Control speed'],
    common_mistakes: ['Rotating with arms only', 'Losing spinal alignment', 'Moving too quickly'],
    breathing_pattern: 'Exhale on twist, steady breathing',
    video_url: null,
    description: 'The Russian twist is a rotational core exercise targeting the obliques. Sit with your knees bent and feet either on the floor or elevated. Lean back to roughly 45 degrees, keeping your spine neutral. Clasp your hands together and rotate your torso from side to side, touching the floor beside each hip. Add a weight plate or medicine ball for increased resistance. Focus on rotating from the thorax rather than just swinging your arms.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Power Clean',
    name_slug: 'power-clean',
    aliases: ['hang power clean', 'clean pull'],
    category: 'olympic',
    movement_pattern: 'hinge',
    muscle_group_primary: 'full_body',
    muscle_groups_secondary: ['hamstrings', 'glutes', 'back', 'shoulders', 'core'],
    equipment_required: ['barbell'],
    equipment_optional: ['chalk'],
    difficulty: 'advanced',
    form_cues: ['Setup like a deadlift', 'Aggressive triple extension at hips, knees, ankles', 'High pull with elbows up', 'Receive bar in quarter squat with elbows through'],
    common_mistakes: ['Pulling with arms early', 'Insufficient hip extension', 'Not getting under the bar'],
    breathing_pattern: 'Inhale before lift, exhale after catch',
    video_url: null,
    description: 'The power clean is an Olympic weightlifting derivative that develops total body power. Begin with the bar on the floor in a deadlift-like setup. Initiate with a leg-driven pull off the floor, accelerating the bar through the knee. At hip contact, explosively extend the hips, knees, and ankles while shrugging and pulling the bar high. Drop under the bar to receive it in a quarter-squat position with elbows punched through to the rack position.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Box Jump',
    name_slug: 'box-jump',
    aliases: ['plyometric box jump'],
    category: 'plyometric',
    movement_pattern: 'squat',
    muscle_group_primary: 'quads',
    muscle_groups_secondary: ['glutes', 'calves', 'core'],
    equipment_required: ['plyometric_box'],
    equipment_optional: [],
    difficulty: 'intermediate',
    form_cues: ['Counter movement with arm swing', 'Triple extension at takeoff', 'Soft landing in quarter squat', 'Step down, do not jump off'],
    common_mistakes: ['Landing with stiff knees', 'Jumping off box risking ankle injury', 'Too high a box for current ability'],
    breathing_pattern: 'Exhale at takeoff, steady breathing',
    video_url: null,
    description: 'The box jump develops lower body power and explosiveness. Stand facing a sturdy plyometric box. Perform a brief countermovement by bending your knees and swinging your arms back, then explosively jump onto the box by extending your hips, knees, and ankles. Land softly in a quarter-squat position to absorb impact. Step down from the box rather than jumping to reduce cumulative landing stress. Progress by increasing box height as power improves.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Dumbbell Lateral Raise',
    name_slug: 'dumbbell-lateral-raise',
    aliases: ['lateral raise', 'DB side raise'],
    category: 'isolation',
    movement_pattern: 'push',
    muscle_group_primary: 'shoulders',
    muscle_groups_secondary: [],
    equipment_required: ['dumbbells'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Slight forward lean', 'Lead with elbows', 'Raise to shoulder height only', 'Thumbs slightly down'],
    common_mistakes: ['Using momentum', 'Raising above shoulder height', 'Shrugging shoulders'],
    breathing_pattern: 'Exhale on raise, inhale on descent',
    video_url: null,
    description: 'The dumbbell lateral raise isolates the medial deltoid for shoulder width. Stand with dumbbells at your sides and a slight forward lean at the hips. Raise the dumbbells laterally with a slight internal rotation (thumbs slightly lower than pinkies), leading with your elbows, until arms are parallel to the floor. Avoid shrugging your traps as you raise. Lower under control. Use lighter weights with strict form to maximize medial delt activation.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Face Pull',
    name_slug: 'face-pull',
    aliases: ['cable face pull', 'rear delt pull'],
    category: 'isolation',
    movement_pattern: 'pull',
    muscle_group_primary: 'shoulders',
    muscle_groups_secondary: ['rear_deltoids', 'traps', 'rotator_cuff'],
    equipment_required: ['cable_machine', 'rope_attachment'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Pull to forehead level', 'Externally rotate at end range', 'Elbows stay high', 'Neutral spine'],
    common_mistakes: ['Pulling too low', 'Insufficient external rotation', 'Using too much weight'],
    breathing_pattern: 'Exhale on pull, inhale on return',
    video_url: null,
    description: 'The face pull targets the rear deltoids and external rotators for shoulder health and posture. Set the cable at upper chest or forehead height with a rope attachment. Grip the rope with both hands and pull it toward your forehead, separating the ends and externally rotating your shoulders at end range. Keep your elbows high throughout. Face pulls are essential for shoulder health, counteracting the internal rotation from bench pressing and strengthen often neglected posterior shoulder muscles.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Barbell Curl',
    name_slug: 'barbell-curl',
    aliases: ['bicep curl', 'standing curl'],
    category: 'isolation',
    movement_pattern: 'pull',
    muscle_group_primary: 'biceps',
    muscle_groups_secondary: ['forearms'],
    equipment_required: ['barbell'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Keep elbows pinned to sides', 'Full range of motion', 'Squeeze bicep at top', 'Controlled lowering'],
    common_mistakes: ['Swinging body', 'Elbow drifting forward at top', 'Partial range of motion'],
    breathing_pattern: 'Exhale on curl, inhale on descent',
    video_url: null,
    description: 'The barbell curl is a classic bicep isolation exercise. Stand with feet shoulder-width apart holding a barbell with a supinated grip at hip height. Keep your elbows tucked to your sides and curl the bar toward your shoulders, squeezing the biceps hard at the top. Lower under control through a full range of motion to a complete elbow extension. Avoid swinging your body or allowing your elbows to drift forward, which shifts load away from the biceps.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Dumbbell Curl',
    name_slug: 'dumbbell-curl',
    aliases: ['alternating dumbbell curl', 'DB curl'],
    category: 'isolation',
    movement_pattern: 'pull',
    muscle_group_primary: 'biceps',
    muscle_groups_secondary: [],
    equipment_required: ['dumbbells'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Supinate wrist as you curl', 'Full extension at bottom', 'Peak squeeze at top', 'Keep elbows stable'],
    common_mistakes: ['Not supinating wrist', 'Using momentum', 'Elbows drifting forward'],
    breathing_pattern: 'Exhale on curl, inhale on descent',
    video_url: null,
    description: 'The dumbbell curl allows supination throughout the range of motion, increasing bicep activation. Stand with dumbbells at your sides with palms facing your body. As you curl, rotate your wrist so your palm faces up by the time the dumbbell reaches shoulder height. Squeeze the bicep hard at the top before lowering under control, pronating back to the starting position. Can be performed alternating or simultaneously.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Skull Crusher',
    name_slug: 'skull-crusher',
    aliases: ['lying tricep extension', 'EZ bar skull crusher'],
    category: 'isolation',
    movement_pattern: 'push',
    muscle_group_primary: 'triceps',
    muscle_groups_secondary: [],
    equipment_required: ['barbell', 'bench'],
    equipment_optional: [],
    difficulty: 'intermediate',
    form_cues: ['Lower bar to forehead level', 'Elbows stationary', 'Extend to full lockout', 'Control the descent'],
    common_mistakes: ['Elbows flaring out', 'Moving upper arms', 'Going too heavy causing elbow pain'],
    breathing_pattern: 'Inhale on descent, exhale on extension',
    video_url: null,
    description: 'The skull crusher is an isolation exercise targeting all three heads of the triceps. Lie on a bench with a barbell or EZ bar, arms extended overhead. Keeping your upper arms perpendicular to the floor and elbows pointing toward the ceiling, lower the bar toward your forehead. Extend back to lockout by contracting the triceps. The EZ bar variation reduces wrist stress. Keep elbows from flaring out to maintain tricep tension throughout.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Tricep Pushdown',
    name_slug: 'tricep-pushdown',
    aliases: ['cable pushdown', 'tricep cable extension'],
    category: 'isolation',
    movement_pattern: 'push',
    muscle_group_primary: 'triceps',
    muscle_groups_secondary: [],
    equipment_required: ['cable_machine'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Elbows pinned to sides', 'Push to full extension', 'Squeeze at bottom', 'Control the return'],
    common_mistakes: ['Flaring elbows', 'Using body weight to push down', 'Partial range of motion'],
    breathing_pattern: 'Exhale on pushdown, inhale on return',
    video_url: null,
    description: 'The tricep pushdown is a cable exercise providing constant tension on the triceps. Set the cable machine with a bar or rope attachment at head height. Grip the attachment with elbows bent and pinned to your sides. Push the weight down by extending your elbows until fully locked out. Squeeze your triceps hard at the bottom before returning under control. Keep your upper arms stationary throughout to isolate the triceps.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Incline Dumbbell Curl',
    name_slug: 'incline-dumbbell-curl',
    aliases: ['incline curl', 'spider curl variation'],
    category: 'isolation',
    movement_pattern: 'pull',
    muscle_group_primary: 'biceps',
    muscle_groups_secondary: [],
    equipment_required: ['dumbbells', 'incline_bench'],
    equipment_optional: [],
    difficulty: 'intermediate',
    form_cues: ['Lie back on incline bench', 'Arms hang straight at shoulder level', 'Curl with supination', 'Maintain shoulder position'],
    common_mistakes: ['Shoulders drifting forward', 'Using momentum', 'Partial range of motion'],
    breathing_pattern: 'Exhale on curl, inhale on descent',
    video_url: null,
    description: 'The incline dumbbell curl stretches the long head of the bicep at the start position, increasing the range of motion and peak contraction. Lie back on a 45-60 degree incline bench with arms hanging straight down from the shoulder joint. Curl the dumbbells by supinating your wrists and contracting the biceps, then lower to a full dead hang. The incline position creates a greater stretch on the long head than a standard standing curl.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Farmer Walk',
    name_slug: 'farmer-walk',
    aliases: ["farmer's carry", 'loaded carry'],
    category: 'compound',
    movement_pattern: 'carry',
    muscle_group_primary: 'full_body',
    muscle_groups_secondary: ['core', 'traps', 'forearms', 'glutes'],
    equipment_required: ['dumbbells'],
    equipment_optional: ['trap_bar', 'farmer_walk_handles'],
    difficulty: 'beginner',
    form_cues: ['Stand tall, shoulders back', 'Grip tight throughout', 'Short controlled steps', 'Breathe steadily'],
    common_mistakes: ['Leaning to one side', 'Loose grip', 'Looking down'],
    breathing_pattern: 'Steady breathing throughout',
    video_url: null,
    description: 'The farmer walk is a loaded carry exercise that builds total body strength, core stability, and grip endurance. Pick up heavy dumbbells or farmer walk handles and stand tall with shoulders pulled back. Walk with short, controlled steps for a designated distance or time, maintaining an upright posture throughout. Avoid lateral lean, which indicates the weight is too heavy. An excellent exercise for functional strength, cardiovascular conditioning, and grip development.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Kettlebell Swing',
    name_slug: 'kettlebell-swing',
    aliases: ['KB swing', 'Russian kettlebell swing'],
    category: 'compound',
    movement_pattern: 'hinge',
    muscle_group_primary: 'glutes',
    muscle_groups_secondary: ['hamstrings', 'core', 'back', 'shoulders'],
    equipment_required: ['kettlebell'],
    equipment_optional: [],
    difficulty: 'intermediate',
    form_cues: ['Hinge not squat at bottom', 'Snap hips at top', 'Shoulders packed down', 'Grip tight throughout'],
    common_mistakes: ['Squatting the movement', 'Using arms to pull bell up', 'Hyperextending lower back at top'],
    breathing_pattern: 'Exhale at top of swing, inhale during backswing',
    video_url: null,
    description: 'The kettlebell swing is a ballistic hip hinge exercise developing posterior chain power and cardiovascular conditioning. Stand over the kettlebell, hinge at the hips to grip it, and hike it back between your legs. Snap your hips forward explosively, projecting the bell to shoulder height. Let it swing back between your legs as you hinge again. The movement is powered entirely by the hips, not the arms. Maintain a flat back and packed shoulders throughout.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Turkish Get-Up',
    name_slug: 'turkish-get-up',
    aliases: ['TGU', 'get-up'],
    category: 'compound',
    movement_pattern: 'carry',
    muscle_group_primary: 'full_body',
    muscle_groups_secondary: ['core', 'shoulders', 'glutes', 'hips'],
    equipment_required: ['kettlebell'],
    equipment_optional: [],
    difficulty: 'advanced',
    form_cues: ['Eyes on bell throughout', 'Move deliberately through each step', 'Elbow straight, never lock out', 'Hips up as high as possible in bridge'],
    common_mistakes: ['Moving too quickly', 'Taking eyes off bell', 'Skipping transitions'],
    breathing_pattern: 'Steady breathing throughout, never hold breath',
    video_url: null,
    description: 'The Turkish get-up is a complex movement that challenges total body stability, mobility, and strength. Lying on your back, press a kettlebell to arm lockout and complete a sequenced series of movements from lying to standing while keeping the bell overhead. The movement includes a roll-to-elbow, bridge, sweep-through to kneeling, and standing. It develops shoulder stability, rotational core strength, and hip mobility simultaneously. Master each segment separately before performing the full movement.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Push-Up',
    name_slug: 'push-up',
    aliases: ['press-up', 'floor push-up'],
    category: 'compound',
    movement_pattern: 'push',
    muscle_group_primary: 'chest',
    muscle_groups_secondary: ['triceps', 'shoulders', 'core'],
    equipment_required: [],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Body in straight line', 'Elbows 45-60 degrees from torso', 'Chest touches floor', 'Full extension at top'],
    common_mistakes: ['Sagging hips', 'Flared elbows', 'Partial range of motion'],
    breathing_pattern: 'Inhale on descent, exhale on press',
    video_url: null,
    description: 'The push-up is the fundamental bodyweight pressing exercise. Start in a high plank with hands slightly wider than shoulder-width. Lower your chest to the floor by bending your elbows at 45-60 degrees from your torso, maintaining a rigid body position. Press back to the start with full elbow extension. Scale difficulty by elevating your hands (easier) or feet (harder), or by adding weight. Push-ups also train core stability through the rigid plank position.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Inverted Row',
    name_slug: 'inverted-row',
    aliases: ['bodyweight row', 'Australian pull-up'],
    category: 'compound',
    movement_pattern: 'pull',
    muscle_group_primary: 'back',
    muscle_groups_secondary: ['biceps', 'core'],
    equipment_required: ['barbell', 'squat_rack'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Body straight from head to heels', 'Pull chest to bar', 'Retract shoulder blades', 'Control descent'],
    common_mistakes: ['Hips drooping', 'Only pulling with arms', 'Partial range of motion'],
    breathing_pattern: 'Exhale on pull, inhale on descent',
    video_url: null,
    description: 'The inverted row is a bodyweight horizontal pulling exercise. Set a barbell in a rack at waist height. Hang beneath it with hands shoulder-width apart and body straight. Pull your chest up to the bar by retracting your shoulder blades and driving your elbows back. Lower under control to a dead hang. Adjust difficulty by changing foot position: feet further out (easier) or closer in (harder). An excellent progression exercise toward the barbell row.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Running',
    name_slug: 'running',
    aliases: ['jogging', 'treadmill running'],
    category: 'cardio',
    movement_pattern: null,
    muscle_group_primary: 'full_body',
    muscle_groups_secondary: ['quads', 'hamstrings', 'calves', 'core'],
    equipment_required: [],
    equipment_optional: ['treadmill'],
    difficulty: 'beginner',
    form_cues: ['Midfoot strike under center of mass', 'Relaxed shoulders and arms at 90 degrees', 'Slight forward lean', 'Controlled breathing rhythm'],
    common_mistakes: ['Overstriding with heel strike', 'Excessive vertical oscillation', 'Tensing upper body'],
    breathing_pattern: 'Rhythmic breathing, typically 2-3 steps per breath',
    video_url: null,
    description: 'Running is the most accessible cardiovascular exercise for improving aerobic capacity and overall conditioning. Focus on landing with your foot under your center of mass, not in front of it. Keep your arms relaxed at 90 degrees, shoulders down, and a slight forward lean from the ankles. Establish a rhythmic breathing pattern and build volume gradually. Beginners should use a run-walk interval approach before progressing to continuous running.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Hip Flexor Stretch',
    name_slug: 'hip-flexor-stretch',
    aliases: ['kneeling lunge stretch', 'couch stretch'],
    category: 'mobility',
    movement_pattern: null,
    muscle_group_primary: 'full_body',
    muscle_groups_secondary: ['quads'],
    equipment_required: [],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Kneeling lunge position', 'Posterior pelvic tilt', 'Reach arm overhead for added stretch', 'Breathe into the stretch'],
    common_mistakes: ['Anterior pelvic tilt negating stretch', 'Not holding long enough', 'Compressing lower back'],
    breathing_pattern: 'Deep diaphragmatic breathing throughout hold',
    video_url: null,
    description: 'The hip flexor stretch addresses tightness in the hip flexors and psoas, commonly shortened from prolonged sitting. Kneel on one knee in a lunge position. Tuck your pelvis under (posterior tilt) to prevent lumbar compensation. Drive your hip forward while maintaining the pelvic tuck. For increased intensity, reach the arm on the kneeling side overhead and side-bend away. Hold each side for 60-90 seconds with deep breathing.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Thoracic Rotation Stretch',
    name_slug: 'thoracic-rotation-stretch',
    aliases: ['T-spine rotation', 'thread the needle'],
    category: 'mobility',
    movement_pattern: 'rotation',
    muscle_group_primary: 'back',
    muscle_groups_secondary: ['core'],
    equipment_required: [],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Start on hands and knees', 'Keep hips level', 'Rotate through thoracic spine', 'Follow hand with eyes'],
    common_mistakes: ['Rotating from the lumbar spine', 'Moving hips', 'Holding breath'],
    breathing_pattern: 'Exhale into rotation, inhale to return',
    video_url: null,
    description: 'The thoracic rotation stretch improves rotational mobility in the upper back, which is critical for healthy movement in pressing, rowing, and sport. Begin on all fours. Place one hand behind your head and rotate your elbow toward the ceiling, opening your chest. Focus on rotating through the thoracic spine while keeping your hips level and lumbar spine neutral. Follow your elbow with your eyes to maximize the range. Perform 10-15 controlled repetitions per side.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Good Morning',
    name_slug: 'good-morning',
    aliases: ['barbell good morning'],
    category: 'compound',
    movement_pattern: 'hinge',
    muscle_group_primary: 'hamstrings',
    muscle_groups_secondary: ['glutes', 'back', 'core'],
    equipment_required: ['barbell'],
    equipment_optional: [],
    difficulty: 'intermediate',
    form_cues: ['Bar on upper traps like a squat', 'Hinge with soft knee bend', 'Push hips back until hamstring stretch', 'Return by driving hips forward'],
    common_mistakes: ['Rounding lower back', 'Bending knees too much', 'Excessive load'],
    breathing_pattern: 'Inhale before hinge, exhale on return',
    video_url: null,
    description: 'The good morning is a hip hinge exercise that targets the posterior chain with the barbell across the upper back. Stand with a barbell on your upper traps as you would for a squat. With a slight knee bend, hinge forward by pushing your hips back until you feel a strong hamstring stretch or your torso is roughly parallel to the floor. Drive your hips forward to return to standing. Excellent for posterior chain development and spinal erector strengthening.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Glute Kickback',
    name_slug: 'glute-kickback',
    aliases: ['cable kickback', 'donkey kick'],
    category: 'isolation',
    movement_pattern: 'hinge',
    muscle_group_primary: 'glutes',
    muscle_groups_secondary: ['hamstrings'],
    equipment_required: ['cable_machine'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Hinge at hips with flat back', 'Drive heel toward ceiling', 'Squeeze glute at top', 'Keep core tight'],
    common_mistakes: ['Rotating hips', 'Compensating with lower back', 'Not achieving full hip extension'],
    breathing_pattern: 'Exhale on kick, inhale on return',
    video_url: null,
    description: 'The cable glute kickback isolates the gluteus maximus through hip extension. Attach an ankle strap to a low cable pulley. Facing the machine, hinge slightly at the hips and grip for balance. Drive your working leg back and up by extending the hip, squeezing the glute hard at the top. Lower under control. The cable provides constant tension throughout the range of motion. Keep the working leg relatively straight to minimize hamstring involvement.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Hammer Curl',
    name_slug: 'hammer-curl',
    aliases: ['neutral grip curl', 'DB hammer curl'],
    category: 'isolation',
    movement_pattern: 'pull',
    muscle_group_primary: 'biceps',
    muscle_groups_secondary: ['forearms'],
    equipment_required: ['dumbbells'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Neutral grip throughout', 'Elbows pinned to sides', 'Full range of motion', 'Controlled descent'],
    common_mistakes: ['Supinating wrist', 'Using momentum', 'Elbows drifting forward'],
    breathing_pattern: 'Exhale on curl, inhale on descent',
    video_url: null,
    description: 'The hammer curl targets the brachialis and brachioradialis with a neutral (hammer) grip position throughout the movement. Stand with dumbbells at your sides, palms facing your body. Curl both dumbbells simultaneously while maintaining the neutral grip. Squeeze the biceps and brachialis at the top before lowering under control. The neutral grip places different stress on the elbow flexors compared to standard curls, making this an excellent complement for arm development.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Reverse Curl',
    name_slug: 'reverse-curl',
    aliases: ['pronated curl', 'overhand curl'],
    category: 'isolation',
    movement_pattern: 'pull',
    muscle_group_primary: 'forearms',
    muscle_groups_secondary: ['biceps'],
    equipment_required: ['barbell'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Pronated grip (overhand)', 'Keep wrists straight', 'Full range of motion', 'Controlled tempo'],
    common_mistakes: ['Wrists breaking during curl', 'Using momentum', 'Partial range of motion'],
    breathing_pattern: 'Exhale on curl, inhale on descent',
    video_url: null,
    description: 'The reverse curl uses a pronated grip to target the brachioradialis and forearm extensors. Hold a barbell with an overhand grip at hip width. Curl the bar toward your shoulders while maintaining straight wrists throughout. The pronated position drastically reduces bicep involvement and transfers load to the brachioradialis. Lower under control. This exercise is excellent for developing forearm size and grip strength, and helps balance elbow flexor development.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Cable Fly',
    name_slug: 'cable-fly',
    aliases: ['cable crossover', 'pec fly'],
    category: 'isolation',
    movement_pattern: 'push',
    muscle_group_primary: 'chest',
    muscle_groups_secondary: [],
    equipment_required: ['cable_machine'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Slight forward lean', 'Maintain soft elbow bend', 'Sweep arms in arc motion', 'Squeeze pecs at center'],
    common_mistakes: ['Bending elbows too much turning it into a press', 'Losing shoulder blade position', 'Using too much weight'],
    breathing_pattern: 'Exhale on fly, inhale on return',
    video_url: null,
    description: 'The cable fly provides constant tension on the pectoralis major throughout the entire range of motion. Set dual cables at chest height. Stand in the center with a slight forward lean and soft elbow bend. Sweep your arms in an arcing motion until your hands meet in front of your chest, squeezing your pecs at the peak contraction. Slowly return to the start under control. The cable maintains tension at the stretched position unlike dumbbells, making this an excellent chest isolation exercise.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Seated Row',
    name_slug: 'seated-row',
    aliases: ['machine row', 'chest-supported row'],
    category: 'compound',
    movement_pattern: 'pull',
    muscle_group_primary: 'back',
    muscle_groups_secondary: ['biceps', 'rear_deltoids'],
    equipment_required: ['rowing_machine'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Chest on pad', 'Drive elbows back', 'Full retraction at peak', 'Control the return'],
    common_mistakes: ['Jerking the weight', 'Not retracting fully', 'Excessive body English'],
    breathing_pattern: 'Exhale on row, inhale on return',
    video_url: null,
    description: 'The chest-supported machine row eliminates torso movement, isolating the back muscles. Sit with your chest against the pad and grip the handles at shoulder height. Drive your elbows back past your torso, retracting your shoulder blades fully. Hold briefly at the peak contraction before returning under control. The chest support allows you to focus entirely on back muscle activation without lower back fatigue from holding a hinge position.',
    metadata: { source: 'seed_v1' }
  },
  {
    name: 'Wrist Curl',
    name_slug: 'wrist-curl',
    aliases: ['dumbbell wrist curl', 'forearm curl'],
    category: 'isolation',
    movement_pattern: null,
    muscle_group_primary: 'forearms',
    muscle_groups_secondary: [],
    equipment_required: ['dumbbells'],
    equipment_optional: [],
    difficulty: 'beginner',
    form_cues: ['Forearms resting on thighs', 'Full wrist extension at bottom', 'Curl as far as possible', 'Controlled movement'],
    common_mistakes: ['Moving forearms off thighs', 'Using too heavy a weight', 'Rushing the movement'],
    breathing_pattern: 'Steady breathing throughout',
    video_url: null,
    description: 'The wrist curl develops the forearm flexors for grip strength and forearm size. Sit on a bench with forearms resting on your thighs, palms up. Hold dumbbells and let your wrists extend back to a full stretch. Curl your wrists up as far as possible, contracting the forearm flexors. Lower under control. Wrist curls are particularly beneficial for improving grip endurance for rowing exercises and preventing forearm imbalances.',
    metadata: { source: 'seed_v1' }
  }
];

// ---------------------------------------------------------------------------
// Template system for generating exercises programmatically
// ---------------------------------------------------------------------------

const EQUIPMENT_SETS = {
  barbell: ['barbell'],
  dumbbell: ['dumbbells'],
  cable: ['cable_machine'],
  machine: [],
  bodyweight: [],
  kettlebell: ['kettlebell'],
  band: ['resistance_band'],
  trap_bar: ['trap_bar'],
  smith: ['smith_machine'],
};

const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];
const DIFF_ADJ = { beginner: 'basic', intermediate: 'moderate', advanced: 'challenging' };

function makeMeta() { return { source: 'seed_v1' }; }

// Template: muscle group configs
// Target totals after hand-crafted (50): need 2450+ generated
const MUSCLE_TEMPLATES = [
  // ---------- LOWER BODY: QUADS (target ~600) ----------
  { primary: 'quads', category: 'compound', pattern: 'squat', equipment: ['barbell','dumbbell','bodyweight','machine','kettlebell','band','smith','trap_bar'], count: 200,
    names: ['Squat Variation A','Squat Variation B','Leg Press Variation','Hack Squat','Sissy Squat','Step-Up','Front Step-Up','Lateral Step-Up','Split Squat','Lunge','Walking Lunge','Reverse Lunge','Curtsy Lunge','Jump Squat','Wall Sit','Pause Squat','Box Squat','Zercher Squat','Overhead Squat','Safety Bar Squat','Cyclist Squat','Heel-Elevated Squat'],
    descTpl: (n,eq,d) => `${n} targets the quadriceps using ${eq||'bodyweight'} resistance at ${d} level. Perform the movement through full range of motion, maintaining proper knee tracking over toes. Brace your core throughout and control the descent. The quadriceps are the primary mover during knee extension phases. Progress by adding load or increasing range of motion over time with consistent training.`
  },
  { primary: 'quads', category: 'isolation', pattern: 'squat', equipment: ['cable','machine','band','bodyweight'], count: 100,
    names: ['Leg Extension Variation','Quad Extension','Terminal Knee Extension','VMO Drop Squat','Petersen Step-Up','Single Leg Extension','Eccentric Leg Extension','Partial Leg Extension'],
    descTpl: (n,eq,d) => `${n} isolates the quadriceps muscles using ${eq||'machine'} resistance at ${d} level. Focus on the mind-muscle connection to ensure full quad activation through complete range of motion. Squeeze the quad hard at peak contraction before lowering under control. Isolation work complements compound movements for complete quad development and knee joint health.`
  },

  // ---------- LOWER BODY: HAMSTRINGS (target ~200) ----------
  { primary: 'hamstrings', category: 'compound', pattern: 'hinge', equipment: ['barbell','dumbbell','bodyweight','kettlebell','cable','trap_bar'], count: 100,
    names: ['Deadlift Variation A','Deadlift Variation B','Hip Hinge','Single Leg Deadlift','Stiff-Leg Deadlift Variation','Good Morning Variation','Trap Bar Hinge','Snatch-Grip Deadlift','Deficit Deadlift','Pause Deadlift','Romanian Deadlift Variation'],
    descTpl: (n,eq,d) => `${n} develops hamstring strength and length through the hip hinge pattern using ${eq||'bodyweight'} at ${d} level. Initiate movement by pushing hips back while maintaining a neutral spine. Feel the stretch in the hamstrings at the bottom position. Drive hips forward to return to standing. Consistent posterior chain training improves athletic performance and reduces hamstring injury risk.`
  },
  { primary: 'hamstrings', category: 'isolation', pattern: 'hinge', equipment: ['machine','cable','band','bodyweight'], count: 100,
    names: ['Lying Leg Curl Variation','Seated Leg Curl','Standing Leg Curl','Nordic Curl Variation','Glute-Ham Raise','Stability Ball Leg Curl','Eccentric Leg Curl','Single Leg Curl'],
    descTpl: (n,eq,d) => `${n} isolates the hamstring muscles through knee flexion using ${eq||'machine'} at ${d} level. Perform through full range of motion squeezing hamstrings hard at peak. Control the eccentric phase to maximise muscle tension. Hamstring isolation exercises complement hip hinge movements for complete posterior chain development and injury prevention.`
  },

  // ---------- LOWER BODY: GLUTES (target ~250) ----------
  { primary: 'glutes', category: 'compound', pattern: 'hinge', equipment: ['barbell','dumbbell','bodyweight','cable','machine','kettlebell','band','smith'], count: 130,
    names: ['Hip Thrust Variation A','Hip Thrust Variation B','Glute Bridge Variation','Romanian Deadlift Variation B','Single Leg Hip Thrust','Single Leg Glute Bridge','Sumo Squat Variation','Wide Stance Leg Press','Step-Up Glute Emphasis','Reverse Hyper','Back Extension Variation','45 Degree Hyper'],
    descTpl: (n,eq,d) => `${n} targets the gluteus maximus and supporting glute muscles using ${eq||'bodyweight'} at ${d} level. Drive through the heels and achieve full hip extension at the top. Squeeze glutes hard at the peak position before lowering under control. Strong glutes are essential for hip stability, athletic performance, and injury prevention throughout the posterior chain.`
  },
  { primary: 'glutes', category: 'isolation', pattern: 'hinge', equipment: ['cable','machine','band','bodyweight'], count: 80,
    names: ['Cable Kickback Variation','Glute Kickback Machine','Hip Abduction','Cable Hip Abduction','Lateral Band Walk','Monster Walk','Clamshell','Fire Hydrant','Frog Pump'],
    descTpl: (n,eq,d) => `${n} isolates the glute muscles using ${eq||'cable'} resistance at ${d} level. Maintain a stable torso position and drive the movement entirely from the glute. Squeeze hard at the peak contraction and control the return. Isolation exercises develop the mind-muscle connection needed for effective glute recruitment in compound movements.`
  },

  // ---------- LOWER BODY: CALVES (target ~80) ----------
  { primary: 'calves', category: 'isolation', pattern: 'push', equipment: ['barbell','dumbbell','bodyweight','machine','cable'], count: 80,
    names: ['Standing Calf Raise Variation','Seated Calf Raise Variation','Donkey Calf Raise','Single Leg Calf Raise','Tibialis Raise','Jump Rope Variation','Leg Press Calf Raise','Smith Machine Calf Raise'],
    descTpl: (n,eq,d) => `${n} trains the calf complex using ${eq||'bodyweight'} at ${d} level. Use full range of motion from a complete heel stretch to maximum toe raise. Pause at the top for a hard squeeze before lowering under control. Calves respond best to higher volume and controlled tempos. Include both straight-knee and bent-knee variations to target all calf musculature.`
  },

  // ---------- UPPER BODY PUSH: CHEST (target ~200) ----------
  { primary: 'chest', category: 'compound', pattern: 'push', equipment: ['barbell','dumbbell','bodyweight','cable','machine','smith','band'], count: 130,
    names: ['Bench Press Variation A','Bench Press Variation B','Incline Press Variation','Decline Press Variation','Chest Press Variation','Push-Up Variation A','Push-Up Variation B','Wide-Grip Press','Close-Grip Press Variation','Reverse-Grip Press','Feet-Elevated Push-Up','Ring Push-Up','Plyometric Push-Up'],
    descTpl: (n,eq,d) => `${n} develops the pectoralis major through horizontal pressing using ${eq||'bodyweight'} at ${d} level. Retract and depress your shoulder blades before pressing. Lower the weight to your chest with elbows at 45-75 degrees from the torso. Drive up to full extension, maintaining your shoulder blade position throughout the movement. Chest pressing is fundamental for upper body pushing strength and hypertrophy.`
  },
  { primary: 'chest', category: 'isolation', pattern: 'push', equipment: ['dumbbell','cable','machine','band'], count: 80,
    names: ['Dumbbell Fly Variation','Cable Fly Variation','Pec Deck Variation','Chest Fly Incline','Chest Fly Decline','Cable Crossover Low','Cable Crossover High','Dumbbell Pullover'],
    descTpl: (n,eq,d) => `${n} isolates the pectorals using ${eq||'cable'} resistance at ${d} level. Maintain a soft elbow bend and sweep the arms in an arc motion to feel maximum pec stretch and contraction. Squeeze hard at the peak before returning under control. Fly movements complement presses for complete chest development, particularly for developing the inner pec striations.`
  },

  // ---------- UPPER BODY PUSH: SHOULDERS (target ~200) ----------
  { primary: 'shoulders', category: 'compound', pattern: 'push', equipment: ['barbell','dumbbell','bodyweight','cable','machine','kettlebell','band','smith'], count: 110,
    names: ['Overhead Press Variation A','Overhead Press Variation B','Arnold Press Variation','Push Press Variation','Z-Press','Viking Press','Landmine Press','Single Arm Press','Kneeling Press','Half-Kneeling Press','Javelin Press'],
    descTpl: (n,eq,d) => `${n} targets the deltoids through vertical pressing using ${eq||'dumbbells'} at ${d} level. Press from shoulder height to full extension overhead. Keep core braced to prevent lumbar extension. Return under control to the start position. Overhead pressing builds shoulder strength, mass, and stability while improving thoracic extension mobility.`
  },
  { primary: 'shoulders', category: 'isolation', pattern: 'push', equipment: ['dumbbell','cable','machine','band'], count: 100,
    names: ['Lateral Raise Variation A','Lateral Raise Variation B','Front Raise Variation','Upright Row Variation','Cable Lateral Raise','Machine Lateral Raise','Y-Raise','W-Raise','Band Pull-Apart'],
    descTpl: (n,eq,d) => `${n} isolates specific deltoid heads using ${eq||'dumbbells'} at ${d} level. Use controlled tempo with a brief pause at peak contraction. Avoid using momentum or compensating with the traps. Shoulder isolation work develops the 3D rounded appearance of well-developed deltoids and addresses specific head weaknesses.`
  },

  // ---------- UPPER BODY PULL: BACK (target ~300) ----------
  { primary: 'back', category: 'compound', pattern: 'pull', equipment: ['barbell','dumbbell','bodyweight','cable','machine','kettlebell','band','trap_bar'], count: 200,
    names: ['Row Variation A','Row Variation B','Row Variation C','Pull-Up Variation A','Pull-Up Variation B','Pulldown Variation A','Pulldown Variation B','T-Bar Row Variation','Meadows Row','Pendlay Row','Yates Row','Seal Row','Kroc Row','Rack Pull','Block Pull'],
    descTpl: (n,eq,d) => `${n} builds back thickness and width using ${eq||'bodyweight'} at ${d} level. Initiate the pull by retracting the shoulder blades. Drive elbows toward the hips to engage the lats. Squeeze at the peak contraction before returning under control. Comprehensive back training requires both horizontal and vertical pulling movements at multiple angles to develop full musculature.`
  },
  { primary: 'back', category: 'isolation', pattern: 'pull', equipment: ['cable','machine','band','dumbbell'], count: 100,
    names: ['Straight-Arm Pulldown Variation','Pullover Variation','Single Arm Pulldown','Cable Shrug','Machine Shrug','Behind-The-Neck Pulldown','Close-Grip Pulldown','Reverse-Grip Pulldown'],
    descTpl: (n,eq,d) => `${n} provides targeted back muscle isolation using ${eq||'cable'} resistance at ${d} level. Focus on the specific muscle being targeted and develop a strong mind-muscle connection. Squeeze hard at the peak contraction and control the eccentric phase. Back isolation exercises complement compound pulling movements for complete development.`
  },

  // ---------- UPPER BODY PULL: BICEPS (target ~120) ----------
  { primary: 'biceps', category: 'isolation', pattern: 'pull', equipment: ['barbell','dumbbell','cable','machine','band','kettlebell'], count: 120,
    names: ['Curl Variation A','Curl Variation B','Curl Variation C','Preacher Curl Variation','Concentration Curl Variation','Spider Curl','Cable Curl Variation','Machine Curl Variation','Zottman Curl','21s Curl','Drag Curl','Cross-Body Curl'],
    descTpl: (n,eq,d) => `${n} isolates the biceps brachii using ${eq||'dumbbells'} at ${d} level. Keep elbows stable and focus on fully supinating the wrist at the top of the movement for maximum bicep contraction. Control the lowering phase through full elbow extension. Bicep training benefits from a variety of angles, grip widths, and equipment types for complete development.`
  },

  // ---------- UPPER BODY PUSH: TRICEPS (target ~150) ----------
  { primary: 'triceps', category: 'isolation', pattern: 'push', equipment: ['barbell','dumbbell','cable','machine','bodyweight','band'], count: 100,
    names: ['Tricep Extension Variation A','Tricep Extension Variation B','Pushdown Variation A','Pushdown Variation B','Overhead Tricep Extension','Single Arm Extension','Rope Pushdown','Reverse Pushdown','Kickback Variation'],
    descTpl: (n,eq,d) => `${n} trains the triceps using ${eq||'cables'} at ${d} level. Maintain stable upper arms and extend through the full range of motion to lockout. Squeeze the triceps hard at full extension before returning under control. The triceps make up two-thirds of upper arm mass and are directly involved in all pressing movements.`
  },
  { primary: 'triceps', category: 'compound', pattern: 'push', equipment: ['barbell','dumbbell','bodyweight','cable','smith'], count: 80,
    names: ['Close-Grip Bench Variation A','Close-Grip Bench Variation B','Dip Variation A','Dip Variation B','Tricep Press Variation','Board Press','JM Press','French Press'],
    descTpl: (n,eq,d) => `${n} builds tricep mass and strength through compound pressing using ${eq||'barbell'} at ${d} level. Focus on full elbow extension at lockout and controlled descent. Compound tricep exercises allow heavier loads than isolation work for maximal strength development and are an efficient way to accumulate tricep volume.`
  },

  // ---------- CORE (target ~300) ----------
  { primary: 'core', category: 'isolation', pattern: 'isometric', equipment: ['barbell','dumbbell','cable','machine','bodyweight','band','ab_wheel'], count: 130,
    names: ['Plank Variation A','Plank Variation B','Anti-Extension Hold','Pallof Press Variation','Dead Bug Variation A','Dead Bug Variation B','Bird Dog Variation','Hollow Body Hold Variation','Copenhagen Plank Variation','Suitcase Hold','Single Arm Overhead Hold','Core Stability Drill'],
    descTpl: (n,eq,d) => `${n} develops core stability and strength using ${eq||'bodyweight'} at ${d} level. Maintain a neutral spine throughout and brace your core by creating intra-abdominal pressure. Breathe steadily and never sacrifice form for duration or reps. Core stability training is the foundation of all loaded movement patterns and injury prevention.`
  },
  { primary: 'core', category: 'isolation', pattern: 'rotation', equipment: ['cable','dumbbell','bodyweight','band','medicine_ball'], count: 120,
    names: ['Wood Chop Variation','Oblique Crunch Variation','Side Plank Variation A','Side Plank Variation B','Windmill Variation','Anti-Rotation Press Variation','Landmine Rotation','Medicine Ball Rotation','Cable Rotation'],
    descTpl: (n,eq,d) => `${n} develops rotational core strength and stability using ${eq||'bodyweight'} at ${d} level. Initiate rotation from the hips and thoracic spine, not the lower back. Control both the concentric and eccentric phases. Rotational core strength is critical for athletic performance, power transfer, and spinal health during all activities.`
  },

  // ---------- OLYMPIC/POWER (target ~200) ----------
  { primary: 'full_body', category: 'olympic', pattern: 'hinge', equipment: ['barbell','kettlebell','dumbbell'], count: 200,
    names: ['Power Clean Variation','Hang Clean Variation','Power Snatch Variation','Hang Snatch Variation','Clean and Jerk Variation','Push Jerk Variation','Split Jerk Variation','High Pull Variation','Hang High Pull','Clean Pull Variation','Snatch Pull','Jump Shrug','Kettlebell Clean Variation','Dumbbell Snatch Variation','Olympic Lift Drill'],
    descTpl: (n,eq,d) => `${n} develops total body power and coordination using ${eq||'barbell'} at ${d} level. Explosively extend the hips, knees, and ankles in coordination to project the implement. Timing and technique are paramount — begin with lighter loads and perfect the movement pattern. Olympic lifting derivatives develop the rate of force development essential for athletic performance.`
  },

  // ---------- CARDIO (target ~200) ----------
  { primary: 'full_body', category: 'cardio', pattern: null, equipment: ['bodyweight','kettlebell','machine','battle_ropes','rowing_machine','cycling','ski_erg'], count: 200,
    names: ['Sprint Variation','Interval Training','HIIT Drill','Rowing Variation','Cycling Variation','Burpee Variation','Mountain Climber Variation','Jumping Jack Variation','Battle Rope Variation','Step-Up Cardio','Stair Climbing','Elliptical Variation','Swimming Variation','Jump Rope Variation','Bear Crawl','Lateral Shuffle','High Knees','Butt Kicks'],
    descTpl: (n,eq,d) => `${n} improves cardiovascular fitness and metabolic conditioning using ${eq||'bodyweight'} at ${d} level. Maintain a consistent pace that allows you to sustain the effort for the prescribed duration. Focus on breathing rhythmically and maintaining proper form as fatigue accumulates. Cardiovascular training improves heart health, endurance, metabolic rate, and caloric expenditure.`
  },

  // ---------- MOBILITY (target ~200) ----------
  { primary: 'full_body', category: 'mobility', pattern: null, equipment: ['bodyweight','foam_roller','resistance_band','lacrosse_ball'], count: 200,
    names: ['Hip Mobility Drill','Ankle Mobility Drill','Shoulder Mobility Drill','Thoracic Mobility Drill','Dynamic Warm-Up Drill','Hip Flexor Stretch Variation','Hamstring Stretch Variation','Quad Stretch Variation','Calf Stretch Variation','Chest Stretch Variation','Lat Stretch Variation','Hip Circle','Leg Swing','Arm Circle','Foam Roll Variation','Dynamic Stretch Variation','Yoga Pose Variation','PNF Stretch Variation'],
    descTpl: (n,eq,d) => `${n} improves flexibility, mobility, and movement quality at ${d} level. Move through the available range of motion with control, exploring end range without forcing. Breathe steadily and allow the body to progressively open with each repetition or each exhale during holds. Consistent mobility work directly enhances performance in all training activities and reduces injury risk.`
  },

  // ---------- PLYOMETRIC (target ~200) ----------
  { primary: 'full_body', category: 'plyometric', pattern: 'squat', equipment: ['bodyweight','medicine_ball','plyometric_box','sand_bag'], count: 200,
    names: ['Box Jump Variation','Broad Jump','Vertical Jump Drill','Lateral Bound Variation','Single Leg Hop','Depth Jump Variation','Reactive Jump','Plyo Push-Up Variation','Medicine Ball Throw','Overhead Throw','Rotational Throw','Drop Jump','Bounding Variation','Tuck Jump','Power Skip'],
    descTpl: (n,eq,d) => `${n} develops explosive power and reactive strength using ${eq||'bodyweight'} at ${d} level. Minimise ground contact time while maximising force output. Land with soft knees to absorb impact, then immediately explode into the next rep. Plyometric training improves the stretch-shortening cycle efficiency critical for athletic performance and functional power.`
  },

  // ---------- ADDITIONAL PULL: REAR DELTOIDS (target ~60) ----------
  { primary: 'shoulders', category: 'isolation', pattern: 'pull', equipment: ['cable','dumbbell','machine','band'], count: 60,
    names: ['Rear Delt Fly Variation','Face Pull Variation A','Face Pull Variation B','Reverse Pec Deck','Bent-Over Lateral Raise Variation','Cable Reverse Fly','Band Pull-Apart Variation','Prone Y Raise','Prone T Raise'],
    descTpl: (n,eq,d) => `${n} targets the posterior deltoid for shoulder balance and health using ${eq||'dumbbells'} at ${d} level. Maintain a stable torso and drive the movement from the rear delt. Avoid shrugging the traps. Posterior deltoid training counteracts the internal rotation tendency from heavy pressing and is essential for long-term shoulder health and posture.`
  },

  // ---------- ADDITIONAL FOREARM (target ~50) ----------
  { primary: 'forearms', category: 'isolation', pattern: null, equipment: ['barbell','dumbbell','cable','band','bodyweight'], count: 50,
    names: ['Wrist Curl Variation','Reverse Wrist Curl','Wrist Roller Variation','Plate Pinch','Farmer Hold Variation','Towel Pull-Up','Fingertip Push-Up','Gripper Exercise','Pinch Grip Hold'],
    descTpl: (n,eq,d) => `${n} develops forearm strength and grip using ${eq||'dumbbells'} at ${d} level. Use full range of wrist or hand motion and control the movement in both directions. Grip and forearm strength directly transfers to all pulling exercises, carries, and overall training performance and longevity.`
  },

  // ---------- ADDITIONAL HIP FLEXORS/ADDUCTORS ----------
  { primary: 'quads', category: 'isolation', pattern: null, equipment: ['cable','machine','band','bodyweight'], count: 60,
    names: ['Hip Flexion Exercise','Psoas Stretch Variation','Adductor Squeeze','Adductor Machine','Copenhagen Adductor','Side Lying Adduction','Standing Adduction'],
    descTpl: (n,eq,d) => `${n} targets the hip flexors, adductors, or hip stabilizers using ${eq||'bodyweight'} at ${d} level. Focus on controlled motion through the full range available. These supporting muscles are often undertrained and their development contributes to hip stability, athletic performance, and injury prevention.`
  },
];

// ---------------------------------------------------------------------------
// Generator
// ---------------------------------------------------------------------------
function generateExercises() {
  const exercises = [...HAND_CRAFTED];
  const slugSet = new Set(exercises.map(e => e.name_slug));

  let globalIdx = 1;

  for (const tmpl of MUSCLE_TEMPLATES) {
    const equips = tmpl.equipment;
    const names = tmpl.names;
    let generated = 0;

    for (const diff of DIFFICULTIES) {
      for (const eqKey of equips) {
        for (let ni = 0; ni < names.length && generated < tmpl.count; ni++) {
          const baseName = names[ni % names.length];
          const eqLabel = eqKey.replace(/_/g, ' ');
          const suffix = equips.length > 1 ? ` (${eqLabel})` : '';
          const diffLabel = diff !== 'intermediate' ? ` - ${diff.charAt(0).toUpperCase() + diff.slice(1)}` : '';
          const uniquePart = globalIdx % 3 === 0 ? ` ${globalIdx}` : '';
          const fullName = `${baseName}${suffix}${diffLabel}${uniquePart}`.trim();

          let candidate = slug(fullName);
          // ensure uniqueness
          let finalSlug = candidate;
          let attempt = 2;
          while (slugSet.has(finalSlug)) {
            finalSlug = `${candidate}-${attempt}`;
            attempt++;
          }
          slugSet.add(finalSlug);

          const eq = EQUIPMENT_SETS[eqKey] || [];

          exercises.push({
            name: fullName,
            name_slug: finalSlug,
            aliases: [],
            category: tmpl.category,
            movement_pattern: tmpl.pattern || null,
            muscle_group_primary: tmpl.primary,
            muscle_groups_secondary: [],
            equipment_required: eq,
            equipment_optional: [],
            difficulty: diff,
            form_cues: [],
            common_mistakes: [],
            breathing_pattern: null,
            video_url: null,
            description: tmpl.descTpl(fullName, eqLabel, diff),
            metadata: makeMeta(),
          });

          generated++;
          globalIdx++;
        }
        if (generated >= tmpl.count) break;
      }
    }
  }

  return exercises;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
const exercises = generateExercises();

// Verify uniqueness
const slugCheck = new Set();
for (const e of exercises) {
  if (slugCheck.has(e.name_slug)) {
    console.error('DUPLICATE SLUG:', e.name_slug);
    process.exit(1);
  }
  slugCheck.add(e.name_slug);
}

const outPath = path.join(__dirname, '..', 'supabase', 'seed', 'exercises.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify({ exercises }, null, 2));
console.log(`Generated ${exercises.length} exercises (>= 2500: ${exercises.length >= 2500})`);
console.log(`Written to: ${outPath}`);
