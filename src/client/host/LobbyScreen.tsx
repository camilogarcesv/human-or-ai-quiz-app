import { TriangleAlert, WifiOff, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import type { HostPlayer, HostView } from '../../shared/protocol.ts';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { hostStore } from './host-store.ts';

const isLocalhost = (url: string) => /^https?:\/\/(localhost|127\.|\[::1\])/i.test(url);

export function LobbyScreen({ view }: { view: HostView }) {
  const joinUrl = view.joinUrl ?? `${window.location.origin}/`;
  const shownUrl = joinUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const [kickTarget, setKickTarget] = useState<HostPlayer | null>(null);

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[auto_1fr] items-center gap-16 px-16 py-4">
      <div className="flex animate-rise flex-col items-center gap-4">
        <div className="aspect-square h-[min(50vh,34vw)] rounded-3xl bg-white p-4">
          <QRCodeSVG
            value={joinUrl}
            size={512}
            marginSize={0}
            className="h-full w-full"
            title={`QR code for ${shownUrl}`}
          />
        </div>
        <p className="font-display text-[clamp(1.75rem,2.6vw,3rem)] font-bold tracking-tight">
          {shownUrl}
        </p>
        {isLocalhost(joinUrl) && (
          <p className="flex max-w-[min(50vh,34vw)] items-start gap-2 text-base text-human">
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
            Phones can't open localhost: set PUBLIC_URL, or open this page via the laptop's network
            IP.
          </p>
        )}
      </div>

      <div className="flex h-full min-h-0 flex-col gap-6">
        <div>
          <h1 className="font-display text-[clamp(3rem,5vw,6rem)] leading-none font-bold tracking-tight">
            {view.quizTitle}
          </h1>
          <p className="mt-3 text-[clamp(1.75rem,2.2vw,2.5rem)] text-white/80">
            Scan, pick a nickname, and vote: was it made by a{' '}
            <span className="font-bold text-human">Human</span> or by{' '}
            <span className="font-bold text-ai-glow">AI</span>?
          </p>
        </div>
        <p className="font-display text-[1.75rem] font-bold" aria-live="polite">
          {view.players.length} {view.players.length === 1 ? 'player' : 'players'} joined
        </p>
        <ul className="flex min-h-0 flex-1 flex-wrap content-start gap-3 overflow-y-auto">
          {view.players.map((p) => (
            <li
              key={p.id}
              className={`group flex animate-pop items-center gap-2 rounded-full bg-panel py-2 pr-2 pl-5 text-[clamp(1.75rem,1.9vw,2.5rem)] font-semibold ${p.connected ? '' : 'opacity-50'}`}
            >
              {!p.connected && <WifiOff className="size-5" aria-label="offline" />}
              {p.nickname}
              <button
                type="button"
                onClick={() => setKickTarget(p)}
                title={`Remove ${p.nickname}`}
                className="grid size-9 place-items-center rounded-full text-white/40 opacity-0 group-hover:opacity-100 hover:bg-fake hover:text-white focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white"
              >
                <X className="size-5" aria-hidden />
                <span className="sr-only">Remove {p.nickname}</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => void hostStore.next()}
          className="self-start rounded-2xl bg-white px-12 py-5 font-display text-[2rem] font-bold text-ink transition-transform hover:scale-[1.02] focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          Start the game
        </button>
      </div>

      <ConfirmDialog
        open={kickTarget !== null}
        title={`Remove ${kickTarget?.nickname ?? ''}?`}
        confirmLabel="Remove"
        danger
        onConfirm={() => kickTarget && void hostStore.kick(kickTarget.id)}
        onClose={() => setKickTarget(null)}
      >
        Their phone goes back to the join screen. They can join again with 0 points.
      </ConfirmDialog>
    </div>
  );
}
