import { Bot, User } from 'lucide-react';
import { Centered } from './PlayerFrame.tsx';

export function WaitingScreen({
  nickname,
  playerCount,
}: {
  nickname: string;
  playerCount: number;
}) {
  return (
    <Centered>
      <div className="flex gap-4" aria-hidden>
        <span className="grid size-20 animate-float place-items-center rounded-3xl bg-human text-ink">
          <User className="size-11" strokeWidth={2.5} />
        </span>
        <span className="grid size-20 animate-float place-items-center rounded-3xl bg-ai-deep text-white [animation-delay:600ms]">
          <Bot className="size-11" strokeWidth={2.5} />
        </span>
      </div>
      <h1 className="font-display text-4xl font-bold break-words">You're in, {nickname}!</h1>
      <p className="text-xl text-white/80">
        {playerCount} {playerCount === 1 ? 'player has' : 'players have'} joined
      </p>
      <p className="text-white/60">Look at the big screen. The game starts soon.</p>
    </Centered>
  );
}
