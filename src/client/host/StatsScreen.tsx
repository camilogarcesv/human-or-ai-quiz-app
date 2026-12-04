import {
  Bot,
  Download,
  Target,
  Timer,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { GameStats, QuestionStat } from '../../shared/protocol.ts';
import { useCountUp } from '../lib/useCountUp.ts';
import { hostStore } from './host-store.ts';

const percent = (ratio: number | null) => (ratio === null ? null : Math.round(ratio * 100));

function Percent({ ratio, delayMs = 0 }: { ratio: number | null; delayMs?: number }) {
  const target = percent(ratio);
  const shown = useCountUp(target ?? 0, 900, delayMs);
  if (target === null) return <span aria-label="no data">–</span>;
  return (
    <span aria-label={`${target}%`}>
      <span aria-hidden>{Math.round(shown)}%</span>
    </span>
  );
}

function StatCard({
  icon: Icon,
  label,
  accent,
  children,
  delay,
}: {
  icon: LucideIcon;
  label: string;
  accent: string;
  children: ReactNode;
  delay: string;
}) {
  return (
    <div
      className="flex animate-rise flex-col gap-1 rounded-3xl bg-panel px-7 py-4"
      style={{ animationDelay: delay }}
    >
      <span className={`flex items-center gap-2 text-[1.5rem] font-semibold ${accent}`}>
        <Icon className="size-7" aria-hidden />
        {label}
      </span>
      <span className="font-display text-[clamp(2.75rem,4vw,4.5rem)] leading-none font-bold tabular-nums">
        {children}
      </span>
    </div>
  );
}

function QuestionCard({
  title,
  icon: Icon,
  stat,
  accent,
}: {
  title: string;
  icon: LucideIcon;
  stat: QuestionStat;
  accent: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-3xl bg-panel px-7 py-3">
      <div className="flex items-baseline justify-between gap-4 text-[1.5rem] font-semibold">
        <span className={`flex items-center gap-2 ${accent}`}>
          <Icon className="size-7 self-center" aria-hidden />
          {title} · Q{stat.number}
        </span>
        <span className="whitespace-nowrap">
          <span className="font-display font-bold">{percent(stat.accuracy)}%</span>{' '}
          <span className="text-white/70">got it right</span>
        </span>
      </div>
      <span className="line-clamp-2 text-[1.5rem] leading-snug text-white/90">{stat.label}</span>
    </div>
  );
}

/** Accuracy per round as a hand-built horizontal bar chart. */
function RoundChart({ rounds }: { rounds: GameStats['rounds'] }) {
  return (
    <figure className="flex min-w-0 flex-1 flex-col gap-3 rounded-3xl bg-panel px-7 py-4">
      <figcaption className="text-[1.5rem] font-semibold text-white/80">
        Accuracy per round
      </figcaption>
      <ul className="flex flex-col gap-3">
        {rounds.map((r, i) => {
          const p = percent(r.accuracy);
          return (
            <li key={r.roundId} className="flex flex-col gap-1">
              <span className="flex justify-between gap-4 text-[1.5rem] leading-tight">
                <span className="truncate">{r.title}</span>
                <span className="font-display font-bold tabular-nums">
                  {p === null ? '–' : `${p}%`}
                </span>
              </span>
              <span className="h-4 overflow-hidden rounded-full bg-white/10" aria-hidden>
                <span
                  className="block h-full origin-left animate-[grow_800ms_ease-out_both] rounded-full bg-linear-to-r from-human to-ai"
                  style={{ width: `${p ?? 0}%`, animationDelay: `${400 + i * 150}ms` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

export function StatsScreen({ stats }: { stats: GameStats }) {
  const fastest = stats.fastestCorrect;
  const easiest =
    stats.easiest && stats.easiest.questionId !== stats.hardest?.questionId ? stats.easiest : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 px-16 py-2">
      <div className="flex items-end justify-between">
        <h1 className="animate-rise font-display text-[clamp(2.75rem,4vw,4.5rem)] leading-none font-bold">
          How did we do?
        </h1>
        <button
          type="button"
          onClick={() => void hostStore.downloadResults()}
          className="flex items-center gap-2 rounded-2xl bg-white px-6 py-3 text-[1.5rem] font-bold text-ink focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <Download className="size-7" aria-hidden /> Download results
        </button>
      </div>

      {stats.totalAnswers === 0 ? (
        <p className="text-[2rem] text-white/80">Nobody answered, so there is nothing to count.</p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            <StatCard icon={Target} label="Group accuracy" accent="text-real" delay="0ms">
              <Percent ratio={stats.accuracy} />
            </StatCard>
            <StatCard icon={Bot} label="AI fooled us" accent="text-ai-glow" delay="120ms">
              <Percent ratio={stats.aiFooledUs.rate} delayMs={120} />
              {stats.aiFooledUs.rate !== null && (
                <span className="block pt-1 font-sans text-[1.5rem] font-semibold text-white/70">
                  of the time
                </span>
              )}
            </StatCard>
            <StatCard icon={Timer} label="Fastest correct" accent="text-human" delay="240ms">
              {fastest ? (
                <>
                  {(fastest.responseMs / 1000).toFixed(1)} s
                  <span className="block truncate pt-1 font-sans text-[1.5rem] font-semibold text-white/70">
                    {fastest.nickname}
                  </span>
                </>
              ) : (
                '–'
              )}
            </StatCard>
          </div>

          <div className="flex min-h-0 gap-4">
            <div className="flex min-w-0 flex-1 animate-rise flex-col gap-4 [animation-delay:360ms]">
              {stats.hardest && (
                <QuestionCard
                  title="Hardest"
                  icon={TrendingDown}
                  stat={stats.hardest}
                  accent="text-fake"
                />
              )}
              {easiest && (
                <QuestionCard title="Easiest" icon={TrendingUp} stat={easiest} accent="text-real" />
              )}
            </div>
            <RoundChart rounds={stats.rounds} />
          </div>
        </>
      )}
    </div>
  );
}
