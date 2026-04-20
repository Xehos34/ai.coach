import { useState } from 'react';
import { format, isToday, parseISO } from 'date-fns';

export interface VolumeBarData {
  day: string;
  volumeKg: number;
}

interface VolumeBarsProps {
  bars: VolumeBarData[];
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function VolumeBars({ bars }: VolumeBarsProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const maxVol = Math.max(...bars.map((b) => b.volumeKg), 1);
  const totalVol = bars.reduce((acc, b) => acc + b.volumeKg, 0);
  const activeBar = activeIdx != null ? bars[activeIdx] : null;

  return (
    <div data-testid="volume-bars">
      <div className="flex justify-between items-baseline mb-2">
        <span className="text-[11px] text-t3">
          {activeBar
            ? `${WEEKDAYS[activeIdx!] ?? format(parseISO(activeBar.day), 'EEE')} · ${activeBar.volumeKg.toLocaleString()} kg`
            : `This week · ${totalVol.toLocaleString()} kg`}
        </span>
        <span className="text-[10px] text-t4 tabular-nums">
          max {Math.round(maxVol).toLocaleString()} kg
        </span>
      </div>
      <div className="flex items-end gap-[5px]" style={{ height: 72 }}>
        {bars.map((bar, i) => {
          const today = isToday(parseISO(bar.day));
          const h = bar.volumeKg > 0 ? Math.max((bar.volumeKg / maxVol) * 56, 3) : 4;
          const isActive = activeIdx === i;
          const barBg =
            bar.volumeKg === 0
              ? 'bg-elevated'
              : isActive
                ? 'bg-teal'
                : today
                  ? 'bg-teal'
                  : 'bg-teal-soft';

          return (
            <button
              type="button"
              key={i}
              onClick={() => setActiveIdx(isActive ? null : i)}
              className="flex-1 flex flex-col items-center gap-1 bg-transparent p-0"
              aria-label={`${WEEKDAYS[i]} ${bar.volumeKg.toLocaleString()} kg`}
            >
              <div
                className={`w-full max-w-7 rounded-[3px] transition-all duration-500 ${barBg}`}
                style={{ height: h }}
                data-today={today || undefined}
              />
              <span
                className={`text-[10px] ${
                  today || isActive ? 'text-t1 font-semibold' : 'text-t4'
                }`}
              >
                {WEEKDAYS[i] ?? format(parseISO(bar.day), 'EEE')}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
