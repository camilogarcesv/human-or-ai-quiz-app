/**
 * Projects the full game state into what each role is allowed to see.
 * Players never receive the correct answer (or anyone else's answers) while a question is open.
 */
import type { Quiz, Round } from '../../shared/content-schema.ts';
import type {
  HostView,
  LeaderboardRow,
  PlayerView,
  QuestionViewBase,
  RoundView,
  TimerView,
} from '../../shared/protocol.ts';
import {
  allQuestions,
  closedQuestionIds,
  currentQuestion,
  deadline,
  remainingMs,
  type QuestionRef,
} from './quiz-nav.ts';
import { rankPlayers, type RankedPlayer } from './ranking.ts';
import { computeStats, voteCounts } from './stats.ts';
import type { GameState, QuestionTimer } from './types.ts';

const LEADERBOARD_SIZE = 5;
const PODIUM_SIZE = 3;

export function timerView(timer: QuestionTimer, now: number): TimerView {
  return {
    durationMs: timer.durationMs,
    remainingMs: remainingMs(timer, now),
    endsAt: deadline(timer),
    paused: timer.pausedAt !== null,
    closed: timer.closedAt !== null,
  };
}

function roundView(round: Round | undefined, index: number, quiz: Quiz): RoundView | null {
  if (!round) return null;
  return {
    index,
    total: quiz.rounds.length,
    id: round.id,
    title: round.title,
    subtitle: round.subtitle ?? null,
    options: round.options,
  };
}

function questionBase(
  ref: QuestionRef,
  state: GameState,
  quiz: Quiz,
  now: number,
): QuestionViewBase {
  const q = ref.question;
  return {
    id: q.id,
    number: ref.number,
    total: allQuestions(quiz).length,
    type: q.type,
    prompt: q.prompt ?? null,
    text: q.type === 'text' ? q.text : null,
    timer: timerView(state.timer!, now),
  };
}

/** Results are public in REVEAL and LEADERBOARD (the current question has closed). */
const showsResults = (state: GameState) =>
  state.phase === 'REVEAL' || state.phase === 'LEADERBOARD';

/** Question data is shown from QUESTION until the next question or round starts. */
const showsQuestion = (state: GameState) => showsResults(state) || state.phase === 'QUESTION';

export function buildPlayerView(
  state: GameState,
  quiz: Quiz,
  playerId: string | null,
  now: number,
): PlayerView {
  const player = playerId ? state.players.find((p) => p.id === playerId) : undefined;
  const ranking = rankPlayers(state.players, state.answers, closedQuestionIds(state, quiz));
  const mine = player && ranking.find((r) => r.playerId === player.id);
  const ref = showsQuestion(state) ? currentQuestion(state, quiz) : undefined;
  const myAnswer =
    ref && player
      ? state.answers.find((a) => a.playerId === player.id && a.questionId === ref.question.id)
      : undefined;

  return {
    role: 'player',
    phase: state.phase,
    quizTitle: quiz.title,
    playerCount: state.players.length,
    me:
      player && mine
        ? {
            id: player.id,
            nickname: player.nickname,
            score: mine.score,
            position: mine.position,
            correctCount: mine.correctCount,
            streak: mine.streak,
          }
        : null,
    round: roundView(quiz.rounds[state.roundIndex], state.roundIndex, quiz),
    question: ref
      ? { ...questionBase(ref, state, quiz, now), myAnswer: myAnswer?.optionId ?? null }
      : null,
    result:
      ref && player && showsResults(state)
        ? {
            questionId: ref.question.id,
            optionId: myAnswer?.optionId ?? null,
            correct: myAnswer?.correct ?? false,
            points: myAnswer?.points ?? 0,
            correctOptionId: ref.question.correct,
            reveal: ref.question.reveal ?? null,
          }
        : null,
    final:
      state.phase === 'FINAL' && mine
        ? {
            position: mine.position,
            totalPlayers: state.players.length,
            score: mine.score,
            correctCount: mine.correctCount,
            totalQuestions: allQuestions(quiz).length,
          }
        : null,
  };
}

function leaderboardRows(
  ranking: RankedPlayer[],
  previous: RankedPlayer[] | null,
  size: number,
): LeaderboardRow[] {
  return ranking.slice(0, size).map((r) => ({
    playerId: r.playerId,
    nickname: r.nickname,
    score: r.score,
    position: r.position,
    previousPosition: previous?.find((p) => p.playerId === r.playerId)?.position ?? null,
    correctCount: r.correctCount,
    streak: r.streak,
  }));
}

export function buildHostView(
  state: GameState,
  quiz: Quiz,
  now: number,
  joinUrl: string | null,
): HostView {
  const closed = closedQuestionIds(state, quiz);
  const ranking = rankPlayers(state.players, state.answers, closed);
  // Ranking before the latest closed question, so the leaderboard can animate position changes.
  const previous =
    closed.length > 0 ? rankPlayers(state.players, state.answers, closed.slice(0, -1)) : null;
  const ref = showsQuestion(state) ? currentQuestion(state, quiz) : undefined;
  const all = allQuestions(quiz);

  let question: HostView['question'] = null;
  if (ref) {
    const answeredIds = new Set(
      state.answers.filter((a) => a.questionId === ref.question.id).map((a) => a.playerId),
    );
    question = {
      ...questionBase(ref, state, quiz, now),
      imageUrl: ref.question.type === 'image' ? `/content/${ref.question.image}` : null,
      answered: answeredIds.size,
      // Everyone still here, plus anyone who answered and then dropped.
      expected: state.players.filter((p) => p.connected || answeredIds.has(p.id)).length,
    };
  }

  return {
    role: 'host',
    phase: state.phase,
    finalView: state.finalView,
    quizTitle: quiz.title,
    joinUrl,
    players: state.players.map((p) => ({ id: p.id, nickname: p.nickname, connected: p.connected })),
    imageUrls: all.flatMap((r) =>
      r.question.type === 'image' ? [`/content/${r.question.image}`] : [],
    ),
    totalQuestions: all.length,
    round: roundView(quiz.rounds[state.roundIndex], state.roundIndex, quiz),
    question,
    reveal:
      ref && showsResults(state)
        ? {
            correctOptionId: ref.question.correct,
            votes: voteCounts(state.answers, ref.question.id, ref.round.options),
            text: ref.question.reveal ?? null,
          }
        : null,
    leaderboard:
      state.phase === 'LEADERBOARD' || state.phase === 'FINAL'
        ? leaderboardRows(ranking, previous, LEADERBOARD_SIZE)
        : null,
    final:
      state.phase === 'FINAL'
        ? {
            podium: leaderboardRows(ranking, null, PODIUM_SIZE),
            stats: computeStats(quiz, state.players, state.answers, closed),
          }
        : null,
  };
}
