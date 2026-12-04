/**
 * Phone-side game state, kept outside React so reconnect logic is independent of renders.
 * Components read it with usePlayerStore() (useSyncExternalStore).
 */
import { useSyncExternalStore } from 'react';
import type { AckResult, PlayerView, TimerView } from '../../shared/protocol.ts';
import { syncClock } from '../lib/clock.ts';
import { createSocket, request, type GameSocket } from '../lib/socket.ts';

const PLAYER_ID_KEY = 'human-or-ai.playerId';

export type Connection = 'connecting' | 'online' | 'reconnecting';

export interface PlayerState {
  connection: Connection;
  view: PlayerView | null;
  /** Why this phone stopped representing its player, if it did. */
  removed: 'kicked' | 'replaced' | null;
  /** Shown on the join screen, e.g. after the server forgot this phone's seat. */
  notice: string | null;
  /** The option tapped for the current question, before the server confirms it. */
  pending: { questionId: string; optionId: string } | null;
  answerError: string | null;
}

type Listener = () => void;

function readPlayerId(): string | null {
  try {
    return localStorage.getItem(PLAYER_ID_KEY);
  } catch {
    return null; // storage blocked: the phone still plays, it just can't resume after a reload
  }
}

function writePlayerId(id: string | null): void {
  try {
    if (id) localStorage.setItem(PLAYER_ID_KEY, id);
    else localStorage.removeItem(PLAYER_ID_KEY);
  } catch {
    // ignore
  }
}

class PlayerStore {
  private state: PlayerState = {
    connection: 'connecting',
    view: null,
    removed: null,
    notice: null,
    pending: null,
    answerError: null,
  };
  private readonly listeners = new Set<Listener>();
  private socket: GameSocket | null = null;

  subscribe = (listener: Listener) => {
    this.start();
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this.state;

  private set(patch: Partial<PlayerState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  private start(): void {
    if (this.socket) return;
    const socket = createSocket();
    this.socket = socket;

    socket.on('connect', () => {
      this.set({ connection: 'online' });
      void syncClock(socket);
      void this.rejoin();
    });

    socket.on('disconnect', (reason) => {
      this.set({ connection: 'reconnecting' });
      // Socket.IO retries by itself, except when the server closed the connection.
      if (reason === 'io server disconnect') socket.connect();
    });

    socket.on('state:sync', (view) => {
      if (view.role !== 'player') return;
      const { pending } = this.state;
      const stillPending =
        pending && view.question?.id === pending.questionId && !view.question.myAnswer;
      this.set({
        view,
        pending: stillPending ? pending : null,
        answerError:
          view.question?.id === this.state.view?.question?.id ? this.state.answerError : null,
      });
    });

    socket.on('players:update', ({ count }) => {
      if (this.state.view) this.set({ view: { ...this.state.view, playerCount: count } });
    });

    socket.on('timer:update', (timer: TimerView) => {
      const view = this.state.view;
      if (view?.question) this.set({ view: { ...view, question: { ...view.question, timer } } });
    });

    socket.on('player:removed', ({ reason }) => {
      if (reason === 'kicked') writePlayerId(null);
      this.set({ removed: reason, pending: null });
    });

    // Phones suspend sockets when locked; reconnect right away when the page is visible again.
    const wake = () => {
      if (document.visibilityState === 'visible' && !socket.connected) socket.connect();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('pageshow', wake);
  }

  /** On every (re)connect, take this phone's seat back if it has one. */
  private async rejoin(): Promise<void> {
    const playerId = readPlayerId();
    if (!playerId || !this.socket || this.state.removed) return;
    try {
      const reply = await request<AckResult>(this.socket, 'player:rejoin', { playerId });
      if (!reply.ok && reply.error === 'unknown') {
        writePlayerId(null);
        this.set({ notice: reply.message ?? null });
      }
    } catch {
      // Timed out: the next reconnect tries again.
    }
  }

  /** Returns an error message to show, or null on success. */
  join = async (nickname: string): Promise<string | null> => {
    if (!this.socket?.connected) return 'Not connected yet. One moment…';
    try {
      const reply = await request<AckResult<{ playerId: string }>>(this.socket, 'player:join', {
        nickname,
      });
      if (!reply.ok) return reply.message ?? 'Could not join. Try again.';
      writePlayerId(reply.playerId);
      this.set({ notice: null, removed: null });
      return null;
    } catch {
      return 'No answer from the server. Try again.';
    }
  };

  answer = async (questionId: string, optionId: string): Promise<void> => {
    if (this.state.pending || !this.socket) return;
    if (!this.socket.connected) {
      this.set({ answerError: "You're offline. Reconnecting…" });
      return;
    }
    this.set({ pending: { questionId, optionId }, answerError: null });
    try {
      const reply = await request<AckResult>(this.socket, 'player:answer', {
        questionId,
        optionId,
      });
      // "duplicate" means an earlier attempt did arrive: the answer is locked.
      if (!reply.ok && reply.error !== 'duplicate') {
        this.set({ pending: null, answerError: reply.message ?? 'Could not send your answer.' });
      }
    } catch {
      this.set({ pending: null, answerError: "Couldn't send. Tap again." });
    }
  };

  /** After "kicked": back to the join screen. After "replaced": take the seat back on this tab. */
  recover = (): void => {
    const wasReplaced = this.state.removed === 'replaced';
    this.set({ removed: null });
    if (wasReplaced) void this.rejoin();
  };
}

export const playerStore = new PlayerStore();

export function usePlayerStore(): PlayerState {
  return useSyncExternalStore(playerStore.subscribe, playerStore.getSnapshot);
}
