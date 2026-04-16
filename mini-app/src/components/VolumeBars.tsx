import { format, isToday, parseISO } from 'date-fns';

export interface VolumeBarData {
  day: string; // ISO date string
  volumeKg: number;
}

interface VolumeBarsProps {
  bars: VolumeBarData[];
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function VolumeBars({ bars }: VolumeBarsProps) {
  const maxVol = Math.max(...bars.map((b) => b.volumeKg), 1);

  return (
    <div data-testid="volume-bars" className="flex items-end gap-[5px]" style={{ height: 72 }}>
      {bars.map((bar, i) => {
        const today = isToday(parseISO(bar.day));
        const h = bar.volumeKg > 0 ? Math.max((bar.volumeKg / maxVol) * 56, 3) : 4;
        const barBg = bar.volumeKg === 0
          ? 'bg-elevated'
          : today
            ? 'bg-teal'
            : 'bg-teal-soft';

        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <div
              className={`w-full max-w-7 rounded-[3px] transition-all duration-500 ${barBg}`}
              style={{ height: h }}
              data-today={today || undefined}
            />
            <span className={`text-[10px] ${today ? 'text-t1 font-semibold' : 'text-t4'}`}>
              {WEEKDAYS[i] ?? format(parseISO(bar.day), 'EEE')}
            </span>
          </div>
        );
      })}
    </div>
  );
}
