import type { Phase } from '../../shared/protocol.ts';

export type { Phase };

export const MAX_PLAYERS = 30;

export interface Player {
  id: string;
  nickname: string;
  connected: boolean;
  joinedAt: number;
}

/** One locked answer. Wrong answers are stored too (0 points); missing answers are not. */
export interface AnswerRecord {
  playerId: string;
  questionId: string;
  optionId: string;
  correct: boolean;
  /** Active time since the question opened, measured on the server (pauses excluded). */
  responseMs: number;
  points: number;
}

/** Server-side question clock. Pauses shift the deadline instead of eating answer time. */
export interface QuestionTimer {
  startedAt: number;
  durationMs: number;
  /** Set while paused. */
  pausedAt: number | null;
  /** Total time spent paused so far. */
  pausedMs: number;
  /** Set once the question is closed (time up or everyone answered). */
  closedAt: number | null;
}

export interface GameState {
  phase: Phase;
  /** -1 in LOBBY. */
  roundIndex: number;
  /** Index inside the current round; -1 during a ROUND_INTRO before its first question. */
  questionIndex: number;
  /** In join order. */
  players: Player[];
  /** Every answer of the game, in arrival order. */
  answers: AnswerRecord[];
  timer: QuestionTimer | null;
  /** The final screen has two views; Next switches between them. */
  finalView: 'podium' | 'stats';
}

export type Command =
  | { type: 'join'; playerId: string; nickname: string }
  | { type: 'connect'; playerId: string }
  | { type: 'disconnect'; playerId: string }
  | { type: 'kick'; playerId: string }
  | { type: 'answer'; playerId: string; questionId: string; optionId: string }
  | { type: 'next' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'timeUp' }
  | { type: 'restart' };

export type EngineError =
  | 'invalid_nickname'
  | 'nickname_taken'
  | 'game_full'
  | 'unknown_player'
  | 'not_open'
  | 'paused'
  | 'wrong_question'
  | 'invalid_option'
  | 'duplicate'
  | 'late'
  | 'not_allowed';

export type CommandResult =
  | { ok: true; state: GameState }
  | { ok: false; error: EngineError; message?: string; state: GameState };
