import { useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useCoachStore, type ChatMessage } from './coachStore';
import { buildContextBundle } from './contextBundle';

interface UseCoachChatOptions {
  sessionId: string;
  programId: string | null;
  /** The already-loaded session object from useSession (avoids refetch) */
  session: unknown;
  userId: string;
}

/**
 * Streaming chat hook using fetch + ReadableStream.
 * Posts to the coach-chat Edge Function and streams SSE deltas into coachStore.
 */
export function useCoachChat({
  sessionId,
  programId,
  session,
  userId,
}: UseCoachChatOptions) {
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async (content: string) => {
      const store = useCoachStore.getState();
      if (store.isStreaming) return;

      // 1. Add user message to store
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content,
        timestamp: Date.now(),
      };
      store.addMessage(userMsg);
      store.setStreaming(true);
      store.setStreamingContent('');

      try {
        // 2. Build context bundle
        const context = await buildContextBundle(
          session as Parameters<typeof buildContextBundle>[0],
          userId
        );

        // 3. Get auth token
        const {
          data: { session: authSession },
        } = await supabase.auth.getSession();
        const token = authSession?.access_token;
        if (!token) {
          throw new Error('Not authenticated');
        }

        // 4. Build messages array (all store messages + current userMsg)
        // FIX (Gap 6): store.getState() captures a snapshot before addMessage completes;
        // re-reading store.messages misses userMsg. Build from local union instead.
        const allMessages = [...store.messages, userMsg].map((m) => ({
          role: m.role,
          content: m.content,
        }));

        // 5. POST to coach-chat Edge Function
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const controller = new AbortController();
        abortRef.current = controller;

        const response = await fetch(
          `${supabaseUrl}/functions/v1/coach-chat`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              messages: allMessages,
              context,
              workout_session_id: sessionId,
              program_id: programId,
            }),
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Coach chat error: ${response.status} ${errText}`);
        }

        // 6. Stream the SSE response via ReadableStream
        const reader = response.body?.getReader();
        if (!reader) throw new Error('No response body');

        const decoder = new TextDecoder();
        let accumulated = '';
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Process complete SSE lines
          const lines = buffer.split('\n');
          // Keep last potentially incomplete line in buffer
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            // Skip empty lines and SSE comments (keep-alives)
            if (!trimmed || trimmed.startsWith(':')) continue;

            if (trimmed.startsWith('data: ')) {
              const data = trimmed.slice(6);

              // Stream termination
              if (data === '[DONE]') {
                break;
              }

              try {
                const parsed = JSON.parse(data);
                const delta = parsed.choices?.[0]?.delta?.content;
                if (delta) {
                  accumulated += delta;
                  useCoachStore.getState().setStreamingContent(accumulated);
                }
              } catch {
                // Skip malformed JSON chunks
              }
            }
          }
        }

        // 7. Finalize: add complete assistant message to store
        if (accumulated) {
          const assistantMsg: ChatMessage = {
            id: `assistant-${Date.now()}`,
            role: 'assistant',
            content: accumulated,
            timestamp: Date.now(),
          };
          useCoachStore.getState().addMessage(assistantMsg);
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        // Add error message so user sees feedback
        const errMsg: ChatMessage = {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: 'Sorry, I had trouble responding. Please try again.',
          timestamp: Date.now(),
        };
        useCoachStore.getState().addMessage(errMsg);
        console.error('[useCoachChat]', err);
      } finally {
        useCoachStore.getState().setStreaming(false);
        useCoachStore.getState().setStreamingContent('');
        abortRef.current = null;
      }
    },
    [sessionId, programId, session, userId]
  );

  const cancelStream = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { sendMessage, cancelStream };
}
