/**
 * Host-screen state, kept outside React. The host signs in once; a session token in
 * sessionStorage lets a refreshed page resume exactly where the game is.
 */
import { useSyncExternalStore } from 'react';
import type { AckResult, ClientEvent, HostView, Payload } from '../../shared/protocol.ts';
import { syncClock } from '../lib/clock.ts';
import { loadSoundSetting, saveSoundSetting, unlockAudio } from '../lib/sound.ts';
import { createSocket, request, type GameSocket } from '../lib/socket.ts';

const TOKEN_KEY = 'human-or-ai.hostToken';

export interface HostState {
  connection: 'connecting' | 'online' | 'reconnecting';
  auth: 'checking' | 'needed' | 'ok';
  authError: string | null;
  view: HostView | null;
  /** Short-lived message, e.g. a refused command. */
  toast: string | null;
  /** Sound effects on the host screen (off by default). */
  sound: boolean;
}

function readToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore: without storage the host just types the password again after a refresh
  }
}

class HostStore {
  private state: HostState = {
    connection: 'connecting',
    auth: 'checking',
    authError: null,
    view: null,
    toast: null,
    sound: loadSoundSetting(),
  };
  private readonly listeners = new Set<() => void>();
  private socket: GameSocket | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  subscribe = (listener: () => void) => {
    this.start();
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this.state;

  private set(patch: Partial<HostState>): void {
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
      void this.resume();
    });
    socket.on('disconnect', (reason) => {
      this.set({ connection: 'reconnecting' });
      if (reason === 'io server disconnect') socket.connect();
    });
    socket.on('state:sync', (view) => {
      if (view.role === 'host') this.set({ view, auth: 'ok' });
    });
  }

  /** On every (re)connect: use the saved token, or ask for the password. */
  private async resume(): Promise<void> {
    const token = readToken();
    if (!token || !this.socket) return this.set({ auth: 'needed' });
    try {
      const reply = await request<AckResult>(this.socket, 'host:resume', { hostToken: token });
      if (!reply.ok) {
        writeToken(null);
        this.set({ auth: 'needed' });
      }
    } catch {
      this.set({ auth: 'needed' });
    }
  }

  login = async (password: string): Promise<void> => {
    if (!this.socket?.connected) return this.set({ authError: 'Not connected yet. One moment…' });
    try {
      const reply = await request<AckResult<{ hostToken: string }>>(this.socket, 'host:auth', {
        password,
      });
      if (!reply.ok) return this.set({ authError: reply.message ?? 'Could not sign in.' });
      writeToken(reply.hostToken);
      this.set({ auth: 'ok', authError: null });
    } catch {
      this.set({ authError: 'No answer from the server. Try again.' });
    }
  };

  private async command<E extends ClientEvent>(event: E, payload: Payload<E>): Promise<void> {
    if (!this.socket?.connected) return this.showToast('Reconnecting… try again in a moment.');
    try {
      const reply = await request<AckResult>(this.socket, event, payload);
      if (!reply.ok) this.showToast(reply.message ?? `Not now (${reply.error}).`);
    } catch {
      this.showToast('No answer from the server.');
    }
  }

  next = () => this.command('host:next', {});
  setPaused = (paused: boolean) => this.command('host:pause', { paused });
  restart = () => this.command('host:restart', {});
  kick = (playerId: string) => this.command('host:kick', { playerId });

  toggleSound = (): void => {
    const sound = !this.state.sound;
    if (sound) unlockAudio();
    saveSoundSetting(sound);
    this.set({ sound });
  };

  /** Fetches the results JSON and saves it as a file. */
  downloadResults = async (): Promise<void> => {
    if (!this.socket?.connected) return this.showToast('Reconnecting… try again in a moment.');
    try {
      const reply = await request<AckResult<{ results: unknown }>>(this.socket, 'host:results', {});
      if (!reply.ok) return this.showToast('Could not get the results.');
      const blob = new Blob([JSON.stringify(reply.results, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `human-or-ai-results-${new Date().toISOString().slice(0, 16).replace(':', '-')}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      this.showToast('Could not get the results.');
    }
  };

  showToast(message: string): void {
    clearTimeout(this.toastTimer);
    this.set({ toast: message });
    this.toastTimer = setTimeout(() => this.set({ toast: null }), 3500);
  }
}

export const hostStore = new HostStore();

export function useHostStore(): HostState {
  return useSyncExternalStore(hostStore.subscribe, hostStore.getSnapshot);
}
