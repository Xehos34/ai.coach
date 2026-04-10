import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

// Mock supabase before importing anything that uses it
vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
  },
}));

import Dashboard from './Dashboard';
import { supabase } from '@/lib/supabase';

function makeChain(resolveWith: unknown) {
  const chain: Record<string, unknown> = {};
  const methods = ['select', 'eq', 'in', 'gt', 'gte', 'order', 'limit', 'maybeSingle', 'update', 'single'];
  methods.forEach((m) => {
    chain[m] = vi.fn(() => chain);
  });
  // maybeSingle resolves the promise
  (chain.maybeSingle as ReturnType<typeof vi.fn>).mockResolvedValue(resolveWith);
  (chain.single as ReturnType<typeof vi.fn>).mockResolvedValue(resolveWith);
  return chain;
}

function makeFromMock(responses: Record<string, unknown>) {
  return (table: string) => {
    const resp = responses[table] ?? { data: null, error: null };
    return makeChain(resp);
  };
}

function wrapper(children: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const mockAuthUser = (firstName?: string) => {
  (supabase.auth.getUser as ReturnType<typeof vi.fn>).mockResolvedValue({
    data: {
      user: {
        id: 'user-123',
        user_metadata: firstName ? { first_name: firstName } : {},
      },
    },
    error: null,
  });
};

const mockActiveProgram = {
  data: { id: 'prog-1', name: 'Push Pull Legs', duration_weeks: 8, current_week: 2, status: 'active' },
  error: null,
};
const mockGeneratingProgram = {
  data: { id: 'prog-2', name: 'New Program', duration_weeks: 8, current_week: 1, status: 'generating' },
  error: null,
};
const mockReadyProgram = {
  data: { id: 'prog-3', name: 'Ready Program', duration_weeks: 12, current_week: 1, status: 'ready' },
  error: null,
};
const mockNoProgram = { data: null, error: null };
const mockScheduledSession = {
  data: {
    id: 'sess-1',
    day_name: 'Push',
    day_number: 3,
    week_number: 2,
    status: 'scheduled',
    workout_exercises: [{ count: 5 }],
  },
  error: null,
};
const mockInProgressSession = {
  data: {
    id: 'sess-2',
    day_name: 'Pull',
    day_number: 4,
    week_number: 2,
    status: 'in_progress',
    workout_exercises: [{ count: 6 }],
  },
  error: null,
};
const mockNoSession = { data: null, error: null };
const mockNextSession = {
  data: { day_name: 'Legs', scheduled_date: '2026-04-11' },
  error: null,
};
const mockStreak: Array<{ scheduled_date: string; status: string; completed_at: string | null }> = [];

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders "START ▶" button when a session is scheduled', async () => {
    mockAuthUser('Pablo');
    let callCount = 0;
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
      if (table === 'workout_programs') return makeChain(mockActiveProgram);
      if (table === 'workout_sessions') {
        callCount++;
        if (callCount === 1) return makeChain(mockScheduledSession); // today's session
        return makeChain({ data: mockStreak, error: null }); // streak
      }
      return makeChain({ data: null, error: null });
    });

    render(wrapper(<Dashboard />));

    const btn = await screen.findByText('START ▶');
    expect(btn).toBeInTheDocument();
    expect(await screen.findByText(/Day 3: Push/)).toBeInTheDocument();
    expect(await screen.findByText('5 exercises')).toBeInTheDocument();
  });

  it('renders "RESUME ▶" button when a session is in_progress', async () => {
    mockAuthUser('Pablo');
    let callCount = 0;
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
      if (table === 'workout_programs') return makeChain(mockActiveProgram);
      if (table === 'workout_sessions') {
        callCount++;
        if (callCount === 1) return makeChain(mockInProgressSession); // today's session
        return makeChain({ data: mockStreak, error: null }); // streak
      }
      return makeChain({ data: null, error: null });
    });

    render(wrapper(<Dashboard />));

    expect(await screen.findByText('RESUME ▶')).toBeInTheDocument();
  });

  it('renders "🛌 Rest day" when no session today but program exists', async () => {
    mockAuthUser('Pablo');
    let callCount = 0;
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
      if (table === 'workout_programs') return makeChain(mockActiveProgram);
      if (table === 'workout_sessions') {
        callCount++;
        if (callCount === 1) return makeChain(mockNoSession); // no today session
        if (callCount === 2) return makeChain(mockNextSession); // next session
        return makeChain({ data: mockStreak, error: null }); // streak
      }
      return makeChain({ data: null, error: null });
    });

    render(wrapper(<Dashboard />));

    expect(await screen.findByText('🛌 Rest day')).toBeInTheDocument();
  });

  it('renders "Building your program…" when program status is generating', async () => {
    mockAuthUser('Pablo');
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
      if (table === 'workout_programs') return makeChain(mockGeneratingProgram);
      return makeChain({ data: mockStreak, error: null });
    });

    render(wrapper(<Dashboard />));

    expect(await screen.findByText('Building your program…')).toBeInTheDocument();
    expect(await screen.findByText('This usually takes about 30 seconds')).toBeInTheDocument();
  });

  it('renders "Your program is ready" when program status is ready', async () => {
    mockAuthUser('Pablo');
    let callCount = 0;
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
      if (table === 'workout_programs') return makeChain(mockReadyProgram);
      if (table === 'workout_sessions') {
        callCount++;
        if (callCount === 1) return makeChain(mockNoSession); // no today session
        if (callCount === 2) return makeChain(mockNextSession); // next session lookup
        return makeChain({ data: mockStreak, error: null });
      }
      return makeChain({ data: null, error: null });
    });

    render(wrapper(<Dashboard />));

    expect(await screen.findByText('Your program is ready')).toBeInTheDocument();
  });
});
