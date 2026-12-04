import { request, type GameSocket } from './socket.ts';

let offsetMs = 0;

/** The server's clock as seen from this device. Timers render from this, never from Date.now(). */
export function serverNow(): number {
  return Date.now() + offsetMs;
}

/**
 * Estimates the offset to the server clock (NTP-style): a few round trips, keeping the one
 * with the shortest round-trip time, which has the least uncertainty.
 */
export async function syncClock(socket: GameSocket, samples = 5): Promise<void> {
  let best: { rtt: number; offset: number } | null = null;
  for (let i = 0; i < samples; i++) {
    const t0 = Date.now();
    try {
      const { serverNow: server } = await request<{ serverNow: number }>(
        socket,
        'clock:ping',
        { t0 },
        2000,
      );
      const t1 = Date.now();
      const rtt = t1 - t0;
      const offset = server - (t0 + rtt / 2);
      if (!best || rtt < best.rtt) best = { rtt, offset };
    } catch {
      // A lost sample is fine; keep the others.
    }
  }
  if (best) offsetMs = best.offset;
}
