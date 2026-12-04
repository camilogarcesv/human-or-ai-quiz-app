import { PlayerApp } from './player/PlayerApp.tsx';

/** Routes: "/" is the player (phone) app, "/host" is the projected host screen. */
export function App() {
  const isHost = window.location.pathname.replace(/\/+$/, '') === '/host';
  if (isHost) {
    return (
      <main className="flex h-full items-center justify-center font-display text-3xl">
        Host screen (milestone 4)
      </main>
    );
  }
  return <PlayerApp />;
}
