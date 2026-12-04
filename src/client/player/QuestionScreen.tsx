import { Eye, Pause } from 'lucide-react';
import type { PlayerView, RoundView } from '../../shared/protocol.ts';
import { AnswerButton } from '../components/AnswerButton.tsx';
import { TimerBar } from '../components/TimerBar.tsx';
import { playerStore } from './player-store.ts';

type Question = NonNullable<PlayerView['question']>;

/** The two big buttons always stay on screen; only the text area scrolls if it is long. */
export function QuestionScreen({
  question,
  round,
  error,
}: {
  question: Question;
  round: RoundView;
  error: string | null;
}) {
  const paused = question.timer.paused;
  return (
    <div className="flex min-h-0 flex-1 animate-rise flex-col gap-4 pt-2">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-lg font-bold">
          Question {question.number}
          <span className="text-white/50"> / {question.total}</span>
        </span>
        {question.prompt && (
          <span className="truncate pl-3 text-sm text-white/70">{question.prompt}</span>
        )}
      </div>
      <TimerBar timer={question.timer} />

      <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
        {question.text ? (
          <p className="rounded-2xl bg-panel p-4 text-lg leading-snug whitespace-pre-line">
            {question.text}
          </p>
        ) : (
          <p className="flex items-center justify-center gap-2 text-lg text-white/70">
            <Eye className="size-6" aria-hidden /> Look at the big screen
          </p>
        )}
      </div>

      <p className="min-h-6 text-center font-semibold text-human" role="alert">
        {paused ? (
          <span className="inline-flex items-center gap-1.5">
            <Pause className="size-4" aria-hidden /> Paused. Hang on!
          </span>
        ) : (
          error
        )}
      </p>
      <div className="flex h-[42%] min-h-52 flex-col gap-3">
        {round.options.map((option) => (
          <AnswerButton
            key={option.id}
            option={option}
            disabled={paused}
            onSelect={() => void playerStore.answer(question.id, option.id)}
          />
        ))}
      </div>
    </div>
  );
}
