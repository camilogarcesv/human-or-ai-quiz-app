import { Bot, LoaderCircle, Lock, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { hostStore } from './host-store.ts';

export function PasswordGate({ error, checking }: { error: string | null; checking: boolean }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    await hostStore.login(password);
    setBusy(false);
  }

  if (checking) {
    return (
      <div className="grid h-dvh place-items-center">
        <LoaderCircle className="size-12 animate-spin text-white/60" aria-label="Connecting" />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid h-dvh place-items-center p-8">
      <div className="flex w-full max-w-md animate-rise flex-col gap-6 rounded-3xl bg-panel p-10">
        <div className="flex items-center gap-3" aria-hidden>
          <User className="size-8 text-human" />
          <Bot className="size-8 text-ai" />
        </div>
        <h1 className="font-display text-4xl font-bold">Host sign-in</h1>
        <label className="flex flex-col gap-2">
          <span className="text-lg font-semibold text-white/80">Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            autoComplete="current-password"
            aria-invalid={error ? true : undefined}
            className="h-14 rounded-xl border-2 border-line bg-ink px-4 text-xl focus:border-white focus:outline-none"
          />
        </label>
        <p className="min-h-7 text-lg font-semibold text-human" role="alert">
          {error}
        </p>
        <button
          type="submit"
          disabled={busy || password.length === 0}
          className="flex h-14 items-center justify-center gap-2 rounded-xl bg-white font-display text-xl font-bold text-ink disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          {busy ? (
            <LoaderCircle className="size-5 animate-spin" aria-hidden />
          ) : (
            <Lock className="size-5" aria-hidden />
          )}
          Open host screen
        </button>
      </div>
    </form>
  );
}
