/** Small Socket.IO test client that remembers the latest snapshot it received. */
import { io, type Socket } from 'socket.io-client';
import type {
  ClientEvent,
  ClientToServerEvents,
  HostView,
  Payload,
  PlayerView,
  ServerToClientEvents,
  TimerView,
} from '../../shared/protocol.ts';

export class TestClient {
  readonly socket: Socket<ServerToClientEvents, ClientToServerEvents>;
  view: PlayerView | HostView | null = null;
  playerCount: number | null = null;
  timer: TimerView | null = null;
  removed: 'kicked' | 'replaced' | null = null;
  private waiters: (() => void)[] = [];

  constructor(url: string) {
    this.socket = io(url, { transports: ['websocket'], forceNew: true, reconnection: false });
    const changed = () => this.waiters.forEach((w) => w());
    this.socket.on('state:sync', (view) => {
      this.view = view;
      changed();
    });
    this.socket.on('players:update', ({ count }) => {
      this.playerCount = count;
      changed();
    });
    this.socket.on('timer:update', (timer) => {
      this.timer = timer;
      changed();
    });
    this.socket.on('player:removed', ({ reason }) => {
      this.removed = reason;
      changed();
    });
    this.socket.on('connect', changed);
  }

  get player(): PlayerView {
    if (this.view?.role !== 'player')
      throw new Error(`expected a player view, got ${this.view?.role}`);
    return this.view;
  }

  get host(): HostView {
    if (this.view?.role !== 'host') throw new Error(`expected a host view, got ${this.view?.role}`);
    return this.view;
  }

  /** Resolves once `predicate` holds (checked now and after every incoming event). */
  until(predicate: (client: this) => boolean, timeoutMs = 2000): Promise<void> {
    return new Promise((resolve, reject) => {
      const check = () => {
        let done = false;
        try {
          done = predicate(this);
        } catch {
          done = false;
        }
        if (done) {
          clearTimeout(timer);
          this.waiters = this.waiters.filter((w) => w !== check);
          resolve();
        }
      };
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== check);
        reject(
          new Error(
            `condition not met within ${timeoutMs} ms; last view: ${JSON.stringify(this.view)}`,
          ),
        );
      }, timeoutMs);
      this.waiters.push(check);
      check();
    });
  }

  emit<E extends ClientEvent>(event: E, payload: Payload<E>): Promise<Record<string, unknown>> {
    const emitter = this.socket.timeout(2000) as unknown as {
      emitWithAck: (e: string, p: unknown) => Promise<Record<string, unknown>>;
    };
    return emitter.emitWithAck(event, payload);
  }

  close(): void {
    this.socket.close();
  }
}
