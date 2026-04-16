import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useCoachStore } from '@/features/coach/coachStore';
import { useCoachChat } from '@/features/coach/useCoachChat';
import {
  buildChipPrompt,
  type ChipLabel,
  type ExerciseContext,
} from '@/features/coach/promptTemplates';
import { ChatBubble } from './ChatBubble';
import { QuickActionChips } from './QuickActionChips';

interface WorkoutExercise {
  id: string;
  target_sets: number;
  exercise: { name: string };
  workout_sets: Array<{
    completed: boolean;
    skipped: boolean;
    weight_kg: number | null;
    reps: number | null;
    rpe: number | null;
  }>;
}

interface Props {
  sessionId: string;
  programId: string | null;
  currentExercise: WorkoutExercise | null;
  session: unknown;
  userId: string;
}

export function CoachTab({
  sessionId,
  programId,
  currentExercise,
  session,
  userId,
}: Props) {
  const messages = useCoachStore((s) => s.messages);
  const isStreaming = useCoachStore((s) => s.isStreaming);
  const streamingContent = useCoachStore((s) => s.streamingContent);
  const storeSessionId = useCoachStore((s) => s.sessionId);

  const { sendMessage } = useCoachChat({
    sessionId,
    programId,
    session,
    userId,
  });

  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // Reset store when session changes
  useEffect(() => {
    if (storeSessionId !== sessionId) {
      useCoachStore.getState().reset(sessionId);
    }
  }, [sessionId, storeSessionId]);

  // Auto-scroll to bottom on new messages or streaming content
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingContent]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput('');
    sendMessage(trimmed);
  };

  const getExerciseContext = (): ExerciseContext => {
    if (!currentExercise) {
      return {
        name: 'current exercise',
        lastSetWeight: null,
        lastSetReps: null,
        lastSetRpe: null,
        setsCompleted: 0,
        targetSets: 0,
      };
    }
    const completedSets = currentExercise.workout_sets.filter(
      (s) => s.completed && !s.skipped
    );
    const lastSet = completedSets[completedSets.length - 1];
    return {
      name: currentExercise.exercise.name,
      lastSetWeight: lastSet?.weight_kg ?? null,
      lastSetReps: lastSet?.reps ?? null,
      lastSetRpe: lastSet?.rpe ?? null,
      setsCompleted: completedSets.length,
      targetSets: currentExercise.target_sets,
    };
  };

  const handleChipPress = (chip: ChipLabel) => {
    if (isStreaming) return;
    const ctx = getExerciseContext();
    const prompt = buildChipPrompt(chip, ctx);
    sendMessage(prompt);
  };

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 180px)' }}>
      {/* Message list */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-2.5 py-2">
        {messages.length === 0 && !isStreaming && (
          <div className="flex-1 flex items-center justify-center text-t4 text-[13px]">
            Ask your coach anything about your workout
          </div>
        )}
        {messages.map((msg) => (
          <ChatBubble key={msg.id} role={msg.role} content={msg.content} />
        ))}
        {isStreaming && (
          <ChatBubble
            role="assistant"
            content={streamingContent}
            isStreaming
          />
        )}

        {/* Quick-action chips after messages */}
        {messages.length > 0 && (
          <QuickActionChips
            onChipPress={handleChipPress}
            disabled={isStreaming}
          />
        )}

        {/* Empty state chips */}
        {messages.length === 0 && !isStreaming && (
          <QuickActionChips
            onChipPress={handleChipPress}
            disabled={isStreaming}
          />
        )}

        <div ref={scrollRef} />
      </div>

      {/* Input area */}
      <form
        onSubmit={handleSubmit}
        className="flex gap-2 pt-2.5 border-t border-stroke"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask your coach..."
          className="flex-1 bg-elevated border border-stroke rounded-xl px-3.5 py-2.5 text-[13px] text-t1 font-sans placeholder:text-t4 outline-none focus:border-teal/40 transition-colors"
          disabled={isStreaming}
        />
        <button
          type="submit"
          disabled={isStreaming || !input.trim()}
          className="w-10 h-10 bg-teal rounded-xl grid place-items-center disabled:opacity-40 transition-opacity"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--btnText)"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </form>
    </div>
  );
}
