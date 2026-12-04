import { useEffect, useRef, type ReactNode } from 'react';

/** Native modal dialog: focus is trapped, Esc cancels. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  danger = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(32rem,90vw)] rounded-3xl bg-panel p-8 text-white backdrop:bg-black/70"
    >
      <h2 className="font-display text-3xl font-bold">{title}</h2>
      {children && <div className="mt-3 text-xl text-white/80">{children}</div>}
      <div className="mt-8 flex justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl px-5 py-3 text-xl font-semibold text-white/80 hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-white"
        >
          Cancel
        </button>
        <button
          type="button"
          autoFocus
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={`rounded-xl px-5 py-3 text-xl font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white ${danger ? 'bg-fake text-white' : 'bg-white text-ink'}`}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
