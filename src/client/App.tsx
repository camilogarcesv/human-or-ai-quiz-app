import { HostApp } from './host/HostApp.tsx';
import { PlayerApp } from './player/PlayerApp.tsx';

/** Routes: "/" is the player (phone) app, "/host" is the projected host screen. */
export function App() {
  const isHost = window.location.pathname.replace(/\/+$/, '') === '/host';
  return isHost ? <HostApp /> : <PlayerApp />;
}
