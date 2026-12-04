import type { ReactNode } from 'react';
import { ConnectionBadge } from '../components/ConnectionBadge.tsx';
import type { Connection } from './player-store.ts';

/** Full-height phone layout that respects notches and home indicators. */
export function PlayerFrame({
  connection,
  label,
  children,
}: {
  connection: Connection;
  label?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
      <header className="flex h-8 shrink-0 items-center justify-between">
        <span className="truncate text-sm font-semibold text-white/60">
          {label ?? 'Human or AI?'}
        </span>
        <ConnectionBadge connection={connection} />
      </header>
      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
    </div>
  );
}

/** Centered column used by most screens; `key` it by screen so each one animates in. */
export function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 animate-rise flex-col items-center justify-center gap-5 text-center">
      {children}
    </div>
  );
}
