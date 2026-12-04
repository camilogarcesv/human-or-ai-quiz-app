import { LoaderCircle } from 'lucide-react';

/** Small status pill. Quiet when online, obvious when reconnecting. */
export function ConnectionBadge({
  connection,
}: {
  connection: 'connecting' | 'online' | 'reconnecting';
}) {
  if (connection === 'online') {
    return (
      <span className="flex items-center gap-1.5 text-xs text-white/60" role="status">
        <span className="size-2 rounded-full bg-real" aria-hidden />
        Live
      </span>
    );
  }
  return (
    <span
      className="flex items-center gap-1.5 rounded-full bg-human px-3 py-1 text-xs font-semibold text-ink"
      role="status"
      aria-live="polite"
    >
      <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
      {connection === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
    </span>
  );
}
