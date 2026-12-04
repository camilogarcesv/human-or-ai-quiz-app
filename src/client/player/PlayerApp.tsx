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
  // Read out by screen readers when the screen changes (the screens re-mount, which they don't announce).
  let announcement = '';
  if (removed) {
    screenKey = `removed-${removed}`;
    screen = <RemovedScreen reason={removed} />;
    announcement =
      removed === 'kicked'
        ? 'You were removed from the game.'
        : 'This game is open on another tab.';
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
    announcement = 'Enter a nickname to join.';
  } else {
    const { me, round, question, result, final } = view;
    const lockedOption = question?.myAnswer ?? pending?.optionId;
    screenKey = `${view.phase}-${question?.id ?? round?.id ?? ''}-${lockedOption ? 'locked' : ''}`;
    if (view.phase === 'FINAL' && final) {
      screen = <FinalScreen final={final} nickname={me.nickname} title={view.quizTitle} />;
      announcement = `Game over. You finished ${final.position} of ${final.totalPlayers} with ${final.score} points.`;
    } else if (view.phase === 'ROUND_INTRO' && round) {
      screen = <RoundIntroScreen round={round} />;
      announcement = `Round ${round.index + 1}: ${round.title}.`;
    } else if (view.phase === 'QUESTION' && question && round) {
      screen = lockedOption ? (
        <LockedScreen option={round.options.find((o) => o.id === lockedOption)} />
      ) : (
        <QuestionScreen question={question} round={round} error={answerError} />
      );
      announcement = lockedOption
        ? 'Answer locked in.'
        : `Question ${question.number} of ${question.total}. Choose ${round.options.map((o) => o.label).join(' or ')}.`;
    } else if ((view.phase === 'REVEAL' || view.phase === 'LEADERBOARD') && result && round) {
      screen = (
        <ResultScreen
          result={result}
          me={me}
          round={round}
          leaderboard={view.phase === 'LEADERBOARD'}
        />
      );
      announcement = result.correct
        ? `Correct! Plus ${result.points} points.`
        : result.optionId
          ? 'Not quite.'
          : "Time's up.";
    } else {
      screen = <WaitingScreen nickname={me.nickname} playerCount={view.playerCount} />;
      announcement = `You're in, ${me.nickname}. Waiting for the host.`;
    }
  }

  return (
    <PlayerFrame connection={connection} label={view?.me?.nickname}>
      <div key={screenKey} className="flex min-h-0 flex-1 flex-col">
        {screen}
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </PlayerFrame>
  );
}
