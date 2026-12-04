import {
  ChevronRight,
  Download,
  Pause,
  Play,
  RotateCcw,
  UserX,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import type { HostView } from '../../shared/protocol.ts';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { hostStore } from './host-store.ts';
import { KickDialog } from './KickDialog.tsx';

export function nextLabel(view: HostView): string | null {
  switch (view.phase) {
    case 'LOBBY':
      return 'Start';
    case 'ROUND_INTRO':
      return 'Go';
    case 'QUESTION':
      return null; // ends by itself
    case 'FINAL':
      return view.finalView === 'podium' ? 'Show stats' : 'Show podium';
    default:
      return 'Next';
  }
}

/** Keeps keyboard focus off the bar so Space/→ always means "Next" and never re-clicks a button. */
const blurAfter = (fn: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
  event.currentTarget.blur();
  fn();
};

function Control({
  icon: Icon,
  label,
  shortcut,
  onClick,
  primary = false,
  disabled = false,
}: {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={blurAfter(onClick)}
      disabled={disabled}
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-keyshortcuts={shortcut}
      className={`group relative flex items-center gap-2 rounded-xl font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-40 ${primary ? 'bg-white px-6 py-3 text-xl text-ink hover:bg-white/90' : 'px-4 py-3 text-lg text-white hover:bg-white/10'}`}
    >
      <Icon className={primary ? 'size-6' : 'size-5'} aria-hidden />
      {label}
      {shortcut && (
        <kbd className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 rounded-md bg-ink px-2 py-0.5 font-sans text-sm whitespace-nowrap text-white opacity-0 ring-1 ring-line transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          {shortcut}
        </kbd>
      )}
    </button>
  );
}

export function ControlsBar({ view, sound }: { view: HostView; sound: boolean }) {
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [kickOpen, setKickOpen] = useState(false);
  const label = nextLabel(view);
  const paused = view.question?.timer.paused ?? false;
  const running = view.phase === 'QUESTION' && !view.question?.timer.closed;

  return (
    <>
      <nav
        aria-label="Host controls"
        className="fixed right-4 bottom-4 z-40 flex items-center gap-1 rounded-2xl bg-panel/90 p-2 opacity-50 shadow-2xl ring-1 ring-line backdrop-blur transition-opacity duration-200 focus-within:opacity-100 hover:opacity-100"
      >
        {view.phase !== 'LOBBY' && (
          <Control
            icon={ChevronRight}
            label={label ?? 'Waiting for answers…'}
            shortcut={label ? 'Space / →' : undefined}
            onClick={() => void hostStore.next()}
            primary
            disabled={!label}
          />
        )}
        {running && (
          <Control
            icon={paused ? Play : Pause}
            label={paused ? 'Resume' : 'Pause'}
            shortcut="P"
            onClick={() => void hostStore.setPaused(!paused)}
          />
        )}
        {view.phase === 'FINAL' && (
          <Control
            icon={Download}
            label="Results"
            onClick={() => void hostStore.downloadResults()}
          />
        )}
        <Control
          icon={sound ? Volume2 : VolumeX}
          label={sound ? 'Sound on' : 'Sound off'}
          shortcut="M"
          onClick={hostStore.toggleSound}
        />
        <Control icon={UserX} label="Kick" onClick={() => setKickOpen(true)} />
        <Control icon={RotateCcw} label="Restart" onClick={() => setConfirmRestart(true)} />
      </nav>

      <KickDialog open={kickOpen} players={view.players} onClose={() => setKickOpen(false)} />
      <ConfirmDialog
        open={confirmRestart}
        title="Restart the game?"
        confirmLabel="Restart"
        danger
        onConfirm={() => void hostStore.restart()}
        onClose={() => setConfirmRestart(false)}
      >
        Everyone goes back to the lobby and all scores reset to 0. Players stay joined.
      </ConfirmDialog>
    </>
  );
}
