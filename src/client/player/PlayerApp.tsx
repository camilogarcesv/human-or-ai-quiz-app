import { LoaderCircle } from 'lucide-react';
import { Centered, PlayerFrame } from './PlayerFrame.tsx';
import { FinalScreen } from './FinalScreen.tsx';
import { JoinScreen } from './JoinScreen.tsx';
import { LockedScreen } from './LockedScreen.tsx';
import { usePlayerStore } from './player-store.ts';
import { QuestionScreen } from './QuestionScreen.tsx';
import { RemovedScreen } from './RemovedScreen.tsx';
import { ResultScreen } from './ResultScreen.tsx';
import { RoundIntroScreen } from './RoundIntroScreen.tsx';
import { WaitingScreen } from './WaitingScreen.tsx';

/** Picks the phone screen from the server snapshot. */
export function PlayerApp() {
  const { connection, view, removed, notice, pending, answerError } = usePlayerStore();

  let screen;
  let screenKey: string;
  if (removed) {
    screenKey = `removed-${removed}`;
    screen = <RemovedScreen reason={removed} />;
  } else if (!view) {
    screenKey = 'loading';
    screen = (
      <Centered>
        <LoaderCircle className="size-10 animate-spin text-white/60" aria-label="Loading" />
      </Centered>
    );
  } else if (!view.me) {
    screenKey = 'join';
    screen = <JoinScreen gameStarted={view.phase !== 'LOBBY'} notice={notice} />;
  } else {
    const { me, round, question, result, final } = view;
    const lockedOption = question?.myAnswer ?? pending?.optionId;
    screenKey = `${view.phase}-${question?.id ?? round?.id ?? ''}-${lockedOption ? 'locked' : ''}`;
    if (view.phase === 'FINAL' && final) {
      screen = <FinalScreen final={final} nickname={me.nickname} title={view.quizTitle} />;
    } else if (view.phase === 'ROUND_INTRO' && round) {
      screen = <RoundIntroScreen round={round} />;
    } else if (view.phase === 'QUESTION' && question && round) {
      screen = lockedOption ? (
        <LockedScreen option={round.options.find((o) => o.id === lockedOption)} />
      ) : (
        <QuestionScreen question={question} round={round} error={answerError} />
      );
    } else if ((view.phase === 'REVEAL' || view.phase === 'LEADERBOARD') && result && round) {
      screen = (
        <ResultScreen
          result={result}
          me={me}
          round={round}
          leaderboard={view.phase === 'LEADERBOARD'}
        />
      );
    } else {
      screen = <WaitingScreen nickname={me.nickname} playerCount={view.playerCount} />;
    }
  }

  return (
    <PlayerFrame connection={connection} label={view?.me?.nickname}>
      <div key={screenKey} className="flex min-h-0 flex-1 flex-col">
        {screen}
      </div>
    </PlayerFrame>
  );
}
