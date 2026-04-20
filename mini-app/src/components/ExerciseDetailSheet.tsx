import { lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import ProgressionChart from './ProgressionChart';
import { useExerciseHistory } from '@/features/library/useExerciseHistory';
import { supabase } from '@/lib/supabase';
import { extractYouTubeId, youtubeSearchUrl, openExternalLink } from '@/lib/youtube';
import { PlayCircle } from 'lucide-react';

const LiteYouTubeEmbed = lazy(() => import('react-lite-youtube-embed'));

interface SearchRow {
  id: string;
  name: string;
  muscle_group_primary: string;
  equipment_required: string[] | null;
  video_url: string | null;
}

interface ExerciseDetail extends SearchRow {
  form_cues: string[] | null;
  description: string | null;
  difficulty: string | null;
}

interface Props {
  open: boolean;
  exercise: SearchRow | null;
  onClose: () => void;
  userId: string;
}

export function ExerciseDetailSheet({ open, exercise, onClose, userId }: Props) {
  const detailQuery = useQuery<ExerciseDetail | null>({
    queryKey: ['exerciseDetail', exercise?.id ?? null],
    queryFn: async () => {
      if (!exercise?.id) return null;
      const { data, error } = await supabase
        .from('exercises')
        .select(
          'id, name, muscle_group_primary, equipment_required, video_url, form_cues, description, difficulty',
        )
        .eq('id', exercise.id)
        .single();
      if (error) throw error;
      return data as ExerciseDetail;
    },
    enabled: !!exercise?.id && open,
    staleTime: 5 * 60_000,
  });

  const { data: history = [] } = useExerciseHistory(userId, exercise?.id ?? null);

  if (!exercise) return null;

  const detail = detailQuery.data;
  const ytId = extractYouTubeId(detail?.video_url ?? exercise.video_url);

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="text-2xl font-bold">{exercise.name}</SheetTitle>
        </SheetHeader>
        {ytId ? (
          <Suspense fallback={<Skeleton className="aspect-video w-full mt-4" />}>
            <div className="mt-4">
              <LiteYouTubeEmbed id={ytId} title={exercise.name} poster="hqdefault" />
            </div>
          </Suspense>
        ) : (
          <button
            type="button"
            onClick={() => openExternalLink(youtubeSearchUrl(exercise.name))}
            className="mt-4 w-full min-h-11 flex items-center justify-center gap-2 rounded-lg border border-stroke bg-raised px-3 text-sm font-semibold text-t1 hover:bg-elevated"
            data-testid="watch-demo-link"
          >
            <PlayCircle className="h-4 w-4 text-red-500" strokeWidth={1.8} aria-hidden />
            Watch demo on YouTube
          </button>
        )}
        <dl className="mt-4 space-y-3">
          <div>
            <dt className="text-xs uppercase text-muted-foreground">Primary muscle</dt>
            <dd className="text-base">{exercise.muscle_group_primary}</dd>
          </div>
          {(detail?.equipment_required ?? exercise.equipment_required) &&
            (detail?.equipment_required ?? exercise.equipment_required)!.length > 0 && (
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Equipment</dt>
                <dd className="text-base">
                  {(detail?.equipment_required ?? exercise.equipment_required)!.join(', ')}
                </dd>
              </div>
            )}
          {detail?.form_cues && detail.form_cues.length > 0 && (
            <div>
              <dt className="text-xs uppercase text-muted-foreground">Form cues</dt>
              <dd>
                <ul className="list-disc pl-5 text-base">
                  {detail.form_cues.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
          {detail?.description && (
            <div>
              <dt className="text-xs uppercase text-muted-foreground">Description</dt>
              <dd className="text-base">{detail.description}</dd>
            </div>
          )}
          <div>
            <dt className="text-xs uppercase text-muted-foreground">Progression</dt>
            <dd className="mt-2">
              {history.length === 0 ? (
                <div className="text-sm text-muted-foreground">No history yet</div>
              ) : (
                <ProgressionChart data={history} />
              )}
            </dd>
          </div>
        </dl>
      </SheetContent>
    </Sheet>
  );
}
