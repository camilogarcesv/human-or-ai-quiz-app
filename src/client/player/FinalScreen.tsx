import { Bot, Trophy, User } from 'lucide-react';
import type { PlayerFinal } from '../../shared/protocol.ts';
import { formatPoints, ordinal } from '../lib/format.ts';
import { Centered } from './PlayerFrame.tsx';

/** A summary card that looks good in a screenshot. */
export function FinalScreen({
  final,
  nickname,
  title,
}: {
  final: PlayerFinal;
  nickname: string;
  title: string;
}) {
  const podium = final.position <= 3;
  return (
    <Centered>
      <div className="w-full max-w-sm animate-pop overflow-hidden rounded-3xl bg-linear-to-br from-human-deep via-ai-deep to-ink p-[2px]">
        <div className="flex flex-col items-center gap-4 rounded-[calc(1.5rem-2px)] bg-ink/90 px-6 py-8">
          <div className="flex items-center gap-2 text-white/70" aria-hidden>
            <User className="size-5" /> <Bot className="size-5" />
            <span className="text-sm font-semibold">{title}</span>
          </div>
          {podium && <Trophy className="size-14 text-human" strokeWidth={2} aria-hidden />}
          <p className="font-display text-2xl font-bold break-all">{nickname}</p>
          <p className="font-display text-7xl leading-none font-bold">{ordinal(final.position)}</p>
          <p className="text-white/70">of {final.totalPlayers} players</p>
          <dl className="grid w-full grid-cols-2 gap-3 pt-2">
            <div className="rounded-2xl bg-panel p-3">
              <dt className="text-sm text-white/60">Score</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">
                {formatPoints(final.score)}
              </dd>
            </div>
            <div className="rounded-2xl bg-panel p-3">
              <dt className="text-sm text-white/60">Correct</dt>
              <dd className="font-display text-2xl font-bold">
                {final.correctCount}/{final.totalQuestions}
              </dd>
            </div>
          </dl>
        </div>
      </div>
      <p className="text-white/60">Thanks for playing!</p>
    </Centered>
  );
}
