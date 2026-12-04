import { WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { HostPlayer } from '../../shared/protocol.ts';
import { hostStore } from './host-store.ts';

/** Pick a player, then confirm. Esc closes. */
export function KickDialog({
  open,
  players,
  onClose,
}: {
  open: boolean;
  players: HostPlayer[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [target, setTarget] = useState<HostPlayer | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) setTarget(null);
  }, [open]);

  const button =
    'rounded-xl px-5 py-3 text-xl font-semibold focus-visible:outline-3 focus-visible:outline-white';

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(36rem,90vw)] rounded-3xl bg-panel p-8 text-white backdrop:bg-black/70"
    >
      {target ? (
        <>
          <h2 className="font-display text-3xl font-bold">Remove {target.nickname}?</h2>
          <p className="mt-3 text-xl text-white/80">
            Their score is deleted. They can join again with 0 points.
          </p>
          <div className="mt-8 flex justify-end gap-3">
            <button
              type="button"
              className={`${button} hover:bg-white/10`}
              onClick={() => setTarget(null)}
            >
              Back
            </button>
            <button
              type="button"
              autoFocus
              className={`${button} bg-fake font-bold text-white`}
              onClick={() => {
                void hostStore.kick(target.id);
                onClose();
              }}
            >
              Remove
            </button>
          </div>
        </>
      ) : (
        <>
          <h2 className="font-display text-3xl font-bold">Remove a player</h2>
          {players.length === 0 ? (
            <p className="mt-4 text-xl text-white/70">Nobody has joined yet.</p>
          ) : (
            <ul className="mt-4 flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
              {players.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setTarget(p)}
                    className="flex w-full items-center gap-3 rounded-xl bg-ink px-4 py-3 text-left text-xl hover:bg-fake/30 focus-visible:outline-3 focus-visible:outline-white"
                  >
                    {!p.connected && (
                      <WifiOff className="size-5 text-white/50" aria-label="offline" />
                    )}
                    {p.nickname}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              autoFocus
              className={`${button} hover:bg-white/10`}
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
