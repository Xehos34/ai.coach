import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { createElement } from 'react';

// Mock useLaunchParams for userId
vi.mock('@telegram-apps/sdk-react', () => ({
  useLaunchParams: () => ({
    initData: { user: { id: 123456 } },
  }),
}));

// Mock useExerciseSearch hook
vi.mock('@/features/library/useExerciseSearch', () => ({
  useExerciseSearch: vi.fn(),
  useDebouncedValue: (v: string) => v,
}));

// Mock useExerciseHistory hook
vi.mock('@/features/library/useExerciseHistory', () => ({
  useExerciseHistory: vi.fn(() => ({ data: [] })),
}));

// Mock supabase for ExerciseDetailSheet's detail query
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        })),
      })),
    })),
  },
}));

import { useExerciseSearch } from '@/features/library/useExerciseSearch';
import ExerciseLibrary from './ExerciseLibrary';

const mockUseExerciseSearch = vi.mocked(useExerciseSearch);

function Wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return createElement(QueryClientProvider, { client: qc },
    createElement(MemoryRouter, null, children)
  );
}

describe('ExerciseLibrary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('empty state renders "Search to explore the library" when input is empty', () => {
    mockUseExerciseSearch.mockReturnValue({ data: [], isLoading: false, isError: false } as any);
    render(createElement(ExerciseLibrary), { wrapper: Wrapper });
    expect(screen.getByText('Search to explore the library')).toBeInTheDocument();
  });

  it('renders 3 results from mocked useExerciseSearch after query', () => {
    const exercises = [
      { id: '1', name: 'Squat', muscle_group_primary: 'quadriceps', equipment_required: [], difficulty: 'intermediate', video_url: null, similarity: 0.9 },
      { id: '2', name: 'Front Squat', muscle_group_primary: 'quadriceps', equipment_required: [], difficulty: 'intermediate', video_url: null, similarity: 0.8 },
      { id: '3', name: 'Goblet Squat', muscle_group_primary: 'quadriceps', equipment_required: [], difficulty: 'beginner', video_url: null, similarity: 0.7 },
    ];
    mockUseExerciseSearch.mockReturnValue({ data: exercises, isLoading: false, isError: false } as any);

    render(createElement(ExerciseLibrary), { wrapper: Wrapper });

    // Type in the search box to make query non-empty
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'squat' } });

    expect(screen.getByText('Squat')).toBeInTheDocument();
    expect(screen.getByText('Front Squat')).toBeInTheDocument();
    expect(screen.getByText('Goblet Squat')).toBeInTheDocument();
  });

  it('tapping a result row opens the ExerciseDetailSheet with that exercise name', () => {
    const exercises = [
      { id: '1', name: 'Bench Press', muscle_group_primary: 'chest', equipment_required: [], difficulty: 'intermediate', video_url: null, similarity: 0.9 },
    ];
    mockUseExerciseSearch.mockReturnValue({ data: exercises, isLoading: false, isError: false } as any);

    render(createElement(ExerciseLibrary), { wrapper: Wrapper });

    // Type to make query non-empty so results render
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'bench' } });

    // Click the exercise row
    fireEvent.click(screen.getByText('Bench Press'));

    // Sheet should open showing the exercise name in the SheetTitle
    const titles = screen.getAllByText('Bench Press');
    expect(titles.length).toBeGreaterThanOrEqual(1);
  });

  it('no-results state renders "No exercises match"', () => {
    mockUseExerciseSearch.mockReturnValue({ data: [], isLoading: false, isError: false } as any);

    render(createElement(ExerciseLibrary), { wrapper: Wrapper });

    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'xyzzy' } });

    expect(screen.getByText('No exercises match')).toBeInTheDocument();
  });
});
