/** Routes: "/" is the player (phone) app, "/host" is the projected host screen. */
export function App() {
  const isHost = window.location.pathname.replace(/\/+$/, '') === '/host';
  return (
    <main className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-display text-5xl font-bold tracking-tight">Human or AI?</h1>
      <p className="text-lg text-white/70">
        {isHost ? 'Host screen (coming in milestone 4)' : 'Player app (coming in milestone 3)'}
      </p>
    </main>
  );
}
