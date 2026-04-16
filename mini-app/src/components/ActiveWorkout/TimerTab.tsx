import { CircularTimer } from './CircularTimer';
import { NextSetPreview } from './NextSetPreview';

interface Props {
  remainingSeconds: number;
  totalSeconds: number;
  isRunning: boolean;
  onPreset: (seconds: number) => void;
  onPause: () => void;
  onSkip: () => void;
  nextExerciseName: string;
  nextSetNumber: number;
  nextTargetReps: number;
  nextTargetWeight: number;
}

const PRESETS: { value: number; label: string }[] = [
  { value: 60, label: '1m' },
  { value: 90, label: '1.5m' },
  { value: 120, label: '2m' },
  { value: 150, label: '2.5m' },
  { value: 180, label: '3m' },
];

export function TimerTab({
  remainingSeconds,
  totalSeconds,
  isRunning,
  onPreset,
  onPause,
  onSkip,
  nextExerciseName,
  nextSetNumber,
  nextTargetReps,
  nextTargetWeight,
}: Props) {
  return (
    <div className="flex flex-col items-center pt-6 pb-2">
      <div className="mb-4">
        <CircularTimer
          seconds={remainingSeconds}
          totalSeconds={totalSeconds}
          isRunning={isRunning}
        />
      </div>

      {/* Preset buttons */}
      <div className="flex gap-1.5 mb-3">
        {PRESETS.map((p) => {
          const isActive = totalSeconds === p.value && isRunning;
          return (
            <button
              key={p.value}
              type="button"
              onClick={() => onPreset(p.value)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border ${
                isActive
                  ? 'bg-teal-muted border-teal/30 text-t2'
                  : 'bg-elevated border-stroke text-t2'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Pause / Skip */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onPause}
          className="bg-elevated border border-stroke rounded-[10px] px-5 py-2 text-xs font-semibold text-t2"
        >
          {isRunning ? 'Pause' : 'Resume'}
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="bg-red-muted border border-red/20 rounded-[10px] px-5 py-2 text-xs font-semibold text-red"
        >
          Skip
        </button>
      </div>

      {/* Next set preview */}
      <div className="mt-5 w-full">
        <NextSetPreview
          exerciseName={nextExerciseName}
          setNumber={nextSetNumber}
          targetReps={nextTargetReps}
          targetWeight={nextTargetWeight}
        />
      </div>
    </div>
  );
}
