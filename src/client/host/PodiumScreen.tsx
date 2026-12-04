import confetti from 'canvas-confetti';
import { Crown } from 'lucide-react';
import { useEffect } from 'react';
import type { LeaderboardRow } from '../../shared/protocol.ts';
import { formatPoints } from '../lib/format.ts';

const STEPS = [
  { place: 1, height: 'h-[26vh]', color: 'from-human to-human-deep text-ink', delay: '900ms' },
  { place: 2, height: 'h-[19vh]', color: 'from-slate-200 to-slate-400 text-ink', delay: '500ms' },
  { place: 3, height: 'h-[14vh]', color: 'from-ai to-ai-deep text-white', delay: '100ms' },
];

function celebrate(): void {
  const shared = { disableForReducedMotion: true, ticks: 260, zIndex: 50 };
  void confetti({
    ...shared,
    particleCount: 140,
    spread: 100,
    startVelocity: 55,
    origin: { y: 0.65 },
  });
  setTimeout(() => {
    void confetti({
      ...shared,
      particleCount: 80,
      angle: 60,
      spread: 70,
      origin: { x: 0, y: 0.8 },
    });
    void confetti({
      ...shared,
      particleCount: 80,
      angle: 120,
      spread: 70,
      origin: { x: 1, y: 0.8 },
    });
  }, 350);
}

export function PodiumScreen({
  podium,
  ranking,
}: {
  podium: LeaderboardRow[];
  ranking: LeaderboardRow[];
}) {
  useEffect(() => {
    if (podium.length === 0) return;
    const timer = setTimeout(celebrate, 1100);
    return () => {
      clearTimeout(timer);
      confetti.reset();
    };
  }, [podium.length]);

  // Visual order: 2nd, 1st, 3rd. Tied players can share a place.
  const byStep = [podium[1], podium[0], podium[2]];
  const stepFor = [STEPS[1]!, STEPS[0]!, STEPS[2]!];
  const rest = ranking.slice(3, 5);

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-end gap-5 px-16 pb-2">
      <h1 className="animate-rise font-display text-[clamp(2.75rem,4vw,4.5rem)] leading-none font-bold">
        And the winners are…
      </h1>
      <div className="flex items-end justify-center gap-6">
        {byStep.map((row, i) => {
          const step = stepFor[i]!;
          if (!row) return <div key={step.place} className="w-[22vw]" />;
          return (
            <div
              key={row.playerId}
              className="flex w-[22vw] animate-rise flex-col items-center gap-2"
              style={{ animationDelay: step.delay }}
            >
              {step.place === 1 && <Crown className="size-12 text-human" aria-hidden />}
              <span className="max-w-full truncate font-display text-[clamp(2rem,3vw,3.5rem)] font-bold">
                {row.nickname}
              </span>
              <span className="text-[1.75rem] leading-none text-white/80 tabular-nums">
                {formatPoints(row.score)}
              </span>
              <div
                className={`flex w-full items-start justify-center rounded-t-3xl bg-linear-to-b pt-2 font-display text-[clamp(3.5rem,6vw,7rem)] leading-none font-bold ${step.height} ${step.color}`}
              >
                {row.position}
              </div>
            </div>
          );
        })}
      </div>
      {rest.length > 0 && (
        <ol className="flex w-full max-w-5xl gap-4">
          {rest.map((row) => (
            <li
              key={row.playerId}
              className="flex h-16 flex-1 animate-rise items-center gap-4 rounded-2xl bg-panel px-6 text-[1.75rem] [animation-delay:1200ms]"
            >
              <span className="font-display font-bold text-white/60">{row.position}</span>
              <span className="flex-1 truncate font-display font-bold">{row.nickname}</span>
              <span className="font-display font-bold tabular-nums">{formatPoints(row.score)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
