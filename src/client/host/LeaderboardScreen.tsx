import { ChevronDown, ChevronUp, Flame } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { LeaderboardRow } from '../../shared/protocol.ts';
import { formatPoints } from '../lib/format.ts';

/** Each row slides from its previous position to the new one. */
function rowMotion(row: LeaderboardRow): CSSProperties {
  if (row.previousPosition === null || row.previousPosition > 5) {
    return { '--from-offset': '40%', '--from-opacity': '0' } as CSSProperties;
  }
  const moved = row.previousPosition - row.position;
  return { '--from-offset': `calc(${moved} * (100% + 1rem))` } as CSSProperties;
}

export function LeaderboardRows({
  rows,
  large = true,
}: {
  rows: LeaderboardRow[];
  large?: boolean;
}) {
  return (
    <ol className="flex w-full flex-col gap-4">
      {rows.map((row, i) => {
        const moved = row.previousPosition === null ? 0 : row.previousPosition - row.position;
        return (
          <li
            key={row.playerId}
            style={{ ...rowMotion(row), animationDelay: `${150 + i * 60}ms` }}
            className={`flex animate-[slide-rank_700ms_cubic-bezier(0.2,0.9,0.3,1)_both] items-center gap-6 rounded-3xl px-8 ${large ? 'h-[9vh] min-h-16' : 'h-16'} ${row.position === 1 ? 'bg-linear-to-r from-human-deep/70 to-panel' : 'bg-panel'}`}
          >
            <span className="w-16 font-display text-[3rem] font-bold text-white/70 tabular-nums">
              {row.position}
            </span>
            <span className="flex-1 truncate font-display text-[clamp(2rem,2.8vw,3.25rem)] font-bold">
              {row.nickname}
            </span>
            {row.streak >= 2 && (
              <span className="flex items-center gap-1 text-[1.75rem] font-semibold text-human">
                <Flame className="size-8" aria-hidden /> {row.streak}
                <span className="sr-only">correct in a row</span>
              </span>
            )}
            <span className="w-10" aria-hidden>
              {moved > 0 && <ChevronUp className="size-10 text-real" />}
              {moved < 0 && <ChevronDown className="size-10 text-fake" />}
            </span>
            <span className="w-56 text-right font-display text-[clamp(2rem,2.8vw,3.25rem)] font-bold tabular-nums">
              {formatPoints(row.score)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function LeaderboardScreen({ rows }: { rows: LeaderboardRow[] }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-[12vw] py-4">
      <h1 className="animate-rise font-display text-[clamp(3rem,4.5vw,5rem)] leading-none font-bold">
        Leaderboard
      </h1>
      {rows.length === 0 ? (
        <p className="text-[2rem] text-white/70">No players yet.</p>
      ) : (
        <LeaderboardRows rows={rows} />
      )}
    </div>
  );
}
