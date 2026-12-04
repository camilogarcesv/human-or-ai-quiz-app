import { Check } from 'lucide-react';
import type { HostView, OptionView, RoundView } from '../../shared/protocol.ts';
import { OPTION_STYLES } from '../lib/options.tsx';
import { QuestionContent } from './QuestionContent.tsx';

type Question = NonNullable<HostView['question']>;
type Reveal = NonNullable<HostView['reveal']>;

/** One option's share of the votes. The correct one is outlined; the other fades back. */
function VoteBar({
  option,
  votes,
  total,
  correct,
}: {
  option: OptionView;
  votes: number;
  total: number;
  correct: boolean;
}) {
  const { Icon, chip } = OPTION_STYLES[option.icon];
  const share = total > 0 ? votes / total : 0;
  return (
    <div
      className={`flex flex-col gap-2 rounded-3xl px-6 py-4 transition-opacity duration-300 ${correct ? 'bg-panel ring-4 ring-white' : 'bg-panel/60 opacity-45'}`}
    >
      <div className="flex items-center justify-between gap-4">
        <span
          className={`inline-flex items-center gap-2 rounded-full px-5 py-1 font-display text-[clamp(2rem,2.6vw,3rem)] font-bold ${chip}`}
        >
          <Icon className="size-9" strokeWidth={2.5} aria-hidden />
          {option.label}
        </span>
        {correct && (
          <span className="flex animate-pop items-center gap-2 font-display text-[1.75rem] font-bold">
            <Check className="size-9 text-real" strokeWidth={3} aria-hidden /> Correct
          </span>
        )}
      </div>
      <div className="flex items-center gap-4">
        <div className="h-6 flex-1 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full origin-left animate-[grow_700ms_ease-out_both] rounded-full ${chip}`}
            style={{ width: `${share * 100}%` }}
          />
        </div>
        <span className="w-40 text-right font-display text-[1.75rem] font-bold tabular-nums">
          {votes} <span className="text-white/60">({Math.round(share * 100)}%)</span>
        </span>
      </div>
    </div>
  );
}

export function RevealScreen({
  question,
  round,
  reveal,
}: {
  question: Question;
  round: RoundView;
  reveal: Reveal;
}) {
  const total = Object.values(reveal.votes).reduce((a, b) => a + b, 0);
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[1fr_1.1fr] gap-12 px-16 py-4">
      <div className="flex h-full min-h-0 items-center justify-center">
        <QuestionContent question={question} compact />
      </div>
      <div className="flex min-h-0 animate-rise flex-col justify-center gap-4">
        {round.options.map((o) => (
          <VoteBar
            key={o.id}
            option={o}
            votes={reveal.votes[o.id] ?? 0}
            total={total}
            correct={o.id === reveal.correctOptionId}
          />
        ))}
        <p className="text-[1.75rem] leading-tight text-white/70">
          {total === 0 ? 'Nobody answered.' : `${total} ${total === 1 ? 'answer' : 'answers'}`}
        </p>
        {reveal.text && (
          <p className="animate-rise rounded-3xl bg-white/5 px-6 py-4 text-[clamp(1.75rem,2.2vw,2.75rem)] leading-snug [animation-delay:300ms]">
            {reveal.text}
          </p>
        )}
      </div>
    </div>
  );
}
