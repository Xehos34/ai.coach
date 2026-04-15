import { memo, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Input } from '@/components/ui/input';

interface ExerciseRow {
  id: string;
  name: string;
  muscle_group_primary: string;
}

interface Props {
  label: string;
  placeholder: string;
  selected: string[]; // exercise names
  onChange: (next: string[]) => void;
}

/**
 * Multi-select exercise picker backed by public.exercises.
 * Debounced ilike search on name; results capped at 20.
 * Stores *names* (not ids) in the parent — matches the user_profiles.exercise_preferences/dislikes text[] schema.
 */
export const ExercisePicker = memo(function ExercisePicker({
  label,
  placeholder,
  selected,
  onChange,
}: Props) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [results, setResults] = useState<ExerciseRow[]>([]);
  const [loading, setLoading] = useState(false);

  // Debounce typing (longer = smoother; fewer renders + fewer network calls)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  // Run search. Abort in-flight request if user keeps typing.
  useEffect(() => {
    if (debouncedQuery.length < 3) {
      setResults([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    // Search across name, muscle group, and aliases so "biceps" finds curls etc.
    // Escape commas in the query — PostgREST .or() uses commas as separators.
    const q = debouncedQuery.replace(/,/g, ' ');
    supabase
      .from('exercises')
      .select('id, name, muscle_group_primary')
      .or(
        `name.ilike.%${q}%,muscle_group_primary.ilike.%${q}%,aliases.cs.{${q.toLowerCase()}}`,
      )
      .eq('is_active', true)
      .limit(10)
      .abortSignal(controller.signal)
      .then(({ data, error }) => {
        if (controller.signal.aborted) return;
        setLoading(false);
        if (error) {
          // AbortError is expected when we cancel — ignore
          if (error.message?.includes('aborted')) return;
          console.warn('Exercise search failed:', error);
          setResults([]);
          return;
        }
        setResults(data ?? []);
      });
    return () => controller.abort();
  }, [debouncedQuery]);

  function add(name: string) {
    if (selected.includes(name)) return;
    onChange([...selected, name]);
    setQuery('');
    setResults([]);
  }

  function remove(name: string) {
    onChange(selected.filter((n) => n !== name));
  }

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">{label}</label>

      {/* Selected chips */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map((name) => (
            <button
              key={name}
              onClick={() => remove(name)}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 border border-primary/30 px-3 py-1 text-xs"
            >
              <span>{name}</span>
              <span className="text-muted-foreground">✕</span>
            </button>
          ))}
        </div>
      )}

      {/* Search input */}
      <Input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        className="text-base h-12"
      />

      {/* Results dropdown */}
      {debouncedQuery.length >= 2 && (
        <div className="rounded-lg border border-border bg-card max-h-64 overflow-y-auto">
          {loading && <div className="p-3 text-xs text-muted-foreground">Searching…</div>}
          {!loading && results.length === 0 && (
            <div className="p-3 text-xs text-muted-foreground">No matches</div>
          )}
          {results.map((ex) => {
            const picked = selected.includes(ex.name);
            return (
              <button
                key={ex.id}
                onClick={() => !picked && add(ex.name)}
                disabled={picked}
                className={`w-full p-3 text-left border-b border-border last:border-0 transition ${
                  picked ? 'opacity-40' : 'hover:bg-accent'
                }`}
              >
                <div className="text-sm font-medium">{ex.name}</div>
                <div className="text-xs text-muted-foreground">{ex.muscle_group_primary}</div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
