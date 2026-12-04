import { Download } from 'lucide-react';
import type { GameStats } from '../../shared/protocol.ts';
import { hostStore } from './host-store.ts';

/** Placeholder until milestone 5 builds the full stats view. */
export function StatsScreen({ stats }: { stats: GameStats }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6">
      <h1 className="font-display text-[4rem] font-bold">Stats</h1>
      <p className="text-[2rem] text-white/70">
        {stats.totalAnswers} answers (full stats view: milestone 5)
      </p>
      <button
        type="button"
        onClick={() => void hostStore.downloadResults()}
        className="flex items-center gap-2 rounded-2xl bg-white px-8 py-4 text-[1.75rem] font-bold text-ink"
      >
        <Download className="size-7" aria-hidden /> Download results
      </button>
    </div>
  );
}
