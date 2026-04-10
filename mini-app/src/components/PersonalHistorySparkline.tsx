import { lazy, Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

const ChartInner = lazy(() => import('./PersonalHistorySparklineInner'));

interface Props {
  data: Array<{ date: string; e1rm_kg: number }>;
}

export function PersonalHistorySparkline({ data }: Props) {
  if (data.length === 0) {
    return <div className="text-sm text-muted-foreground">No history yet</div>;
  }
  return (
    <Suspense fallback={<Skeleton className="h-24 w-full" />}>
      <ChartInner data={data} />
    </Suspense>
  );
}
