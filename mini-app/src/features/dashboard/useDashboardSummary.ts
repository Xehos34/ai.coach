import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { startOfWeek, format } from 'date-fns';

export interface StatTiles {
  workoutsCount: number;
  totalVolumeKg: number;
  newPrsCount: number;
}

export interface VolumeBar {
  day: string;
  volumeKg: number;
}

export interface HeatmapCell {
  day: string;
  hasSession: boolean;
}

export interface DashboardSummary {
  statTiles: StatTiles;
  volumeBars: VolumeBar[];
  heatmap: HeatmapCell[];
}

export function useDashboardSummary(userId: string | undefined) {
  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');

  return useQuery<DashboardSummary>({
    queryKey: ['dashboard', 'summary', userId, weekStart],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_dashboard_summary', {
        p_user_id: userId!,
        p_week_start: weekStart,
      });
      if (error) throw error;

      const raw = data as {
        stat_tiles: { workouts_count: number; total_volume_kg: number; new_prs_count: number };
        volume_bars: { day: string; volume_kg: number }[];
        heatmap: { day: string; has_session: boolean }[];
      };

      return {
        statTiles: {
          workoutsCount: raw.stat_tiles.workouts_count,
          totalVolumeKg: raw.stat_tiles.total_volume_kg,
          newPrsCount: raw.stat_tiles.new_prs_count,
        },
        volumeBars: raw.volume_bars.map((b) => ({ day: b.day, volumeKg: b.volume_kg })),
        heatmap: raw.heatmap.map((c) => ({ day: c.day, hasSession: c.has_session })),
      };
    },
  });
}
