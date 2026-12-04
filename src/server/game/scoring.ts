/**
 * Official Kahoot! formula for a correct answer:
 *
 *   points = round((1 - ((responseTime / questionTimer) / 2)) * 1000)
 *
 * so a correct answer earns 1000 points at 0 s and 500 points at the last moment.
 * Wrong or missing answers earn 0. Streaks are shown for fun but never add points.
 */
export function scoreAnswer(params: {
  correct: boolean;
  responseMs: number;
  timerMs: number;
}): number {
  const { correct, responseMs, timerMs } = params;
  if (!Number.isFinite(timerMs) || timerMs <= 0) {
    throw new RangeError(`timerMs must be > 0 (got ${timerMs})`);
  }
  if (!Number.isFinite(responseMs) || responseMs < 0 || responseMs > timerMs) {
    // Late answers are rejected before scoring; reaching this is a bug in the caller.
    throw new RangeError(`responseMs must be within [0, ${timerMs}] (got ${responseMs})`);
  }
  if (!correct) return 0;
  return Math.round((1 - responseMs / timerMs / 2) * 1000);
}
