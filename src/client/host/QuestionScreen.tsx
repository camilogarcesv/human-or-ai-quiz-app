import { Users } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { HostView, RoundView, TimerView } from '../../shared/protocol.ts';
import { CountdownRing } from '../components/CountdownRing.tsx';
import { OptionChip } from '../components/OptionChip.tsx';
import { playTick } from '../lib/sound.ts';
import { useRemainingMs } from '../lib/useRemainingMs.ts';
import { QuestionContent } from './QuestionContent.tsx';

type Question = NonNullable<HostView['question']>;

/** Ticks once per second while the timer runs (renders nothing). */
function TickSound({ timer }: { timer: TimerView }) {
  const seconds = Math.ceil(useRemainingMs(timer) / 1000);
  const last = useRef(seconds);
  useEffect(() => {
    if (seconds !== last.current && seconds > 0 && !timer.paused && !timer.closed) {
      playTick(seconds <= 5);
    }
    last.current = seconds;
  }, [seconds, timer.paused, timer.closed]);
  return null;
}

export function QuestionScreen({
  question,
  round,
  sound,
}: {
  question: Question;
  round: RoundView;
  sound: boolean;
}) {
  return (
    <div className="grid min-h-0 flex-1 animate-rise grid-cols-[1fr_auto] grid-rows-[auto_1fr_auto] gap-x-12 gap-y-6 px-16 py-6">
      <h1 className="col-span-2 text-center font-display text-[clamp(2.5rem,3.4vw,4.5rem)] leading-tight font-bold">
        {question.prompt ??
          round.subtitle ??
          `${round.options[0].label} or ${round.options[1].label}?`}
      </h1>

      <div className="flex h-full min-h-0 items-center justify-center">
        <QuestionContent question={question} />
      </div>

      <div className="flex flex-col items-center justify-center gap-8">
        <CountdownRing timer={question.timer} size={200} />
        {sound && <TickSound timer={question.timer} />}
        <p className="flex flex-col items-center text-[1.75rem]" aria-live="polite">
          <span className="flex items-center gap-2 font-display text-[3rem] leading-none font-bold tabular-nums">
            <Users className="size-9" aria-hidden />
            {question.answered}
            <span className="text-white/50">/ {question.expected}</span>
          </span>
          answered
        </p>
      </div>

      <div className="col-span-2 flex justify-center gap-8">
        <OptionChip option={round.options[0]} size="xl" />
        <OptionChip option={round.options[1]} size="xl" />
      </div>
    </div>
  );
}
