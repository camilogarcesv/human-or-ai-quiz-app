import type { HostView } from '../../shared/protocol.ts';

type Question = NonNullable<HostView['question']>;

/** The image or text being judged, as large as the space allows. */
export function QuestionContent({
  question,
  compact = false,
}: {
  question: Question;
  compact?: boolean;
}) {
  if (question.imageUrl) {
    return (
      <img
        src={question.imageUrl}
        alt={question.prompt ?? `Question ${question.number}`}
        className="max-h-full max-w-full rounded-3xl object-contain shadow-2xl"
      />
    );
  }
  return (
    <blockquote
      className={`mx-auto max-h-full max-w-[60ch] overflow-y-auto rounded-3xl bg-panel px-12 py-10 leading-snug font-medium ${compact ? 'text-[clamp(2.5rem,2.4vw,3rem)]' : 'text-[clamp(2.5rem,3.2vw,4rem)]'}`}
    >
      {question.text}
    </blockquote>
  );
}
