import { Lock } from 'lucide-react';
import type { OptionView } from '../../shared/protocol.ts';
import { OptionChip } from '../components/OptionChip.tsx';
import { Centered } from './PlayerFrame.tsx';

export function LockedScreen({ option }: { option: OptionView | undefined }) {
  return (
    <Centered>
      <span className="grid size-24 animate-pop place-items-center rounded-full bg-white text-ink">
        <Lock className="size-12" strokeWidth={2.5} aria-hidden />
      </span>
      <h1 className="font-display text-4xl font-bold">Answer locked</h1>
      {option && (
        <p className="flex items-center gap-2 text-lg text-white/80">
          You said <OptionChip option={option} />
        </p>
      )}
      <p className="text-white/60">Wait for the reveal on the big screen.</p>
    </Centered>
  );
}
