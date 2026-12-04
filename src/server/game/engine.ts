/**
 * The game as a pure state machine:
 *
 *   LOBBY -> ROUND_INTRO -> QUESTION -> REVEAL -> [LEADERBOARD] -> next QUESTION | next ROUND_INTRO | FINAL
 *
 * `applyCommand(state, command, { quiz, now })` never mutates its input, never reads the clock
 * and never schedules anything. The runtime (realtime/runtime.ts) owns the clock and timers.
 */
import type { Quiz } from '../../shared/content-schema.ts';
import { nicknameKey, normalizeNickname } from '../../shared/nickname.ts';
import {
  currentQuestion,
  elapsedMs,
  questionDurationMs,
  remainingMs,
  showsLeaderboardAfter,
} from './quiz-nav.ts';
import { scoreAnswer } from './scoring.ts';
import {
  MAX_PLAYERS,
  type Command,
  type CommandResult,
  type EngineError,
  type GameState,
} from './types.ts';

export interface EngineContext {
  quiz: Quiz;
  /** Server time in ms. */
  now: number;
}

export function initialState(): GameState {
  return {
    phase: 'LOBBY',
    roundIndex: -1,
    questionIndex: -1,
    players: [],
    answers: [],
    timer: null,
    finalView: 'podium',
  };
}

const ok = (state: GameState): CommandResult => ({ ok: true, state });
const fail = (state: GameState, error: EngineError, message?: string): CommandResult =>
  message === undefined ? { ok: false, error, state } : { ok: false, error, message, state };

export function applyCommand(
  state: GameState,
  command: Command,
  ctx: EngineContext,
): CommandResult {
  switch (command.type) {
    case 'join':
      return join(state, command.playerId, command.nickname, ctx);
    case 'connect':
      return setConnected(state, command.playerId, true, ctx);
    case 'disconnect':
      return setConnected(state, command.playerId, false, ctx);
    case 'kick':
      return kick(state, command.playerId, ctx);
    case 'answer':
      return answer(state, command, ctx);
    case 'next':
      return next(state, ctx);
    case 'pause':
      return pause(state, ctx);
    case 'resume':
      return resume(state, ctx);
    case 'timeUp':
      return timeUp(state, ctx);
    case 'restart':
      return ok({ ...initialState(), players: state.players });
  }
}

// ---------------------------------------------------------------------------- players

function join(state: GameState, playerId: string, raw: string, ctx: EngineContext): CommandResult {
  const result = normalizeNickname(raw);
  if (!result.ok) return fail(state, 'invalid_nickname', result.error);
  if (state.players.some((p) => p.id === playerId))
    return fail(state, 'not_allowed', 'already joined');
  const key = nicknameKey(result.nickname);
  if (state.players.some((p) => nicknameKey(p.nickname) === key)) {
    return fail(state, 'nickname_taken', 'That nickname is taken. Try another one.');
  }
  if (state.players.length >= MAX_PLAYERS) return fail(state, 'game_full', 'The game is full.');
  // Late joiners are welcome in any phase and start with 0 points.
  const player = { id: playerId, nickname: result.nickname, connected: true, joinedAt: ctx.now };
  return ok({ ...state, players: [...state.players, player] });
}

function setConnected(
  state: GameState,
  playerId: string,
  connected: boolean,
  ctx: EngineContext,
): CommandResult {
  if (!state.players.some((p) => p.id === playerId)) return fail(state, 'unknown_player');
  const players = state.players.map((p) => (p.id === playerId ? { ...p, connected } : p));
  // A disconnect can mean "everyone still here has answered".
  return ok(closeIfEveryoneAnswered({ ...state, players }, ctx));
}

function kick(state: GameState, playerId: string, ctx: EngineContext): CommandResult {
  if (!state.players.some((p) => p.id === playerId)) return fail(state, 'unknown_player');
  return ok(
    closeIfEveryoneAnswered(
      {
        ...state,
        players: state.players.filter((p) => p.id !== playerId),
        answers: state.answers.filter((a) => a.playerId !== playerId),
      },
      ctx,
    ),
  );
}

// ---------------------------------------------------------------------------- answers

function answer(
  state: GameState,
  cmd: Extract<Command, { type: 'answer' }>,
  ctx: EngineContext,
): CommandResult {
  if (!state.players.some((p) => p.id === cmd.playerId)) return fail(state, 'unknown_player');
  const ref = currentQuestion(state, ctx.quiz);
  const timer = state.timer;
  if (state.phase !== 'QUESTION' || !ref || !timer || timer.closedAt !== null) {
    return fail(state, 'not_open');
  }
  if (cmd.questionId !== ref.question.id) return fail(state, 'wrong_question');
  if (timer.pausedAt !== null) return fail(state, 'paused');
  if (!ref.round.options.some((o) => o.id === cmd.optionId)) return fail(state, 'invalid_option');
  if (state.answers.some((a) => a.playerId === cmd.playerId && a.questionId === cmd.questionId)) {
    return fail(state, 'duplicate');
  }
  const responseMs = elapsedMs(timer, ctx.now);
  if (responseMs > timer.durationMs) return fail(state, 'late');

  const correct = cmd.optionId === ref.question.correct;
  const record = {
    playerId: cmd.playerId,
    questionId: cmd.questionId,
    optionId: cmd.optionId,
    correct,
    responseMs,
    points: scoreAnswer({ correct, responseMs, timerMs: timer.durationMs }),
  };
  return ok(closeIfEveryoneAnswered({ ...state, answers: [...state.answers, record] }, ctx));
}

/** QUESTION ends early once every connected player has answered (needs at least one). */
function closeIfEveryoneAnswered(state: GameState, ctx: EngineContext): GameState {
  if (state.phase !== 'QUESTION' || !state.timer || state.timer.closedAt !== null) return state;
  const ref = currentQuestion(state, ctx.quiz);
  const connected = state.players.filter((p) => p.connected);
  if (!ref || connected.length === 0) return state;
  const answered = new Set(
    state.answers.filter((a) => a.questionId === ref.question.id).map((a) => a.playerId),
  );
  return connected.every((p) => answered.has(p.id)) ? closeQuestion(state, ctx.now) : state;
}

function closeQuestion(state: GameState, now: number): GameState {
  const timer = state.timer!;
  // Closing while paused: count the pause as paused, not as answer time.
  const pausedMs =
    timer.pausedAt === null ? timer.pausedMs : timer.pausedMs + (now - timer.pausedAt);
  return {
    ...state,
    phase: 'REVEAL',
    timer: { ...timer, pausedAt: null, pausedMs, closedAt: now },
  };
}

// ---------------------------------------------------------------------------- timer

function timeUp(state: GameState, ctx: EngineContext): CommandResult {
  const timer = state.timer;
  if (state.phase !== 'QUESTION' || !timer || timer.closedAt !== null || timer.pausedAt !== null) {
    return fail(state, 'not_allowed');
  }
  if (remainingMs(timer, ctx.now) > 0) return fail(state, 'not_allowed', 'time is not up yet');
  return ok(closeQuestion(state, ctx.now));
}

function pause(state: GameState, ctx: EngineContext): CommandResult {
  const timer = state.timer;
  if (state.phase !== 'QUESTION' || !timer || timer.closedAt !== null || timer.pausedAt !== null) {
    return fail(state, 'not_allowed');
  }
  return ok({ ...state, timer: { ...timer, pausedAt: ctx.now } });
}

function resume(state: GameState, ctx: EngineContext): CommandResult {
  const timer = state.timer;
  if (state.phase !== 'QUESTION' || !timer || timer.closedAt !== null || timer.pausedAt === null) {
    return fail(state, 'not_allowed');
  }
  const pausedMs = timer.pausedMs + (ctx.now - timer.pausedAt);
  return ok({ ...state, timer: { ...timer, pausedAt: null, pausedMs } });
}

// ---------------------------------------------------------------------------- flow

function next(state: GameState, ctx: EngineContext): CommandResult {
  switch (state.phase) {
    case 'LOBBY':
      return ok(enterRound(state, 0));
    case 'ROUND_INTRO':
      return ok(startQuestion(state, state.roundIndex, 0, ctx));
    case 'QUESTION':
      // Ends on its own (timer or everyone answered); a stray key press must not cut it short.
      return fail(state, 'not_allowed', 'the question is still running');
    case 'REVEAL': {
      const ref = currentQuestion(state, ctx.quiz);
      if (ref && showsLeaderboardAfter(ref)) return ok({ ...state, phase: 'LEADERBOARD' });
      return ok(advance(state, ctx));
    }
    case 'LEADERBOARD':
      return ok(advance(state, ctx));
    case 'FINAL':
      return ok({ ...state, finalView: state.finalView === 'podium' ? 'stats' : 'podium' });
  }
}

function advance(state: GameState, ctx: EngineContext): GameState {
  const round = ctx.quiz.rounds[state.roundIndex];
  if (round && state.questionIndex + 1 < round.questions.length) {
    return startQuestion(state, state.roundIndex, state.questionIndex + 1, ctx);
  }
  if (state.roundIndex + 1 < ctx.quiz.rounds.length) return enterRound(state, state.roundIndex + 1);
  return { ...state, phase: 'FINAL', timer: null, finalView: 'podium' };
}

function enterRound(state: GameState, roundIndex: number): GameState {
  return { ...state, phase: 'ROUND_INTRO', roundIndex, questionIndex: -1, timer: null };
}

function startQuestion(
  state: GameState,
  roundIndex: number,
  questionIndex: number,
  ctx: EngineContext,
): GameState {
  const question = ctx.quiz.rounds[roundIndex]!.questions[questionIndex]!;
  return {
    ...state,
    phase: 'QUESTION',
    roundIndex,
    questionIndex,
    timer: {
      startedAt: ctx.now,
      durationMs: questionDurationMs(question, ctx.quiz),
      pausedAt: null,
      pausedMs: 0,
      closedAt: null,
    },
  };
}
