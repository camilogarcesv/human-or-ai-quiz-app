import { MonitorSmartphone, UserX } from 'lucide-react';
import { Centered } from './PlayerFrame.tsx';
import { playerStore } from './player-store.ts';

export function RemovedScreen({ reason }: { reason: 'kicked' | 'replaced' }) {
  const kicked = reason === 'kicked';
  const Icon = kicked ? UserX : MonitorSmartphone;
  return (
    <Centered>
      <Icon className="size-16 text-white/70" aria-hidden />
      <h1 className="font-display text-3xl font-bold">
        {kicked ? 'You were removed from the game' : "You're playing in another tab"}
      </h1>
      <button
        type="button"
        onClick={playerStore.recover}
        className="h-16 w-full max-w-xs rounded-2xl bg-white font-display text-xl font-bold text-ink focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        {kicked ? 'Join again' : 'Play here instead'}
      </button>
    </Centered>
  );
}
