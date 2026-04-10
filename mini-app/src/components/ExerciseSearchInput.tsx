import { Input } from '@/components/ui/input';
import { Search, X } from 'lucide-react';

interface Props {
  value: string;
  onChange: (next: string) => void;
}

export function ExerciseSearchInput({ value, onChange }: Props) {
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search 2,500+ exercises"
        className="pl-9 pr-9 min-h-14 text-base"
        aria-label="exercise-search"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-3 top-1/2 -translate-y-1/2"
          aria-label="clear-search"
        >
          <X className="h-4 w-4 text-muted-foreground" />
        </button>
      )}
    </div>
  );
}
