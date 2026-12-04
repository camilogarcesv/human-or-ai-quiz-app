import { CircleCheck, CircleX, Clock, Flame } from 'lucide-react';
import type { PlayerResult, PlayerSelf, RoundView } from '../../shared/protocol.ts';
import { OptionChip } from '../components/OptionChip.tsx';
import { formatPoints, ordinal } from '../lib/format.ts';
import { Centered } from './PlayerFrame.tsx';

export function ResultScreen({
  result,
  me,
  round,
  leaderboard,
}: {
  result: PlayerResult;
  me: PlayerSelf;
  round: RoundView;
  leaderboard: boolean;
}) {
  const correctOption = round.options.find((o) => o.id === result.correctOptionId);
  const answered = result.optionId !== null;
  const [Icon, title, tone] = result.correct
    ? [CircleCheck, 'Correct!', 'bg-real text-ink']
    : answered
      ? [CircleX, 'Not quite', 'bg-fake text-white']
      : [Clock, "Time's up", 'bg-white/15 text-white'];

  return (
    <Centered>
      <span className={`grid size-24 animate-pop place-items-center rounded-full ${tone}`}>
        <Icon className="size-14" strokeWidth={2.5} aria-hidden />
      </span>
      <h1 className="font-display text-5xl font-bold">{title}</h1>
      {result.correct ? (
        <p className="animate-pop font-display text-4xl font-bold text-real [animation-delay:150ms]">
          +{formatPoints(result.points)}
        </p>
      ) : (
        correctOption && (
          <p className="flex items-center gap-2 text-lg text-white/80">
            The answer was <OptionChip option={correctOption} />
          </p>
        )
      )}
      {result.correct && me.streak >= 2 && (
        <p className="flex items-center gap-1.5 font-semibold text-human">
          <Flame className="size-5" aria-hidden /> {me.streak} in a row
        </p>
      )}
      <dl className="grid w-full max-w-xs grid-cols-2 gap-3 pt-2">
        <div className="rounded-2xl bg-panel p-4">
          <dt className="text-sm text-white/60">Score</dt>
          <dd className="font-display text-2xl font-bold tabular-nums">{formatPoints(me.score)}</dd>
        </div>
        <div className="rounded-2xl bg-panel p-4">
          <dt className="text-sm text-white/60">Position</dt>
          <dd className="font-display text-2xl font-bold">{ordinal(me.position)}</dd>
        </div>
      </dl>
      <p className="text-white/60">
        {leaderboard
          ? 'Check the leaderboard on the big screen.'
          : `You are ${ordinal(me.position)}.`}
      </p>
    </Centered>
  );
}
