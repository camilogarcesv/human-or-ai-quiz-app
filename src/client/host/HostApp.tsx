import { useEffect, useRef } from 'react';
import type { HostView } from '../../shared/protocol.ts';
import { ConnectionBadge } from '../components/ConnectionBadge.tsx';
import { preloadImages } from '../lib/preload.ts';
import { playSting, unlockAudio } from '../lib/sound.ts';
import { ControlsBar, nextLabel } from './ControlsBar.tsx';
import { hostStore, useHostStore } from './host-store.ts';
import { LeaderboardScreen } from './LeaderboardScreen.tsx';
import { LobbyScreen } from './LobbyScreen.tsx';
import { PasswordGate } from './PasswordGate.tsx';
import { PodiumScreen } from './PodiumScreen.tsx';
import { QuestionScreen } from './QuestionScreen.tsx';
import { RevealScreen } from './RevealScreen.tsx';
import { RoundIntroScreen } from './RoundIntroScreen.tsx';
import { StatsScreen } from './StatsScreen.tsx';

/** Space / → = Next, P = pause/resume, M = sound. Ignored while typing or in a dialog. */
function useShortcuts(view: HostView | null): void {
  useEffect(() => {
    if (!view) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === ' ' || key === 'arrowright') {
        event.preventDefault();
        // A focused button would also "click" on Space; drop focus so only Next happens.
        if (target instanceof HTMLButtonElement) target.blur();
        if (nextLabel(view)) void hostStore.next();
      } else if (
        key === 'p' &&
        view.phase === 'QUESTION' &&
        view.question &&
        !view.question.timer.closed
      ) {
        void hostStore.setPaused(!view.question.timer.paused);
      } else if (key === 'm') {
        hostStore.toggleSound();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view]);
}

function Screen({ view, sound }: { view: HostView; sound: boolean }) {
  const { round, question, reveal, leaderboard, final } = view;
  switch (view.phase) {
    case 'LOBBY':
      return <LobbyScreen view={view} />;
    case 'ROUND_INTRO':
      return round ? <RoundIntroScreen round={round} /> : null;
    case 'QUESTION':
      return question && round ? (
        <QuestionScreen question={question} round={round} sound={sound} />
      ) : null;
    case 'REVEAL':
      return question && round && reveal ? (
        <RevealScreen question={question} round={round} reveal={reveal} />
      ) : null;
    case 'LEADERBOARD':
      return <LeaderboardScreen rows={leaderboard ?? []} />;
    case 'FINAL':
      if (!final) return null;
      return view.finalView === 'podium' ? (
        <PodiumScreen podium={final.podium} ranking={leaderboard ?? []} />
      ) : (
        <StatsScreen stats={final.stats} />
      );
  }
}

export function HostApp() {
  const { auth, authError, view, connection, toast, sound } = useHostStore();
  useShortcuts(auth === 'ok' ? view : null);

  useEffect(() => {
    document.title = 'Host · Human or AI?';
  }, []);
  useEffect(() => {
    if (view?.imageUrls) preloadImages(view.imageUrls);
  }, [view?.imageUrls]);

  // Browsers keep audio locked until a gesture; any click or key press unlocks it.
  useEffect(() => {
    if (!sound) return;
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, [sound]);

  // Sting only on a live QUESTION -> REVEAL change, not when a refreshed page lands on a reveal.
  const previousPhase = useRef(view?.phase);
  useEffect(() => {
    if (sound && previousPhase.current === 'QUESTION' && view?.phase === 'REVEAL') playSting();
    previousPhase.current = view?.phase;
  }, [view?.phase, sound]);

  if (auth !== 'ok' || !view)
    return <PasswordGate error={authError} checking={auth === 'checking'} />;

  const online = view.players.filter((p) => p.connected).length;
  const screenKey = `${view.phase}-${view.question?.id ?? view.round?.id ?? ''}-${view.finalView}`;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,var(--color-panel),var(--color-ink)_70%)]">
      <header className="flex h-16 shrink-0 items-center justify-between px-8 text-[1.75rem] text-white/70">
        <span className="font-display font-semibold">
          {view.round && view.phase !== 'FINAL'
            ? `${view.round.title}${view.question ? ` · Question ${view.question.number} / ${view.question.total}` : ''}`
            : view.quizTitle}
        </span>
        <span className="flex items-center gap-6">
          {view.phase !== 'LOBBY' && (
            <span>
              {online}/{view.players.length} online
            </span>
          )}
          <ConnectionBadge connection={connection} />
        </span>
      </header>
      <main key={screenKey} className="flex min-h-0 flex-1 flex-col pb-20">
        <Screen view={view} sound={sound} />
      </main>
      {toast && (
        <div
          role="status"
          className="fixed top-20 left-1/2 z-50 -translate-x-1/2 animate-rise rounded-xl bg-human px-6 py-3 text-xl font-semibold text-ink"
        >
          {toast}
        </div>
      )}
      <ControlsBar view={view} sound={sound} />
    </div>
  );
}
