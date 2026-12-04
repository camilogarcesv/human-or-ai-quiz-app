import type { Question, Quiz, Round } from '../../shared/content-schema.ts';
import type { GameState, QuestionTimer } from './types.ts';

export interface QuestionRef {
  round: Round;
  roundIndex: number;
  question: Question;
  questionIndex: number;
  /** 1-based position across the whole quiz, e.g. 3 in "3 / 9". */
  number: number;
}

export function totalQuestions(quiz: Quiz): number {
  return quiz.rounds.reduce((n, r) => n + r.questions.length, 0);
}

/** Every question in play order, with its round. */
export function allQuestions(quiz: Quiz): QuestionRef[] {
  const refs: QuestionRef[] = [];
  quiz.rounds.forEach((round, roundIndex) =>
    round.questions.forEach((question, questionIndex) =>
      refs.push({ round, roundIndex, question, questionIndex, number: refs.length + 1 }),
    ),
  );
  return refs;
}

export function currentRound(state: GameState, quiz: Quiz): Round | undefined {
  return quiz.rounds[state.roundIndex];
}

export function currentQuestion(state: GameState, quiz: Quiz): QuestionRef | undefined {
  const round = quiz.rounds[state.roundIndex];
  const question = round?.questions[state.questionIndex];
  if (!round || !question) return undefined;
  const before = quiz.rounds.slice(0, state.roundIndex).reduce((n, r) => n + r.questions.length, 0);
  return {
    round,
    roundIndex: state.roundIndex,
    question,
    questionIndex: state.questionIndex,
    number: before + state.questionIndex + 1,
  };
}

export function questionDurationMs(question: Question, quiz: Quiz): number {
  return (question.timeSeconds ?? quiz.defaultTimeSeconds) * 1000;
}

/** Default: show the leaderboard only after the last question of each round. */
export function showsLeaderboardAfter(ref: QuestionRef): boolean {
  return ref.question.showLeaderboardAfter ?? ref.questionIndex === ref.round.questions.length - 1;
}

/** Active (unpaused) time since the question opened. */
export function elapsedMs(timer: QuestionTimer, now: number): number {
  const end = timer.closedAt ?? timer.pausedAt ?? now;
  return Math.max(0, end - timer.startedAt - timer.pausedMs);
}

export function remainingMs(timer: QuestionTimer, now: number): number {
  return Math.max(0, timer.durationMs - elapsedMs(timer, now));
}

/** Server time when a running question ends, or null if it is paused or closed. */
export function deadline(timer: QuestionTimer): number | null {
  if (timer.closedAt !== null || timer.pausedAt !== null) return null;
  return timer.startedAt + timer.pausedMs + timer.durationMs;
}

/**
 * Ids of the questions whose results are public, in play order: everything before the
 * current question, plus the current one once it has closed. Scores and stats only use these,
 * so nothing leaks while a question is open.
 */
export function closedQuestionIds(state: GameState, quiz: Quiz): string[] {
  const all = allQuestions(quiz);
  switch (state.phase) {
    case 'LOBBY':
      return [];
    case 'FINAL':
      return all.map((r) => r.question.id);
    case 'ROUND_INTRO':
      return all.filter((r) => r.roundIndex < state.roundIndex).map((r) => r.question.id);
    case 'QUESTION':
    case 'REVEAL':
    case 'LEADERBOARD': {
      const current = currentQuestion(state, quiz);
      if (!current) return [];
      const closed = state.phase !== 'QUESTION' || state.timer?.closedAt != null;
      return all.slice(0, closed ? current.number : current.number - 1).map((r) => r.question.id);
    }
  }
}
