import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '../../shared/protocol.ts';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Same origin as the page. WebSocket with HTTP long-polling as fallback (Socket.IO default). */
export function createSocket(): GameSocket {
  return io({ reconnectionDelay: 500, reconnectionDelayMax: 3000 });
}

/** Emits with an acknowledgement and a timeout; resolves with the server's reply. */
export function request<T>(
  socket: GameSocket,
  event: string,
  payload: unknown,
  timeoutMs = 5000,
): Promise<T> {
  const emitter = socket.timeout(timeoutMs) as unknown as {
    emitWithAck: (e: string, p: unknown) => Promise<T>;
  };
  return emitter.emitWithAck(event, payload);
}
