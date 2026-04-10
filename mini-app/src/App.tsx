import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { ThemeBridge } from './components/ThemeBridge';
import { BottomTabs } from './components/BottomTabs';
import Dashboard from './pages/Dashboard';
import ExerciseLibrary from './pages/ExerciseLibrary';
import ActiveWorkout from './pages/ActiveWorkout';
import WorkoutHistory from './pages/WorkoutHistory';

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeBridge />
      <BrowserRouter>
        <div className="min-h-screen bg-background pb-16 text-foreground">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/exercises" element={<ExerciseLibrary />} />
            <Route path="/workout/:sessionId" element={<ActiveWorkout />} />
            <Route path="/history" element={<WorkoutHistory />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <BottomTabs />
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
