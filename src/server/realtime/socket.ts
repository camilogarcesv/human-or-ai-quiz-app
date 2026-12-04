/**
 * Socket.IO wiring. Every incoming event is rate-limited and validated with Zod, then turned
 * into an engine command. After each accepted change, every socket gets what it needs:
 * the host a full snapshot, phones a full snapshot on phase changes or small updates otherwise.
 */
import { randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
  ClientPayloads,
  type AckFailure,
  type AckReplies,
  type ClientEvent,
  type ClientToServerEvents,
  type Payload,
  type ServerToClientEvents,
} from '../../shared/protocol.ts';
import { buildResults } from '../game/results.ts';
import type { EngineError } from '../game/types.ts';
import { buildHostView, buildPlayerView, timerView } from '../game/views.ts';
import type { Logger } from '../logger.ts';
import type { HostAuth } from './host-auth.ts';
import { RateLimiter } from './rate-limit.ts';
import type { GameRuntime, StateChange } from './runtime.ts';

interface SocketData {
  role: 'anonymous' | 'player' | 'host';
  playerId: string | null;
}

type GameServer = Server<ClientToServerEvents, ServerToClientEvents, object, SocketData>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, object, SocketData>;

export interface GameSocketDeps {
  runtime: GameRuntime;
  hostAuth: HostAuth;
  logger: Logger;
  /** PUBLIC_URL, shown as the QR target; null lets the host page use its own origin. */
  joinUrl: string | null;
  now?: () => number;
}

const HOST_ROOM = 'host';

/** Messages players may see. */
const PLAYER_MESSAGES: Partial<Record<EngineError | string, string>> = {
  not_open: 'This question is closed.',
  late: "Too late, time's up!",
  duplicate: 'Your answer is already locked.',
  paused: 'The game is paused. Hang on!',
  wrong_question: 'That answer is for another question.',
  invalid_option: "That answer doesn't fit this question.",
  unknown_player: 'We lost your seat. Please join again.',
  not_joined: 'Join the game first.',
  rate_limited: 'Too many tries. Wait a few seconds.',
  bad_request: 'Something went wrong. Try again.',
};

const failure = (error: string, message = PLAYER_MESSAGES[error]): AckFailure =>
  message === undefined ? { ok: false, error } : { ok: false, error, message };

export function attachGame(io: GameServer, deps: GameSocketDeps): void {
  const { runtime, hostAuth, logger, joinUrl } = deps;
  const now = deps.now ?? Date.now;
  const quiz = runtime.quiz;

  /** playerId -> the one socket currently playing as that player. */
  const playerSockets = new Map<string, GameSocket>();
  const eventLimiter = new RateLimiter(40, 10_000);
  const joinLimiter = new RateLimiter(5, 10_000);
  const authLimiter = new RateLimiter(5, 60_000);
  const authGlobalLimiter = new RateLimiter(30, 60_000);

  // --------------------------------------------------------------------------- sending

  const hostView = () => buildHostView(runtime.state, quiz, now(), joinUrl);

  function sync(socket: GameSocket): void {
    socket.emit(
      'state:sync',
      socket.data.role === 'host'
        ? hostView()
        : buildPlayerView(runtime.state, quiz, socket.data.playerId, now()),
    );
  }

  const syncHosts = () => io.to(HOST_ROOM).emit('state:sync', hostView());

  function syncEveryone(): void {
    syncHosts();
    for (const socket of io.of('/').sockets.values()) {
      if (socket.data.role !== 'host') sync(socket);
    }
  }

  runtime.subscribe(({ previous, state, command }: StateChange) => {
    const moved =
      previous.phase !== state.phase ||
      previous.roundIndex !== state.roundIndex ||
      previous.questionIndex !== state.questionIndex ||
      previous.finalView !== state.finalView;
    if (moved || command.type === 'kick' || command.type === 'restart') {
      syncEveryone();
      return;
    }
    syncHosts();
    const phones = io.except(HOST_ROOM);
    switch (command.type) {
      case 'join':
        phones.emit('players:update', { count: state.players.length });
        break;
      case 'answer': {
        const socket = playerSockets.get(command.playerId);
        if (socket) sync(socket); // shows "Answer locked"
        break;
      }
      case 'pause':
      case 'resume':
        if (state.timer) phones.emit('timer:update', timerView(state.timer, now()));
        break;
      default:
        break;
    }
  });

  // --------------------------------------------------------------------------- binding

  function bindPlayer(socket: GameSocket, playerId: string): void {
    const current = socket.data.playerId;
    if (current && current !== playerId) {
      // This socket switches seats: the seat it leaves is now offline.
      unbindPlayer(socket);
      runtime.dispatch({ type: 'disconnect', playerId: current });
    }
    const previous = playerSockets.get(playerId);
    if (previous && previous !== socket) {
      // Same player opened elsewhere (second tab, or a new connection after sleep): last one wins.
      unbindPlayer(previous);
      previous.emit('player:removed', { reason: 'replaced' });
    }
    socket.data.role = 'player';
    socket.data.playerId = playerId;
    playerSockets.set(playerId, socket);
  }

  function unbindPlayer(socket: GameSocket): void {
    const { playerId } = socket.data;
    if (playerId && playerSockets.get(playerId) === socket) playerSockets.delete(playerId);
    socket.data.role = 'anonymous';
    socket.data.playerId = null;
  }

  // --------------------------------------------------------------------------- handlers

  io.on('connection', (socket: GameSocket) => {
    socket.data.role = 'anonymous';
    socket.data.playerId = null;
    logger.debug({ event: 'socket.connected', socketId: socket.id }, 'socket connected');

    /** Registers a handler with rate limiting, payload validation and a guaranteed reply. */
    function handle<E extends ClientEvent>(
      event: E,
      handler: (payload: Payload<E>) => AckReplies[E] | AckFailure,
    ): void {
      const listener = (raw: unknown, ack: unknown) => {
        const reply = typeof ack === 'function' ? (ack as (r: unknown) => void) : () => {};
        if (!eventLimiter.take(socket.id)) return reply(failure('rate_limited'));
        const parsed = ClientPayloads[event].safeParse(raw);
        if (!parsed.success) {
          logger.warn(
            { event: 'socket.bad_request', socketId: socket.id, name: event },
            'bad payload',
          );
          return reply(failure('bad_request'));
        }
        try {
          reply(handler(parsed.data as Payload<E>));
        } catch (err) {
          logger.error({ event: 'socket.error', name: event, err }, 'handler failed');
          reply(failure('server_error', 'Something went wrong on our side.'));
        }
      };
      (socket as unknown as { on: (name: string, fn: typeof listener) => void }).on(
        event,
        listener,
      );
    }

    const requireHost = <T>(fn: () => T): T | AckFailure =>
      socket.data.role === 'host' ? fn() : failure('unauthorized');

    const fromEngine = (result: ReturnType<GameRuntime['dispatch']>) =>
      result.ok
        ? { ok: true as const }
        : failure(result.error, result.message ?? PLAYER_MESSAGES[result.error]);

    handle('clock:ping', ({ t0 }) => ({ t0, serverNow: now() }));

    handle('player:join', ({ nickname }) => {
      if (socket.data.role !== 'anonymous')
        return failure('not_allowed', 'You have already joined.');
      if (!joinLimiter.take(socket.id)) return failure('rate_limited');
      const playerId = randomUUID();
      const result = runtime.dispatch({ type: 'join', playerId, nickname });
      if (!result.ok) return failure(result.error, result.message ?? PLAYER_MESSAGES[result.error]);
      bindPlayer(socket, playerId);
      sync(socket);
      return { ok: true, playerId };
    });

    handle('player:rejoin', ({ playerId }) => {
      if (socket.data.role === 'host') return failure('not_allowed');
      if (!runtime.state.players.some((p) => p.id === playerId)) {
        logger.info({ event: 'player.rejoin_unknown', socketId: socket.id }, 'unknown player id');
        return failure('unknown', 'Your seat is gone (the game was reset). Please join again.');
      }
      bindPlayer(socket, playerId);
      runtime.dispatch({ type: 'connect', playerId });
      logger.info({ event: 'player.reconnected', playerId }, 'player reconnected');
      sync(socket);
      return { ok: true };
    });

    handle('player:answer', ({ questionId, optionId }) => {
      const { playerId } = socket.data;
      if (!playerId) return failure('not_joined');
      return fromEngine(runtime.dispatch({ type: 'answer', playerId, questionId, optionId }));
    });

    function becomeHost(): void {
      if (socket.data.playerId) {
        const playerId = socket.data.playerId;
        unbindPlayer(socket);
        runtime.dispatch({ type: 'disconnect', playerId });
      }
      socket.data.role = 'host';
      void socket.join(HOST_ROOM);
      sync(socket);
    }

    handle('host:auth', ({ password }) => {
      if (!authLimiter.take(socket.id) || !authGlobalLimiter.take('all')) {
        logger.warn(
          { event: 'host.auth_rate_limited', socketId: socket.id },
          'host auth rate limited',
        );
        return failure('rate_limited', 'Too many tries. Wait a minute.');
      }
      if (!hostAuth.checkPassword(password)) {
        logger.warn({ event: 'host.auth_failed', socketId: socket.id }, 'wrong host password');
        return failure('wrong', 'Wrong password.');
      }
      logger.info({ event: 'host.auth', socketId: socket.id }, 'host signed in');
      becomeHost();
      return { ok: true, hostToken: hostAuth.issueToken() };
    });

    handle('host:resume', ({ hostToken }) => {
      if (!hostAuth.isValidToken(hostToken)) return failure('unknown_token');
      logger.info({ event: 'host.resume', socketId: socket.id }, 'host resumed');
      becomeHost();
      return { ok: true };
    });

    handle('host:next', () => requireHost(() => fromEngine(runtime.dispatch({ type: 'next' }))));

    handle('host:pause', ({ paused }) =>
      requireHost(() => fromEngine(runtime.dispatch({ type: paused ? 'pause' : 'resume' }))),
    );

    handle('host:restart', () =>
      requireHost(() => fromEngine(runtime.dispatch({ type: 'restart' }))),
    );

    handle('host:kick', ({ playerId }) =>
      requireHost(() => {
        if (!runtime.state.players.some((p) => p.id === playerId)) return failure('unknown_player');
        const target = playerSockets.get(playerId);
        if (target) {
          unbindPlayer(target);
          target.emit('player:removed', { reason: 'kicked' });
        }
        return fromEngine(runtime.dispatch({ type: 'kick', playerId }));
      }),
    );

    handle('host:results', () =>
      requireHost(() => ({ ok: true as const, results: buildResults(runtime.state, quiz, now()) })),
    );

    socket.on('disconnect', (reason) => {
      eventLimiter.forget(socket.id);
      joinLimiter.forget(socket.id);
      authLimiter.forget(socket.id); // ids are never reused; the global limit still applies
      const { playerId, role } = socket.data;
      if (playerId && playerSockets.get(playerId) === socket) {
        playerSockets.delete(playerId);
        runtime.dispatch({ type: 'disconnect', playerId });
        logger.info({ event: 'player.disconnected', playerId, reason }, 'player disconnected');
      } else if (role === 'host') {
        logger.info({ event: 'host.disconnected', reason }, 'host disconnected');
      }
    });

    sync(socket);
  });
}
