import { useEffect, useState } from 'react';
import type { TimerView } from '../../shared/protocol.ts';
import { serverNow } from './clock.ts';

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
