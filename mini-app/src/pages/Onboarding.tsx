import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { submitOnboarding, OnboardingAnswers } from '@/features/onboarding/submitOnboarding';
import { ExercisePicker } from '@/features/onboarding/ExercisePicker';
import { useUserId } from '@/lib/useUserId';

const GOALS = [
  { value: 'build_muscle', label: 'Build muscle', emoji: '💪' },
  { value: 'lose_fat', label: 'Lose fat', emoji: '🔥' },
  { value: 'build_strength', label: 'Build strength', emoji: '🏋️' },
  { value: 'build_stamina', label: 'Build stamina', emoji: '🏃' },
  { value: 'relieve_pain', label: 'Relieve pain / fix posture', emoji: '🩹' },
  { value: 'athletic_performance', label: 'Athletic performance', emoji: '⚡' },
  { value: 'general_health', label: 'General health', emoji: '❤️' },
] as const;

const EXPERIENCE = [
  { value: 'beginner', label: 'Beginner', sub: '< 1 year of consistent training' },
  { value: 'intermediate', label: 'Intermediate', sub: '1–3 years' },
  { value: 'advanced', label: 'Advanced', sub: '3+ years' },
  { value: 'unsure', label: 'Not sure', sub: 'I\u2019ll let you figure it out' },
] as const;

const COMMON_INJURIES = [
  'Lower back',
  'Upper back / neck',
  'Shoulders',
  'Elbows',
  'Wrists',
  'Hips',
  'Knees',
  'Ankles',
] as const;

// Values MUST match canonical slugs in exercises.equipment_required
// (dumbbells, barbell, cable_machine, ...). Label is what the user sees.
const EQUIPMENT = [
  { value: 'barbell', label: 'Barbell + plates' },
  { value: 'dumbbells', label: 'Dumbbells' },
  { value: 'cable_machine', label: 'Cable machine' },
  { value: 'leg_press_machine', label: 'Machines (leg press, etc.)' },
  { value: 'pull_up_bar', label: 'Pull-up bar' },
  { value: 'resistance_band', label: 'Bands' },
  { value: 'kettlebell', label: 'Kettlebell' },
  { value: 'bench', label: 'Bench' },
  { value: 'bodyweight', label: 'Bodyweight only' },
] as const;

const SESSION_DURATIONS = [30, 45, 60, 75, 90] as const;

const STRESS_LEVELS = [
  { value: 'low', label: 'Low' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'high', label: 'High' },
  { value: 'very_high', label: 'Very high' },
] as const;

const OCCUPATION = [
  { value: 'sedentary', label: 'Desk job', sub: 'mostly sitting' },
  { value: 'light', label: 'Light', sub: 'some standing/walking' },
  { value: 'moderate', label: 'Moderate', sub: 'on feet most of day' },
  { value: 'active', label: 'Active', sub: 'physical labor' },
] as const;

export default function Onboarding() {
  const navigate = useNavigate();
  const userId = useUserId();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<OnboardingAnswers>({
    age: 30,
    gender: 'male',
    height_cm: 178,
    weight_kg: 80,
    goals: [],
    training_experience: 'intermediate',
    training_frequency: 4,
    session_duration: 60,
    equipment_access: ['barbell', 'dumbbells'],
    injuries: [],
    exercise_preferences: [],
    exercise_dislikes: [],
  });

  const TOTAL_STEPS = 8;
  const progressPct = ((step + 1) / TOTAL_STEPS) * 100;

  const next = () => setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1));
  const back = () => setStep((s) => Math.max(s - 1, 0));

  const setPreferences = useCallback(
    (next: string[]) => setAnswers((a) => ({ ...a, exercise_preferences: next })),
    [],
  );
  const setDislikes = useCallback(
    (next: string[]) => setAnswers((a) => ({ ...a, exercise_dislikes: next })),
    [],
  );

  function toggleGoal(value: string) {
    const has = answers.goals.includes(value);
    const goals = has ? answers.goals.filter((g) => g !== value) : [...answers.goals, value];
    setAnswers({ ...answers, goals });
  }

  function toggleInjury(value: string) {
    const has = answers.injuries.includes(value);
    const injuries = has ? answers.injuries.filter((g) => g !== value) : [...answers.injuries, value];
    setAnswers({ ...answers, injuries });
  }

  function toggleEquipment(value: string) {
    const has = answers.equipment_access.includes(value);
    const equipment_access = has
      ? answers.equipment_access.filter((g) => g !== value)
      : [...answers.equipment_access, value];
    setAnswers({ ...answers, equipment_access });
  }

  // Step-level "can advance" gate
  function canAdvance(): boolean {
    switch (step) {
      case 0:
        return (
          answers.age >= 13 &&
          answers.age <= 99 &&
          answers.height_cm >= 120 &&
          answers.weight_kg >= 30
        );
      case 1:
        return answers.goals.length > 0 && answers.goals.length <= 3;
      case 2:
        return true; // optional
      case 3:
        return !!answers.training_experience;
      case 4:
        return true; // optional
      case 5:
        return answers.training_frequency > 0 && answers.equipment_access.length > 0;
      case 6:
        return true; // optional
      default:
        return true;
    }
  }

  async function onSubmit() {
    if (!userId) return;
    setSubmitting(true);
    setError(null);
    try {
      await submitOnboarding(userId, answers);
      navigate('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      setSubmitting(false);
    }
  }

  return (
    <div className="p-4 pt-8 pb-24 space-y-6 max-w-md mx-auto">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Step {step + 1} of {TOTAL_STEPS}</span>
          <span>{Math.round(progressPct)}%</span>
        </div>
        <Progress value={progressPct} />
      </div>

      {/* STEP 0 — About you */}
      {step === 0 && (
        <Card>
          <CardContent className="p-6 space-y-5">
            <h2 className="text-2xl font-bold">About you</h2>
            <p className="text-sm text-muted-foreground">
              Used to calculate your calorie + protein targets. All required.
            </p>

            <div className="space-y-2">
              <label className="text-sm font-medium">Age</label>
              <Input
                type="number"
                inputMode="numeric"
                value={answers.age}
                onChange={(e) => setAnswers({ ...answers, age: Number(e.target.value) })}
                min={13}
                max={99}
                className="text-lg h-12"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Gender</label>
              <div className="grid grid-cols-2 gap-2">
                {(['male', 'female'] as const).map((g) => (
                  <Button
                    key={g}
                    variant={answers.gender === g ? 'default' : 'outline'}
                    onClick={() => setAnswers({ ...answers, gender: g })}
                    className="h-12"
                  >
                    {g === 'male' ? 'Male' : 'Female'}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Height (cm)</label>
                <Input
                  type="number"
                  inputMode="numeric"
                  value={answers.height_cm}
                  onChange={(e) => setAnswers({ ...answers, height_cm: Number(e.target.value) })}
                  min={120}
                  max={230}
                  className="text-lg h-12"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Weight (kg)</label>
                <Input
                  type="number"
                  inputMode="decimal"
                  value={answers.weight_kg}
                  onChange={(e) => setAnswers({ ...answers, weight_kg: Number(e.target.value) })}
                  min={30}
                  max={250}
                  className="text-lg h-12"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 1 — Goals (multi-select, max 3) */}
      {step === 1 && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <h2 className="text-2xl font-bold">Your goals</h2>
            <p className="text-sm text-muted-foreground">
              Pick 1–3 in order of priority. Tap to toggle. Order matters — first one carries the most weight.
            </p>
            <div className="grid grid-cols-1 gap-2">
              {GOALS.map((g) => {
                const idx = answers.goals.indexOf(g.value);
                const selected = idx !== -1;
                const disabled = !selected && answers.goals.length >= 3;
                return (
                  <button
                    key={g.value}
                    onClick={() => !disabled && toggleGoal(g.value)}
                    disabled={disabled}
                    className={`flex items-center gap-3 p-4 rounded-lg border-2 text-left transition ${
                      selected
                        ? 'border-primary bg-primary/5'
                        : disabled
                        ? 'border-border opacity-40'
                        : 'border-border'
                    }`}
                  >
                    <span className="text-2xl">{g.emoji}</span>
                    <span className="text-base font-medium flex-1">{g.label}</span>
                    {selected && (
                      <span className="text-xs font-bold bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center">
                        {idx + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 2 — Body targets (optional) */}
      {step === 2 && (
        <Card>
          <CardContent className="p-6 space-y-5">
            <h2 className="text-2xl font-bold">Body targets</h2>
            <p className="text-sm text-muted-foreground">All optional. Skip if you're not chasing a number.</p>

            <div className="space-y-2">
              <label className="text-sm font-medium">Target weight (kg)</label>
              <Input
                type="number"
                inputMode="decimal"
                value={answers.target_weight_kg ?? ''}
                placeholder="e.g. 75"
                onChange={(e) =>
                  setAnswers({
                    ...answers,
                    target_weight_kg: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                min={30}
                max={250}
                className="text-lg h-12"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Anything else? (free text)</label>
              <textarea
                value={answers.motivation_notes ?? ''}
                placeholder="e.g. I want to look better in photos / get back into rugby / fit my old jeans"
                onChange={(e) => setAnswers({ ...answers, motivation_notes: e.target.value })}
                className="w-full min-h-24 text-base p-3 rounded-lg border-2 border-border bg-background resize-none"
                maxLength={500}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 3 — Training history */}
      {step === 3 && (
        <Card>
          <CardContent className="p-6 space-y-5">
            <h2 className="text-2xl font-bold">Training history</h2>
            <div className="grid grid-cols-1 gap-3">
              {EXPERIENCE.map((e) => (
                <button
                  key={e.value}
                  onClick={() => setAnswers({ ...answers, training_experience: e.value })}
                  className={`p-4 rounded-lg border-2 text-left transition ${
                    answers.training_experience === e.value
                      ? 'border-primary bg-primary/5'
                      : 'border-border'
                  }`}
                >
                  <div className="text-base font-medium">{e.label}</div>
                  <div className="text-xs text-muted-foreground mt-1">{e.sub}</div>
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">What have you tried before? (optional)</label>
              <textarea
                value={answers.training_history_notes ?? ''}
                placeholder="e.g. Did 5/3/1 for a year, then bro splits. Best lifts: 100kg bench, 140kg squat. Stopped 6 months ago."
                onChange={(e) => setAnswers({ ...answers, training_history_notes: e.target.value })}
                className="w-full min-h-24 text-base p-3 rounded-lg border-2 border-border bg-background resize-none"
                maxLength={500}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 4 — Pain / injuries / limitations */}
      {step === 4 && (
        <Card>
          <CardContent className="p-6 space-y-5">
            <h2 className="text-2xl font-bold">Pain or injuries</h2>
            <p className="text-sm text-muted-foreground">
              Tap any areas that bother you. We'll work around them.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {COMMON_INJURIES.map((inj) => {
                const selected = answers.injuries.includes(inj);
                return (
                  <button
                    key={inj}
                    onClick={() => toggleInjury(inj)}
                    className={`p-3 rounded-lg border-2 text-left transition ${
                      selected ? 'border-primary bg-primary/5' : 'border-border'
                    }`}
                  >
                    <span className="text-sm">{selected ? '✓ ' : ''}{inj}</span>
                  </button>
                );
              })}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Tell us more (optional)</label>
              <textarea
                value={answers.limitations_notes ?? ''}
                placeholder="e.g. Lower back hurts on heavy deadlifts but squats are fine. Diagnosed disc bulge L4-L5 in 2022."
                onChange={(e) => setAnswers({ ...answers, limitations_notes: e.target.value })}
                className="w-full min-h-24 text-base p-3 rounded-lg border-2 border-border bg-background resize-none"
                maxLength={500}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 5 — Schedule + equipment */}
      {step === 5 && (
        <Card>
          <CardContent className="p-6 space-y-5">
            <h2 className="text-2xl font-bold">Schedule & equipment</h2>

            <div className="space-y-3">
              <label className="text-sm font-medium">Days per week</label>
              <div className="grid grid-cols-5 gap-2">
                {[2, 3, 4, 5, 6].map((d) => (
                  <Button
                    key={d}
                    variant={answers.training_frequency === d ? 'default' : 'outline'}
                    onClick={() => setAnswers({ ...answers, training_frequency: d })}
                    className="h-12 text-base"
                  >
                    {d}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-medium">Session duration (min)</label>
              <div className="grid grid-cols-5 gap-2">
                {SESSION_DURATIONS.map((d) => (
                  <Button
                    key={d}
                    variant={answers.session_duration === d ? 'default' : 'outline'}
                    onClick={() => setAnswers({ ...answers, session_duration: d })}
                    className="h-12 text-base"
                  >
                    {d}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-medium">Equipment available</label>
              <div className="grid grid-cols-1 gap-2">
                {EQUIPMENT.map((eq) => {
                  const selected = answers.equipment_access.includes(eq.value);
                  return (
                    <button
                      key={eq.value}
                      onClick={() => toggleEquipment(eq.value)}
                      className={`p-3 rounded-lg border-2 text-left transition ${
                        selected ? 'border-primary bg-primary/5' : 'border-border'
                      }`}
                    >
                      <span className="text-sm">{selected ? '✓ ' : ''}{eq.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 6 — Lifestyle (all skippable) */}
      {step === 6 && (
        <Card>
          <CardContent className="p-6 space-y-5">
            <h2 className="text-2xl font-bold">Lifestyle</h2>
            <p className="text-sm text-muted-foreground">All optional — but the more you share, the better the program.</p>

            <div className="space-y-2">
              <label className="text-sm font-medium">Sleep (hours/night, average)</label>
              <Input
                type="number"
                inputMode="decimal"
                value={answers.sleep_hours ?? ''}
                placeholder="e.g. 7"
                onChange={(e) =>
                  setAnswers({ ...answers, sleep_hours: e.target.value ? Number(e.target.value) : undefined })
                }
                step="0.5"
                min={3}
                max={12}
                className="text-lg h-12"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Stress level</label>
              <div className="grid grid-cols-4 gap-2">
                {STRESS_LEVELS.map((s) => (
                  <Button
                    key={s.value}
                    variant={answers.stress_level === s.value ? 'default' : 'outline'}
                    onClick={() => setAnswers({ ...answers, stress_level: s.value })}
                    className="h-12 text-xs"
                  >
                    {s.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Day job activity</label>
              <div className="grid grid-cols-2 gap-2">
                {OCCUPATION.map((o) => (
                  <button
                    key={o.value}
                    onClick={() => setAnswers({ ...answers, occupation_activity: o.value })}
                    className={`p-3 rounded-lg border-2 text-left transition ${
                      answers.occupation_activity === o.value
                        ? 'border-primary bg-primary/5'
                        : 'border-border'
                    }`}
                  >
                    <div className="text-sm font-medium">{o.label}</div>
                    <div className="text-xs text-muted-foreground">{o.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Daily steps (if you track)</label>
              <Input
                type="number"
                inputMode="numeric"
                value={answers.daily_steps ?? ''}
                placeholder="e.g. 8000"
                onChange={(e) =>
                  setAnswers({ ...answers, daily_steps: e.target.value ? Number(e.target.value) : undefined })
                }
                min={0}
                max={50000}
                className="text-lg h-12"
              />
            </div>

            <ExercisePicker
              label="Exercises you love"
              placeholder="Type to search (e.g. squat, row, pull-up)"
              selected={answers.exercise_preferences}
              onChange={setPreferences}
            />

            <ExercisePicker
              label="Exercises you hate"
              placeholder="Type to search (e.g. burpee, lunge)"
              selected={answers.exercise_dislikes}
              onChange={setDislikes}
            />
          </CardContent>
        </Card>
      )}

      {/* STEP 7 — Confirm */}
      {step === 7 && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <h2 className="text-2xl font-bold">Confirm</h2>
            <div className="space-y-2 text-sm">
              <Row label="Age / Gender" value={`${answers.age} · ${answers.gender}`} />
              <Row label="Height / Weight" value={`${answers.height_cm} cm · ${answers.weight_kg} kg`} />
              <Row
                label="Goals (priority order)"
                value={
                  answers.goals
                    .map((v) => GOALS.find((g) => g.value === v)?.label ?? v)
                    .join(' → ') || 'None'
                }
              />
              {answers.target_weight_kg && (
                <Row label="Target weight" value={`${answers.target_weight_kg} kg`} />
              )}
              <Row label="Experience" value={answers.training_experience} />
              <Row label="Schedule" value={`${answers.training_frequency}×/wk · ${answers.session_duration} min`} />
              <Row
                label="Equipment"
                value={
                  answers.equipment_access
                    .map((v) => EQUIPMENT.find((e) => e.value === v)?.label ?? v)
                    .join(', ') || 'None selected'
                }
              />
              {answers.injuries.length > 0 && (
                <Row label="Injuries" value={answers.injuries.join(', ')} />
              )}
              {answers.sleep_hours !== undefined && (
                <Row label="Sleep" value={`${answers.sleep_hours} h/night`} />
              )}
              {answers.stress_level && <Row label="Stress" value={answers.stress_level} />}
              {answers.occupation_activity && (
                <Row label="Day job" value={answers.occupation_activity} />
              )}
              {answers.exercise_preferences.length > 0 && (
                <Row label="Loves" value={answers.exercise_preferences.join(', ')} />
              )}
              {answers.exercise_dislikes.length > 0 && (
                <Row label="Hates" value={answers.exercise_dislikes.join(', ')} />
              )}
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <Button
              className="w-full min-h-14 text-base font-bold"
              onClick={onSubmit}
              disabled={submitting || !userId || answers.goals.length === 0}
            >
              {submitting ? 'Building your program…' : 'Generate my program ▶'}
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-3">
        {step > 0 && (
          <Button variant="outline" onClick={back} className="flex-1 h-12" disabled={submitting}>
            Back
          </Button>
        )}
        {step < TOTAL_STEPS - 1 && (
          <Button
            onClick={next}
            className="flex-1 h-12 font-bold"
            disabled={!canAdvance()}
          >
            {[2, 4, 6].includes(step) ? 'Skip / Next' : 'Next'}
          </Button>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 py-2 border-b border-border last:border-0">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}
