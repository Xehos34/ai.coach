import { useState } from 'react';
import { useUserId } from '@/lib/useUserId';
import { useExerciseSearch } from '@/features/library/useExerciseSearch';
import { usePersonalRecords } from '@/features/dashboard/usePersonalRecords';
import { ExerciseSearchInput } from '@/components/ExerciseSearchInput';
import { ExerciseDetailSheet } from '@/components/ExerciseDetailSheet';
import PersonalRecordsList from '@/components/PersonalRecordsList';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function ExerciseLibrary() {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const userId = useUserId();
  const { data = [], isLoading, isError } = useExerciseSearch(query);
  const prs = usePersonalRecords(userId);
  const selected = data.find((e) => e.id === selectedId) ?? null;
  const showLanding = query.trim().length === 0;

  return (
    <div className="p-4 pb-20">
      <h1 className="text-3xl font-bold mb-4 text-t1">Exercises</h1>
      <ExerciseSearchInput value={query} onChange={setQuery} />
      {showLanding && (
        <section className="mt-5">
          <div className="flex justify-between items-baseline mb-2.5 px-0.5">
            <span className="text-[11px] font-semibold text-t3 uppercase tracking-wider">
              Personal records
            </span>
            {prs.data && prs.data.length > 0 && (
              <span className="text-[11px] text-t4">{prs.data.length} tracked</span>
            )}
          </div>
          <div className="bg-raised rounded-xl border border-stroke">
            {prs.isLoading ? (
              <Skeleton className="h-[120px] w-full" />
            ) : (
              <PersonalRecordsList records={prs.data ?? []} />
            )}
          </div>
        </section>
      )}
      <div className="mt-4 space-y-2">
        {showLanding && (
          <p className="text-base text-t2 text-center py-8">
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
          <p className="text-base text-t2 text-center py-8">No exercises match</p>
        )}
        {!isError &&
          data.map((ex) => (
            <Card
              key={ex.id}
              onClick={() => setSelectedId(ex.id)}
              className="cursor-pointer min-h-14"
            >
              <CardContent className="p-3">
                <div className="text-base font-bold text-t1">{ex.name}</div>
                <div className="text-xs text-t2">{ex.muscle_group_primary}</div>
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
