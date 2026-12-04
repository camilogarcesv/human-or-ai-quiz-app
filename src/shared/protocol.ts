/**
 * Everything the server and the clients agree on: phases, socket event names and payloads,
 * and the snapshot ("view") each role receives. Incoming payloads are validated with these
 * Zod schemas on the server; never trust anything a client sends.
 */
import { z } from 'zod';
import type { OptionIcon } from './content-schema.ts';

export const PHASES = [
  'LOBBY',
  'ROUND_INTRO',
  'QUESTION',
  'REVEAL',
  'LEADERBOARD',
  'FINAL',
] as const;
export type Phase = (typeof PHASES)[number];

// ----------------------------------------------------------------------------- payloads

const shortId = z.string().min(1).max(64);

export const ClientPayloads = {
  'clock:ping': z.object({ t0: z.number().finite() }),
  'player:join': z.object({ nickname: z.string().max(100) }),
  'player:rejoin': z.object({ playerId: z.uuid() }),
  'player:answer': z.object({ questionId: shortId, optionId: shortId }),
  'host:auth': z.object({ password: z.string().max(200) }),
  'host:resume': z.object({ hostToken: z.string().max(200) }),
  'host:next': z.object({}),
  'host:pause': z.object({ paused: z.boolean() }),
  'host:restart': z.object({}),
  'host:kick': z.object({ playerId: z.uuid() }),
  'host:results': z.object({}),
} as const;

export type ClientEvent = keyof typeof ClientPayloads;
export type Payload<E extends ClientEvent> = z.infer<(typeof ClientPayloads)[E]>;

/** Every request gets an acknowledgement; `message` is safe to show to people. */
export type AckFailure = { ok: false; error: string; message?: string };
export type AckResult<T extends object = object> = ({ ok: true } & T) | AckFailure;

export interface AckReplies {
  'clock:ping': { t0: number; serverNow: number };
  'player:join': AckResult<{ playerId: string }>;
  'player:rejoin': AckResult;
  'player:answer': AckResult;
  'host:auth': AckResult<{ hostToken: string }>;
  'host:resume': AckResult;
  'host:next': AckResult;
  'host:pause': AckResult;
  'host:restart': AckResult;
  'host:kick': AckResult;
  'host:results': AckResult<{ results: unknown }>;
}

export type ClientToServerEvents = {
  [E in ClientEvent]: (payload: Payload<E>, ack: (reply: AckReplies[E]) => void) => void;
};

export interface ServerToClientEvents {
  /** Full snapshot for this socket's role. Sent on connect, join, rejoin, auth and phase changes. */
  'state:sync': (view: PlayerView | HostView) => void;
  /** Phones only: the number of players changed. */
  'players:update': (update: { count: number }) => void;
  /** Phones only: the question timer was paused or resumed. */
  'timer:update': (timer: TimerView) => void;
  /** This phone no longer represents its player (kicked, or opened in another tab). */
  'player:removed': (info: { reason: 'kicked' | 'replaced' }) => void;
}

// ----------------------------------------------------------------------------- views

export interface OptionView {
  id: string;
  label: string;
  icon: OptionIcon;
}

export interface TimerView {
  durationMs: number;
  remainingMs: number;
  /** Server time when the question ends; null while paused or closed. */
  endsAt: number | null;
  paused: boolean;
  closed: boolean;
}

export interface RoundView {
  index: number;
  total: number;
  id: string;
  title: string;
  subtitle: string | null;
  options: [OptionView, OptionView];
}

export interface QuestionViewBase {
  id: string;
  /** 1-based across the quiz, e.g. 3 in "3 / 9". */
  number: number;
  total: number;
  type: 'image' | 'text';
  prompt: string | null;
  text: string | null;
  timer: TimerView;
}

export interface PlayerSelf {
  id: string;
  nickname: string;
  score: number;
  position: number;
  correctCount: number;
  streak: number;
}

export interface PlayerResult {
  questionId: string;
  /** null when the player did not answer in time. */
  optionId: string | null;
  correct: boolean;
  points: number;
  correctOptionId: string;
  reveal: string | null;
}

export interface PlayerFinal {
  position: number;
  totalPlayers: number;
  score: number;
  correctCount: number;
  totalQuestions: number;
}

export interface PlayerView {
  role: 'player';
  phase: Phase;
  quizTitle: string;
  playerCount: number;
  /** null until this socket has joined. */
  me: PlayerSelf | null;
  round: RoundView | null;
  /** The correct answer is never part of this while the question is open. */
  question: (QuestionViewBase & { myAnswer: string | null }) | null;
  /** REVEAL and LEADERBOARD only. */
  result: PlayerResult | null;
  /** FINAL only. */
  final: PlayerFinal | null;
}

export interface HostPlayer {
  id: string;
  nickname: string;
  connected: boolean;
}

export interface LeaderboardRow {
  playerId: string;
  nickname: string;
  score: number;
  position: number;
  /** Position before the latest question, for the animation; null if new. */
  previousPosition: number | null;
  correctCount: number;
  streak: number;
}

export interface QuestionStat {
  questionId: string;
  roundId: string;
  number: number;
  /** Short text for the stats screen (prompt, text snippet or image name). */
  label: string;
  answers: number;
  correct: number;
  /** 0..1, or null when nobody answered. */
  accuracy: number | null;
  votes: Record<string, number>;
}

export interface RoundStat {
  roundId: string;
  title: string;
  answers: number;
  accuracy: number | null;
}

export interface GameStats {
  totalAnswers: number;
  /** Share of submitted answers that were correct (0..1). */
  accuracy: number | null;
  /** Of all answers to items made by AI, the share that said "Human". */
  aiFooledUs: { rate: number | null; aiAnswers: number; markedHuman: number };
  hardest: QuestionStat | null;
  easiest: QuestionStat | null;
  fastestCorrect: {
    playerId: string;
    nickname: string;
    questionId: string;
    responseMs: number;
  } | null;
  rounds: RoundStat[];
  questions: QuestionStat[];
}

export interface HostView {
  role: 'host';
  phase: Phase;
  finalView: 'podium' | 'stats';
  quizTitle: string;
  /** PUBLIC_URL from the server, or null to use the page's own origin. */
  joinUrl: string | null;
  players: HostPlayer[];
  /** Every image in the quiz, to preload during the lobby. */
  imageUrls: string[];
  totalQuestions: number;
  round: RoundView | null;
  question:
    (QuestionViewBase & { imageUrl: string | null; answered: number; expected: number }) | null;
  /** REVEAL and LEADERBOARD only. */
  reveal: { correctOptionId: string; votes: Record<string, number>; text: string | null } | null;
  /** Top 5, in LEADERBOARD and FINAL. */
  leaderboard: LeaderboardRow[] | null;
  /** FINAL only. */
  final: { podium: LeaderboardRow[]; stats: GameStats } | null;
}
