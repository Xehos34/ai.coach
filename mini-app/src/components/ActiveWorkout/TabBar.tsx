type Tab = 'log' | 'timer' | 'coach';

interface Props {
  active: Tab;
  onChange: (tab: Tab) => void;
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'log', label: 'Log' },
  { id: 'timer', label: 'Timer' },
  { id: 'coach', label: 'Coach' },
];

export function TabBar({ active, onChange }: Props) {
  return (
    <div className="flex border-b border-stroke bg-bg sticky top-[76px] z-[9]">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
            active === t.id
              ? 'border-teal text-t1'
              : 'border-transparent text-t3'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
