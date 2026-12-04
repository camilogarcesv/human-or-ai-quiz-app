import { Bot, LoaderCircle, User } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { NICKNAME_MAX_LENGTH, normalizeNickname } from '../../shared/nickname.ts';
import { playerStore } from './player-store.ts';

export function JoinScreen({
  gameStarted,
  notice,
}: {
  gameStarted: boolean;
  notice: string | null;
}) {
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const errorId = useId();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const checked = normalizeNickname(nickname);
    if (!checked.ok) return setError(checked.error);
    setBusy(true);
    const problem = await playerStore.join(checked.nickname);
    setBusy(false);
    setError(problem);
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-1 animate-rise flex-col justify-center gap-6"
      noValidate
    >
      <div className="flex items-center justify-center gap-3" aria-hidden>
        <span className="grid size-16 place-items-center rounded-2xl bg-human text-ink">
          <User className="size-9" strokeWidth={2.5} />
        </span>
        <span className="font-display text-2xl font-bold text-white/50">or</span>
        <span className="grid size-16 place-items-center rounded-2xl bg-ai-deep text-white">
          <Bot className="size-9" strokeWidth={2.5} />
        </span>
      </div>
      <h1 className="text-center font-display text-5xl leading-none font-bold tracking-tight">
        Human or AI?
      </h1>
      {(notice || gameStarted) && (
        <p className="text-center text-white/70">
          {notice ?? 'The game has started. You can still join!'}
        </p>
      )}
      <div className="flex flex-col gap-2">
        <label htmlFor="nickname" className="text-sm font-semibold text-white/80">
          Your nickname
        </label>
        <input
          id="nickname"
          value={nickname}
          onChange={(e) => {
            setNickname(e.target.value);
            setError(null);
          }}
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          maxLength={NICKNAME_MAX_LENGTH * 2}
          placeholder="e.g. Ana"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="h-16 rounded-2xl border-2 border-line bg-panel px-5 text-2xl font-semibold text-white placeholder:text-white/50 focus:border-white focus:outline-none"
        />
        <p id={errorId} className="min-h-6 text-base font-semibold text-human" role="alert">
          {error}
        </p>
      </div>
      <button
        type="submit"
        disabled={busy}
        className="flex h-18 items-center justify-center gap-2 rounded-2xl bg-white font-display text-2xl font-bold text-ink transition-transform active:scale-[0.98] disabled:opacity-60 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        {busy && <LoaderCircle className="size-6 animate-spin" aria-hidden />}
        Join
      </button>
    </form>
  );
}
