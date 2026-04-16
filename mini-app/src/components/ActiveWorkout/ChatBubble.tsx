interface Props {
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
}

export function ChatBubble({ role, content, isStreaming }: Props) {
  const isCoach = role === 'assistant';

  return (
    <div className={`flex ${isCoach ? 'justify-start' : 'justify-end'}`}>
      <div
        className={`max-w-[82%] p-3 ${
          isCoach
            ? 'bg-raised border border-stroke rounded-xl rounded-bl-sm'
            : 'bg-tealMuted border border-teal/20 rounded-xl rounded-br-sm'
        }`}
      >
        {isCoach && (
          <div className="text-[10px] text-t4 font-semibold mb-1">Coach</div>
        )}
        {isStreaming && !content ? (
          <div className="flex gap-1 items-center h-5">
            <span className="w-1.5 h-1.5 bg-t4 rounded-full animate-bounce [animation-delay:0ms]" />
            <span className="w-1.5 h-1.5 bg-t4 rounded-full animate-bounce [animation-delay:150ms]" />
            <span className="w-1.5 h-1.5 bg-t4 rounded-full animate-bounce [animation-delay:300ms]" />
          </div>
        ) : (
          <div className="text-[13px] leading-relaxed text-t1 whitespace-pre-wrap">
            {content}
          </div>
        )}
      </div>
    </div>
  );
}
