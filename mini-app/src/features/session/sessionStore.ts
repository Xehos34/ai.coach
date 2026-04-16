import { create } from 'zustand';

interface StepperState {
  weight: number;
  reps: number;
  setWeight: (n: number) => void;
  setReps: (n: number) => void;
  incWeight: (delta: number) => void;
  incReps: (delta: number) => void;
  reset: (weight: number, reps: number) => void;
}

export const useStepperStore = create<StepperState>((set) => ({
  weight: 0,
  reps: 0,
  setWeight: (weight) => set({ weight }),
  setReps: (reps) => set({ reps }),
  incWeight: (delta) =>
    set((s) => ({ weight: Math.max(0, Math.round((s.weight + delta) * 100) / 100) })),
  incReps: (delta) => set((s) => ({ reps: Math.max(0, s.reps + delta) })),
  reset: (weight, reps) => set({ weight, reps }),
}));

/* ---------- Session UI state (tab toggle) ---------- */

// FIX (Gap 3c/4): Timer tab removed — tab union is now 'log' | 'coach' only
interface SessionUiState {
  activeTab: 'log' | 'coach';
  setActiveTab: (tab: 'log' | 'coach') => void;
}

export const useSessionUiStore = create<SessionUiState>((set) => ({
  activeTab: 'log',
  setActiveTab: (activeTab) => set({ activeTab }),
}));
