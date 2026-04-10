import { useState } from 'react';
import { useLaunchParams } from '@telegram-apps/sdk-react';
import { useExerciseSearch } from '@/features/library/useExerciseSearch';
import { ExerciseSearchInput } from '@/components/ExerciseSearchInput';
import { ExerciseDetailSheet } from '@/components/ExerciseDetailSheet';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function ExerciseLibrary() {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const launchParams = useLaunchParams();
  const userId = launchParams.initData?.user?.id?.toString() ?? '';
  const { data = [], isLoading, isError } = useExerciseSearch(query);
  const selected = data.find((e) => e.id === selectedId) ?? null;

  return (
    <div className="p-4 pb-20">
      <h1 className="text-3xl font-bold mb-4">Exercises</h1>
      <ExerciseSearchInput value={query} onChange={setQuery} />
      <div className="mt-4 space-y-2">
        {query.trim().length === 0 && (
          <p className="text-base text-muted-foreground text-center py-8">
            Search to explore the library
          </p>
        )}
        {isLoading && query && (
          <>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </>
        )}
        {!isLoading && query && data.length === 0 && (
          <p className="text-base text-muted-foreground text-center py-8">No exercises match</p>
        )}
        {!isError &&
          data.map((ex) => (
            <Card
              key={ex.id}
              onClick={() => setSelectedId(ex.id)}
              className="cursor-pointer min-h-14"
            >
              <CardContent className="p-3">
                <div className="text-base font-bold">{ex.name}</div>
                <div className="text-xs text-muted-foreground">{ex.muscle_group_primary}</div>
              </CardContent>
            </Card>
          ))}
      </div>
      <ExerciseDetailSheet
        open={!!selected}
        exercise={selected}
        onClose={() => setSelectedId(null)}
        userId={userId}
      />
    </div>
  );
}
