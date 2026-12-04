import { Pause } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { TimerView } from '../../shared/protocol.ts';
import { serverNow } from '../lib/clock.ts';

/** Milliseconds left, recomputed every animation frame from the server deadline. */
export function useRemainingMs(timer: TimerView): number {
  const compute = () =>
    timer.endsAt === null ? timer.remainingMs : Math.max(0, timer.endsAt - serverNow());
  const [remaining, setRemaining] = useState(compute);
  useEffect(() => {
    setRemaining(compute());
    if (timer.endsAt === null) return;
    let frame = requestAnimationFrame(function tick() {
      setRemaining(compute());
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [timer.endsAt, timer.remainingMs]); // recompute only when the timer itself changes
  return remaining;
}

export function TimerBar({ timer }: { timer: TimerView }) {
  const remaining = useRemainingMs(timer);
  const fraction = timer.durationMs > 0 ? remaining / timer.durationMs : 0;
  const seconds = Math.ceil(remaining / 1000);
  const urgent = seconds <= 5 && !timer.paused;
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-3 flex-1 overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-label="Time left"
        aria-valuemin={0}
        aria-valuemax={Math.round(timer.durationMs / 1000)}
        aria-valuenow={seconds}
      >
        <div
          className={`h-full origin-left rounded-full ${urgent ? 'bg-fake' : 'bg-white'}`}
          style={{ transform: `scaleX(${fraction})` }}
        />
      </div>
      <span
        className={`flex w-10 items-center justify-end gap-1 font-display text-xl font-bold tabular-nums ${urgent ? 'text-fake' : ''}`}
      >
        {timer.paused ? <Pause className="size-5" aria-label="Paused" /> : seconds}
      </span>
    </div>
  );
}
