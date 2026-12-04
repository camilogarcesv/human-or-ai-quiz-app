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
  // Poems and longer passages get a smaller size so they fit a 720p projector without scrolling.
  const text = question.text ?? '';
  const long = text.split('\n').length > 4 || text.length > 200;
  const size = compact
    ? long
      ? 'py-5 leading-tight text-[clamp(1.375rem,1.6vw,2.25rem)]'
      : 'py-10 leading-snug text-[clamp(2.5rem,2.4vw,3rem)]'
    : long
      ? 'py-5 leading-tight text-[clamp(1.625rem,2.2vw,2.75rem)]'
      : 'py-10 leading-snug text-[clamp(2.5rem,3.2vw,4rem)]';
  return (
    <blockquote
      className={`mx-auto max-h-full max-w-[60ch] overflow-y-auto rounded-3xl bg-panel px-12 font-medium whitespace-pre-line ${size}`}
    >
      {question.text}
    </blockquote>
  );
}
