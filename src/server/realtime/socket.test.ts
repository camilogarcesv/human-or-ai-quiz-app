import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startServer, type RunningServer } from '../app.ts';
import { loadConfig } from '../config.ts';
import { testQuiz } from '../game/test-fixtures.ts';
import { logger } from '../logger.ts';
import { HostAuth } from './host-auth.ts';
import { GameRuntime } from './runtime.ts';
import { attachGame } from './socket.ts';
import { TestClient } from './test-client.ts';

const PASSWORD = 'test-password';

let server: RunningServer;
let runtime: GameRuntime;
let clients: TestClient[];

beforeEach(async () => {
  runtime = new GameRuntime(testQuiz(), logger);
  const config = loadConfig({ HOST_PASSWORD: PASSWORD, NODE_ENV: 'production' });
  server = await startServer(
    {
      config,
      logger,
      getHealth: () => ({ status: 'ok', players: 0, phase: runtime.state.phase }),
      attachSockets: (io) =>
        attachGame(io, { runtime, hostAuth: new HostAuth(PASSWORD), logger, joinUrl: null }),
    },
    0,
  );
  clients = [];
});

afterEach(async () => {
  clients.forEach((c) => c.close());
  runtime.dispose();
  await server.close();
});

async function client(): Promise<TestClient> {
  const c = new TestClient(server.url);
  clients.push(c);
  await c.until((x) => x.socket.connected && x.view !== null);
  return c;
}

async function player(nickname: string): Promise<TestClient & { playerId: string }> {
  const c = await client();
  const ack = await c.emit('player:join', { nickname });
  expect(ack).toMatchObject({ ok: true });
  await c.until((x) => x.player.me?.nickname === nickname);
  return Object.assign(c, { playerId: ack.playerId as string });
}

async function host(): Promise<TestClient> {
  const c = await client();
  expect(await c.emit('host:auth', { password: PASSWORD })).toMatchObject({ ok: true });
  await c.until((x) => x.view?.role === 'host');
  return c;
}

/** Host moves from LOBBY to the first question. */
async function startFirstQuestion(h: TestClient): Promise<void> {
  expect(await h.emit('host:next', {})).toEqual({ ok: true });
  expect(await h.emit('host:next', {})).toEqual({ ok: true });
  await h.until((x) => x.host.phase === 'QUESTION');
}

describe('joining', () => {
  it('sends a lobby snapshot on connect, then "me" after joining', async () => {
    const c = await client();
    expect(c.player).toMatchObject({ phase: 'LOBBY', me: null, quizTitle: 'Test quiz' });
    const ack = await c.emit('player:join', { nickname: '  Ana ' });
    expect(ack).toEqual({ ok: true, playerId: expect.stringMatching(/^[0-9a-f-]{36}$/) });
    await c.until((x) => x.player.me?.nickname === 'Ana');
  });

  it('rejects a nickname that is taken (case-insensitive) with a friendly message', async () => {
    await player('Ana');
    const c = await client();
    expect(await c.emit('player:join', { nickname: 'ANA' })).toEqual({
      ok: false,
      error: 'nickname_taken',
      message: 'That nickname is taken. Try another one.',
    });
  });

  it('tells other phones how many players have joined', async () => {
    const a = await player('Ana');
    await player('Bob');
    await a.until((x) => x.playerCount === 2);
  });

  it('rejects malformed payloads without crashing', async () => {
    const c = await client();
    expect(await c.emit('player:join', { nickname: 42 } as never)).toMatchObject({
      error: 'bad_request',
    });
    expect(await c.emit('player:rejoin', { playerId: 'not-a-uuid' })).toMatchObject({
      error: 'bad_request',
    });
    c.socket.emit('player:answer', 'garbage' as never, undefined as never); // no ack function at all
    expect(await c.emit('clock:ping', { t0: 1 })).toMatchObject({
      t0: 1,
      serverNow: expect.any(Number),
    });
  });

  it('rate-limits join attempts per socket', async () => {
    const c = await client();
    const replies = [];
    for (let i = 0; i < 6; i++) replies.push(await c.emit('player:join', { nickname: '' }));
    expect(replies.at(-1)).toMatchObject({ error: 'rate_limited' });
  });
});

describe('host', () => {
  it('needs the right password; other sockets cannot run host commands', async () => {
    const c = await client();
    expect(await c.emit('host:next', {})).toMatchObject({ ok: false, error: 'unauthorized' });
    expect(await c.emit('host:auth', { password: 'nope' })).toMatchObject({
      ok: false,
      error: 'wrong',
    });
    const ok = await c.emit('host:auth', { password: PASSWORD });
    expect(ok).toEqual({ ok: true, hostToken: expect.any(String) });
    await c.until((x) => x.host.phase === 'LOBBY');
  });

  it('resumes with the token after a page refresh', async () => {
    const first = await client();
    const { hostToken } = (await first.emit('host:auth', { password: PASSWORD })) as {
      hostToken: string;
    };
    first.close();
    const second = await client();
    expect(await second.emit('host:resume', { hostToken: 'forged' })).toMatchObject({ ok: false });
    expect(await second.emit('host:resume', { hostToken })).toEqual({ ok: true });
    await second.until((x) => x.view?.role === 'host');
  });
});

describe('playing', () => {
  it('runs a question: no spoilers while open, locked answer, auto reveal, result', async () => {
    const h = await host();
    const ana = await player('Ana');
    const bob = await player('Bob');
    await startFirstQuestion(h);
    await ana.until((x) => x.player.phase === 'QUESTION');
    expect(JSON.stringify(ana.view)).not.toMatch(/correct(OptionId)?"/);

    expect(await ana.emit('player:answer', { questionId: 'q1', optionId: 'ai' })).toEqual({
      ok: true,
    });
    await ana.until((x) => x.player.question?.myAnswer === 'ai');
    await h.until((x) => x.host.question?.answered === 1);
    expect(await ana.emit('player:answer', { questionId: 'q1', optionId: 'human' })).toMatchObject({
      error: 'duplicate',
      message: 'Your answer is already locked.',
    });

    await bob.emit('player:answer', { questionId: 'q1', optionId: 'human' });
    await ana.until((x) => x.player.phase === 'REVEAL');
    expect(ana.player.result).toMatchObject({ correct: true, correctOptionId: 'ai' });
    expect(ana.player.result!.points).toBeGreaterThan(900);
    expect(ana.player.me).toMatchObject({ position: 1 });
    await bob.until((x) => x.player.result?.correct === false);
    expect(bob.player.me).toMatchObject({ score: 0, position: 2 });
    await h.until((x) => x.host.reveal?.votes.ai === 1);
  });

  it('rejects answers outside a question', async () => {
    const ana = await player('Ana');
    expect(await ana.emit('player:answer', { questionId: 'q1', optionId: 'ai' })).toMatchObject({
      error: 'not_open',
    });
  });

  it('pauses and resumes the timer on every phone', async () => {
    const h = await host();
    const ana = await player('Ana');
    await startFirstQuestion(h);
    await h.emit('host:pause', { paused: true });
    await ana.until((x) => x.timer?.paused === true && x.timer.endsAt === null);
    expect(await ana.emit('player:answer', { questionId: 'q1', optionId: 'ai' })).toMatchObject({
      error: 'paused',
    });
    await h.emit('host:pause', { paused: false });
    await ana.until((x) => x.timer?.paused === false && x.timer.endsAt !== null);
  });
});

describe('reconnecting', () => {
  it('gets the same seat, nickname and score back with the playerId', async () => {
    const h = await host();
    const ana = await player('Ana');
    await player('Bob');
    await startFirstQuestion(h);
    await ana.emit('player:answer', { questionId: 'q1', optionId: 'ai' });

    ana.close(); // phone locks
    await h.until((x) => x.host.players.find((p) => p.nickname === 'Ana')?.connected === false);
    // Bob was the last connected player who had not answered... he still has to answer.
    const again = await client();
    expect(await again.emit('player:rejoin', { playerId: ana.playerId })).toEqual({ ok: true });
    await again.until(
      (x) => x.player.me?.nickname === 'Ana' && x.player.question?.myAnswer === 'ai',
    );
    await h.until((x) => x.host.players.every((p) => p.connected));
  });

  it('answers "unknown" for a playerId the server does not know (e.g. after a restart)', async () => {
    const c = await client();
    expect(await c.emit('player:rejoin', { playerId: crypto.randomUUID() })).toMatchObject({
      ok: false,
      error: 'unknown',
    });
  });

  it('keeps one socket per player: the older tab is told it was replaced', async () => {
    const ana = await player('Ana');
    const tab = await client();
    await tab.emit('player:rejoin', { playerId: ana.playerId });
    await ana.until((x) => x.removed === 'replaced');
    // The old tab no longer acts for Ana.
    expect(await ana.emit('player:answer', { questionId: 'q1', optionId: 'ai' })).toMatchObject({
      error: 'not_joined',
    });
  });

  it('switching a socket to another seat releases the first one', async () => {
    const h = await host();
    const ana = await player('Ana');
    const bob = await player('Bob');
    bob.close();
    await h.until((x) => x.host.players.find((p) => p.nickname === 'Bob')?.connected === false);
    expect(await ana.emit('player:rejoin', { playerId: bob.playerId })).toEqual({ ok: true });
    await h.until(
      (x) =>
        x.host.players.find((p) => p.nickname === 'Ana')?.connected === false &&
        x.host.players.find((p) => p.nickname === 'Bob')?.connected === true,
    );
    // Closing the socket now disconnects Bob, not a stale Ana.
    ana.close();
    await h.until((x) => x.host.players.every((p) => !p.connected));
  });
});

describe('kick and restart', () => {
  it('kicks a player: their phone is told, their seat is gone, they can join again', async () => {
    const h = await host();
    const ana = await player('Ana');
    expect(await h.emit('host:kick', { playerId: ana.playerId })).toEqual({ ok: true });
    await ana.until((x) => x.removed === 'kicked' && x.player.me === null);
    await h.until((x) => x.host.players.length === 0);
    expect(await ana.emit('player:rejoin', { playerId: ana.playerId })).toMatchObject({
      error: 'unknown',
    });
    expect(await ana.emit('player:join', { nickname: 'Ana' })).toMatchObject({ ok: true });
  });

  it('restart sends everyone back to the lobby with the same players', async () => {
    const h = await host();
    const ana = await player('Ana');
    await startFirstQuestion(h);
    await h.emit('host:restart', {});
    await ana.until((x) => x.player.phase === 'LOBBY' && x.player.me?.nickname === 'Ana');
  });
});

describe('results', () => {
  it('lets the host download results without player ids', async () => {
    const h = await host();
    const ana = await player('Ana');
    await startFirstQuestion(h);
    await ana.emit('player:answer', { questionId: 'q1', optionId: 'ai' });
    await h.until((x) => x.host.phase === 'REVEAL');
    const reply = await h.emit('host:results', {});
    expect(reply).toMatchObject({
      ok: true,
      results: { finished: false, ranking: [{ nickname: 'Ana' }] },
    });
    expect(JSON.stringify(reply)).not.toContain(ana.playerId);
    expect(await ana.emit('host:results', {})).toMatchObject({ error: 'unauthorized' });
  });
});
