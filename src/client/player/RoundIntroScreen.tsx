import type { RoundView } from '../../shared/protocol.ts';
import { OptionChip } from '../components/OptionChip.tsx';
import { Centered } from './PlayerFrame.tsx';

export function RoundIntroScreen({ round }: { round: RoundView }) {
  return (
    <Centered>
      <p className="text-sm font-semibold tracking-widest text-white/60 uppercase">
        Round {round.index + 1} of {round.total}
      </p>
      <h1 className="font-display text-4xl font-bold">{round.title}</h1>
      {round.subtitle && <p className="text-xl text-white/80">{round.subtitle}</p>}
      <div className="flex gap-3">
        <OptionChip option={round.options[0]} />
        <OptionChip option={round.options[1]} />
      </div>
    </Centered>
  );
}
