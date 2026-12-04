import { Pause } from 'lucide-react';
import type { TimerView } from '../../shared/protocol.ts';
import { useRemainingMs } from '../lib/useRemainingMs.ts';

const RADIUS = 44;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Big countdown ring for the projector, drawn from the server deadline. */
export function CountdownRing({ timer, size = 176 }: { timer: TimerView; size?: number }) {
  const remaining = useRemainingMs(timer);
  const fraction = timer.durationMs > 0 ? remaining / timer.durationMs : 0;
  const seconds = Math.ceil(remaining / 1000);
  const urgent = seconds <= 5 && !timer.paused && !timer.closed;
  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="timer"
      aria-label={timer.paused ? 'Paused' : `${seconds} seconds left`}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          strokeWidth="8"
          className="stroke-white/10"
        />
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={(1 - fraction) * CIRCUMFERENCE}
          className={urgent ? 'stroke-fake' : 'stroke-white'}
        />
      </svg>
      {timer.paused ? (
        <Pause className="size-1/3" aria-hidden />
      ) : (
        <span
          className={`font-display font-bold tabular-nums ${urgent ? 'text-fake' : ''}`}
          style={{ fontSize: size * 0.38 }}
        >
          {seconds}
        </span>
      )}
    </div>
  );
}
