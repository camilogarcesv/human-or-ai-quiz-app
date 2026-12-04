import type { RoundView } from '../../shared/protocol.ts';
import { OptionChip } from '../components/OptionChip.tsx';

export function RoundIntroScreen({ round }: { round: RoundView }) {
  return (
    <div className="flex flex-1 animate-rise flex-col items-center justify-center gap-8 px-16 text-center">
      <p className="text-[1.75rem] font-semibold tracking-[0.2em] text-white/60 uppercase">
        Round {round.index + 1} of {round.total}
      </p>
      <h1 className="font-display text-[clamp(4rem,8vw,9rem)] leading-none font-bold tracking-tight">
        {round.title}
      </h1>
      {round.subtitle && (
        <p className="text-[clamp(2rem,3vw,3.5rem)] text-white/80">{round.subtitle}</p>
      )}
      <div className="flex gap-6 pt-4">
        <OptionChip option={round.options[0]} size="xl" />
        <OptionChip option={round.options[1]} size="xl" />
      </div>
    </div>
  );
}
