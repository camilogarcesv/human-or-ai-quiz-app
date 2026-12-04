/**
 * Load and consistency test: plays a whole game with bot players and a bot host, then checks
 * that the server's scores and ranking match what the bots did.
 *
 *   npm run bots -- --count 10                   # starts its own in-process server
 *   npm run bots -- --url http://localhost:3000  # plays against a running server (HOST_PASSWORD needed)
 *
 * Options: --count N (1-30, default 10), --seed N, --drop-rate 0-1 (default 0.3),
 * --skip-rate 0-1 (default 0.05), --url, --password (or HOST_PASSWORD / .env).
 * With --url the game must be an empty lobby: the checks assume only bots are playing.
 * Exits with 1 if any check fails.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pino } from 'pino';
import { io, type Socket } from 'socket.io-client';
import type { Quiz } from '../src/shared/content-schema.ts';
import type {
  ClientToServerEvents,
  HostView,
  PlayerView,
  ServerToClientEvents,
} from '../src/shared/protocol.ts';
import { startServer } from '../src/server/app.ts';
import { loadConfig } from '../src/server/config.ts';
import { loadQuiz } from '../src/server/content.ts';
import type { GameResults } from '../src/server/game/results.ts';
import { MAX_PLAYERS } from '../src/server/game/types.ts';
import { HostAuth } from '../src/server/realtime/host-auth.ts';
import { GameRuntime } from '../src/server/realtime/runtime.ts';
import { attachGame } from '../src/server/realtime/socket.ts';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type Reply = { ok: boolean; error?: string; [key: string]: unknown };

const ROOT = path.resolve(import.meta.dirname, '..');
const ACK_TIMEOUT_MS = 3000;
const GAME_TIMEOUT_MS = 6 * 60_000;

// ----------------------------------------------------------------------------- options

const { values: args } = parseArgs({
  options: {
    count: { type: 'string', default: '10' },
    seed: { type: 'string' },
    'drop-rate': { type: 'string', default: '0.3' },
    'skip-rate': { type: 'string', default: '0.05' },
    url: { type: 'string' },
    password: { type: 'string' },
  },
});

const count = Number(args.count);
if (!Number.isInteger(count) || count < 1 || count > MAX_PLAYERS) {
  fail(`--count must be a whole number from 1 to ${MAX_PLAYERS}`);
}
const dropRate = Number(args['drop-rate']);
const skipRate = Number(args['skip-rate']);
if (!(dropRate >= 0 && dropRate <= 1) || !(skipRate >= 0 && skipRate <= 1)) {
  fail('--drop-rate and --skip-rate must be between 0 and 1');
}
const seed = args.seed === undefined ? Math.floor(Math.random() * 2 ** 31) : Number(args.seed);

function fail(message: string): never {
  console.error(`bots: ${message}`);
  process.exit(1);
}

// ----------------------------------------------------------------------------- helpers

/** Small seeded PRNG (mulberry32), so a failing run can be replayed with --seed. */
function prng(s: number): () => number {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = prng(seed);
const between = (min: number, max: number) => min + random() * (max - min);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function emit(socket: ClientSocket, event: string, payload: unknown): Promise<Reply> {
  const s = socket.timeout(ACK_TIMEOUT_MS) as unknown as {
    emitWithAck: (e: string, p: unknown) => Promise<Reply>;
  };
  return s.emitWithAck(event, payload);
}

/** Sends one event on a throwaway connection (for probes that must not touch a bot's seat). */
async function oneShot(url: string, event: string, payload: unknown): Promise<Reply> {
  const socket: ClientSocket = io(url, { transports: ['websocket'], forceNew: true });
  try {
    return await emit(socket, event, payload);
  } catch {
    return { ok: false, error: 'timeout' };
  } finally {
    socket.close();
  }
}

async function until(check: () => boolean, timeoutMs: number, what: string): Promise<void> {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error(`timed out waiting for ${what}`);
    await sleep(50);
  }
}

const problems: string[] = [];
const expect = (ok: boolean, message: string) => {
  if (!ok) problems.push(message);
};

// ----------------------------------------------------------------------------- bot player

type Outcome = { optionId: string; status: 'ok' | 'rejected' | 'lost'; error?: string };

/** Mixes in accents, emoji and spaces to exercise nickname handling. */
function nicknameFor(i: number): string {
  const special = ['Zoë', 'Ñandú 🤖', 'José María', '李雷'];
  return special[i] ?? `Bot ${String(i + 1).padStart(2, '0')}`;
}

class BotPlayer {
  socket!: ClientSocket;
  playerId: string | null = null;
  view: PlayerView | null = null;
  readonly outcomes = new Map<string, Outcome>();
  removed: string | null = null;
  drops = 0;
  leaks = 0;
  private attempted = new Set<string>();
  private dropping = false;

  constructor(
    readonly nickname: string,
    private readonly url: string,
    private readonly flaky: boolean,
  ) {}

  /** Opens a connection the way the phone page does: rejoin on every (re)connect. */
  connect(): void {
    const socket: ClientSocket = io(this.url, {
      transports: ['websocket'],
      forceNew: true,
      reconnectionDelay: 300,
      reconnectionDelayMax: 1000,
    });
    this.socket = socket;
    socket.on('connect', () => {
      if (this.playerId) void emit(socket, 'player:rejoin', { playerId: this.playerId });
    });
    socket.on('state:sync', (view) => {
      if (view.role !== 'player' || socket !== this.socket) return;
      this.view = view;
      this.checkNoLeak(view);
      this.onView(view);
    });
    socket.on('timer:update', (timer) => {
      if (this.view?.question) this.view.question.timer = timer;
    });
    socket.on('player:removed', ({ reason }) => {
      this.removed = reason;
    });
  }

  async join(): Promise<void> {
    await until(() => this.socket.connected, 5000, `${this.nickname} to connect`);
    const reply = await emit(this.socket, 'player:join', { nickname: this.nickname });
    if (!reply.ok) throw new Error(`${this.nickname} could not join: ${JSON.stringify(reply)}`);
    this.playerId = reply.playerId as string;
  }

  /** The answer must never reach a phone while its question is open. */
  private checkNoLeak(view: PlayerView): void {
    if (view.phase !== 'QUESTION') return;
    const json = JSON.stringify(view);
    if (view.result !== null || json.includes('correctOptionId')) this.leaks++;
  }

  private onView(view: PlayerView): void {
    const q = view.question;
    if (view.phase !== 'QUESTION' || !q || !view.round || this.attempted.has(q.id)) return;
    this.attempted.add(q.id);
    if (this.flaky && random() < 0.35) void this.drop(between(200, q.timer.durationMs * 0.6));
    if (random() < skipRate) return; // this one stays silent and lets the timer run out
    const option = view.round.options[random() < 0.55 ? 0 : 1]!;
    const delay = between(150, q.timer.durationMs * 0.6);
    setTimeout(() => void this.answer(q.id, option.id), delay);
  }

  private async answer(questionId: string, optionId: string, tries = 0): Promise<void> {
    if (!this.socket.connected) {
      // Offline at the moment of the tap: a real player would tap again once back online.
      if (tries < 20) setTimeout(() => void this.answer(questionId, optionId, tries + 1), 250);
      return;
    }
    try {
      const reply = await emit(this.socket, 'player:answer', { questionId, optionId });
      if (reply.ok || reply.error === 'duplicate') {
        // "duplicate" after a lost ack means the first try did arrive.
        if (reply.ok || this.outcomes.get(questionId)?.status === 'lost') {
          this.outcomes.set(questionId, { optionId, status: 'ok' });
        }
      } else if (reply.error === 'paused' && tries < 20) {
        setTimeout(() => void this.answer(questionId, optionId, tries + 1), 300);
      } else if (this.outcomes.get(questionId)?.status !== 'lost') {
        // (After a lost ack the first try may have counted, so the outcome stays unknown.)
        this.outcomes.set(questionId, { optionId, status: 'rejected', error: reply.error });
      }
    } catch {
      // No ack (dropped mid-flight): it may or may not have been recorded. Try once more.
      this.outcomes.set(questionId, { optionId, status: 'lost' });
      if (tries < 20) setTimeout(() => void this.answer(questionId, optionId, tries + 1), 250);
    }
  }

  /** Simulates a lost connection: either a network drop (auto-reconnect) or a page reload. */
  private async drop(afterMs: number): Promise<void> {
    await sleep(afterMs);
    if (this.dropping) return;
    this.dropping = true;
    this.drops++;
    if (random() < 0.5) {
      this.socket.io.engine.close(); // network blip: Socket.IO reconnects by itself
    } else {
      this.socket.close(); // reload: a brand-new connection takes the seat back
      await sleep(between(300, 2500));
      this.connect();
    }
    this.dropping = false;
  }

  close(): void {
    this.socket.close();
  }
}

// ----------------------------------------------------------------------------- server

async function localServer(): Promise<{
  url: string;
  password: string;
  stop: () => Promise<void>;
}> {
  const password = `bots-${seed}-${Math.random().toString(36).slice(2)}`;
  const config = {
    ...loadConfig({ HOST_PASSWORD: password, NODE_ENV: 'production' }, ROOT),
    port: 0,
  };
  const logger = pino({ level: process.env.LOG_LEVEL ?? 'error' });
  const quiz = await loadQuiz(config.contentDir);
  const runtime = new GameRuntime(quiz, logger);
  const hostAuth = new HostAuth(password);
  const server = await startServer({
    config,
    logger,
    attachSockets: (ioServer) => attachGame(ioServer, { runtime, hostAuth, logger, joinUrl: null }),
    getHealth: () => ({
      status: 'ok',
      players: runtime.state.players.length,
      phase: runtime.state.phase,
    }),
  });
  return {
    url: server.url,
    password,
    stop: async () => {
      runtime.dispose();
      await server.close();
    },
  };
}

async function health(url: string): Promise<{ status: string; players: number; phase: string }> {
  const res = await fetch(`${url}/health`);
  return (await res.json()) as { status: string; players: number; phase: string };
}

// ----------------------------------------------------------------------------- checks

function questionInfo(quiz: Quiz) {
  const info = new Map<string, { correct: string; durationMs: number }>();
  for (const round of quiz.rounds) {
    for (const q of round.questions) {
      info.set(q.id, {
        correct: q.correct,
        durationMs: (q.timeSeconds ?? quiz.defaultTimeSeconds) * 1000,
      });
    }
  }
  return info;
}

/** Recomputes every score from the raw answers and compares with the server's numbers. */
function checkResults(results: GameResults, bots: BotPlayer[], quiz: Quiz): void {
  const questions = questionInfo(quiz);
  expect(results.finished, 'results are not marked finished');
  expect(
    results.ranking.length === bots.length,
    `ranking has ${results.ranking.length} players, expected ${bots.length}`,
  );

  // Every recorded answer is scored by the Kahoot formula, independently re-implemented here.
  const totals = new Map<string, { score: number; correct: number; correctMs: number }>();
  for (const a of results.answers) {
    const q = questions.get(a.questionId);
    if (!q) {
      problems.push(`answer for unknown question ${a.questionId}`);
      continue;
    }
    const correct = a.optionId === q.correct;
    expect(a.correct === correct, `${a.nickname}/${a.questionId}: "correct" flag is wrong`);
    expect(
      a.responseMs >= 0 && a.responseMs <= q.durationMs,
      `${a.nickname}/${a.questionId}: response time ${a.responseMs} ms is outside the timer`,
    );
    const points = correct ? Math.round((1 - a.responseMs / q.durationMs / 2) * 1000) : 0;
    expect(
      a.points === points,
      `${a.nickname}/${a.questionId}: ${a.points} points, expected ${points}`,
    );
    const t = totals.get(a.nickname) ?? { score: 0, correct: 0, correctMs: 0 };
    t.score += points;
    if (correct) {
      t.correct++;
      t.correctMs += a.responseMs;
    }
    totals.set(a.nickname, t);
  }

  // Totals, then positions: score, correct answers, total correct response time; ties share.
  const expected = bots
    .map((b) => ({
      nickname: b.nickname,
      ...(totals.get(b.nickname) ?? { score: 0, correct: 0, correctMs: 0 }),
    }))
    .sort((a, b) => b.score - a.score || b.correct - a.correct || a.correctMs - b.correctMs);
  const positions = new Map<string, number>();
  expected.forEach((row, i) => {
    const prev = expected[i - 1];
    const tied =
      prev &&
      prev.score === row.score &&
      prev.correct === row.correct &&
      prev.correctMs === row.correctMs;
    positions.set(row.nickname, tied ? positions.get(prev.nickname)! : i + 1);
  });
  for (const row of results.ranking) {
    const t = totals.get(row.nickname) ?? { score: 0, correct: 0, correctMs: 0 };
    expect(row.score === t.score, `${row.nickname}: score ${row.score}, recomputed ${t.score}`);
    expect(
      row.correctCount === t.correct,
      `${row.nickname}: ${row.correctCount} correct, recomputed ${t.correct}`,
    );
    expect(
      row.position === positions.get(row.nickname),
      `${row.nickname}: position ${row.position}, expected ${positions.get(row.nickname)}`,
    );
  }

  // What each bot knows about its own answers matches the server's record.
  for (const bot of bots) {
    const recorded = new Map(
      results.answers.filter((a) => a.nickname === bot.nickname).map((a) => [a.questionId, a]),
    );
    for (const [questionId, outcome] of bot.outcomes) {
      const server = recorded.get(questionId);
      if (outcome.status === 'ok') {
        expect(
          server?.optionId === outcome.optionId,
          `${bot.nickname}/${questionId}: accepted answer missing or different on the server`,
        );
      } else if (outcome.status === 'rejected') {
        expect(
          !server,
          `${bot.nickname}/${questionId}: rejected answer (${outcome.error}) was recorded`,
        );
      }
    }
    for (const questionId of recorded.keys()) {
      expect(
        bot.outcomes.has(questionId),
        `${bot.nickname}/${questionId}: server has an answer the bot never sent`,
      );
    }

    // The phone's final card agrees with the ranking.
    const row = results.ranking.find((r) => r.nickname === bot.nickname);
    const final = bot.view?.final;
    expect(
      !!row && !!final && final.score === row.score && final.position === row.position,
      `${bot.nickname}: final card ${JSON.stringify(final)} disagrees with ranking ${JSON.stringify(row)}`,
    );
    expect(
      final?.totalPlayers === bots.length,
      `${bot.nickname}: final card total players is wrong`,
    );
    expect(
      bot.leaks === 0,
      `${bot.nickname}: saw the answer during an open question ${bot.leaks} time(s)`,
    );
    expect(bot.removed === null, `${bot.nickname}: was removed (${bot.removed})`);
  }

  expect(
    results.stats.totalAnswers === results.answers.length,
    `stats count ${results.stats.totalAnswers} answers, results list ${results.answers.length}`,
  );
}

// ----------------------------------------------------------------------------- game

async function main(): Promise<void> {
  if (existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'));
  const quiz = await loadQuiz(path.join(ROOT, 'content'));

  let url = args.url?.replace(/\/+$/, '');
  let password = args.password ?? process.env.HOST_PASSWORD;
  let stop = async () => {};
  if (url) {
    if (!password) fail('--url needs the host password (--password or HOST_PASSWORD)');
    const h = await health(url).catch(() => fail(`no server answering at ${url}/health`));
    if (h.phase !== 'LOBBY' || h.players > 0) {
      fail(
        `the game at ${url} is not an empty lobby (${h.phase}, ${h.players} players). ` +
          'Bots only run alone: restart the server or kick the players first.',
      );
    }
    console.log(`Note: checks use the local content/quiz.json; it must match ${url}'s content.`);
  } else {
    const local = await localServer();
    url = local.url;
    password = local.password;
    stop = local.stop;
  }

  console.log(
    `bots: ${count} players at ${url}, seed ${seed}, drop rate ${dropRate}, skip rate ${skipRate}`,
  );
  const started = Date.now();

  // Host
  let host: HostView | null = null;
  const hostSocket: ClientSocket = io(url, { transports: ['websocket'], forceNew: true });
  hostSocket.on('state:sync', (view) => {
    if (view.role === 'host') host = view;
  });
  await until(() => hostSocket.connected, 5000, 'the host to connect');
  const auth = await emit(hostSocket, 'host:auth', { password });
  if (!auth.ok) fail(`host sign-in failed: ${JSON.stringify(auth)}`);
  const hostView = () => host as HostView | null;

  // Hardening probes that need no game.
  const wrongAuth = await oneShot(url, 'host:auth', { password: `${password}-wrong` });
  expect(wrongAuth.error === 'wrong', `wrong password gave ${JSON.stringify(wrongAuth)}`);

  // Players
  const bots = Array.from(
    { length: count },
    (_, i) => new BotPlayer(nicknameFor(i), url, random() < dropRate),
  );
  bots.forEach((b) => b.connect());
  await Promise.all(bots.map((b) => b.join()));
  await until(() => hostView()?.players.length === count, 5000, 'every player in the lobby');

  const probe = bots[0]!;
  const taken = await oneShot(url, 'player:join', { nickname: probe.nickname.toUpperCase() });
  expect(taken.error === 'nickname_taken', `duplicate nickname gave ${JSON.stringify(taken)}`);
  const notHost = await emit(probe.socket, 'host:next', {});
  expect(
    notHost.error === 'unauthorized',
    `player sending host:next gave ${JSON.stringify(notHost)}`,
  );
  const bad = await emit(probe.socket, 'player:answer', { questionId: 5 });
  expect(bad.error === 'bad_request', `malformed answer gave ${JSON.stringify(bad)}`);

  // Play: Next through every screen; questions close by themselves (all answered or time up).
  let questionsSeen = 0;
  let pausedOnce = false;
  while (hostView()?.phase !== 'FINAL') {
    if (Date.now() - started > GAME_TIMEOUT_MS) throw new Error('the game took too long');
    const view = hostView()!;
    if (view.phase === 'QUESTION') {
      const id = view.question!.id;
      questionsSeen++;
      const ignored = await emit(hostSocket, 'host:next', {});
      expect(
        !ignored.ok && hostView()?.question?.id === id,
        'Next during an open question was not ignored',
      );
      if (!pausedOnce && questionsSeen === 2) {
        // Pause mid-question: no answer may be charged for the paused time.
        pausedOnce = true;
        await sleep(800);
        await emit(hostSocket, 'host:pause', { paused: true });
        await sleep(1500);
        await emit(hostSocket, 'host:pause', { paused: false });
      }
      await until(() => hostView()?.phase !== 'QUESTION', 60_000, `question ${id} to close`);
      // A late answer after the close must be refused.
      const late = await emit(probe.socket, 'player:answer', {
        questionId: id,
        optionId: view.round!.options[0]!.id,
      }).catch(() => ({ ok: false, error: 'timeout' }));
      expect(!late.ok, `answer after the question closed was accepted (${id})`);
      continue;
    }
    await sleep(between(150, 500));
    const before = view.phase + (view.question?.id ?? '') + view.round?.id;
    const reply = await emit(hostSocket, 'host:next', {});
    if (!reply.ok) throw new Error(`host:next failed in ${view.phase}: ${JSON.stringify(reply)}`);
    await until(
      () => hostView()?.phase + (hostView()?.question?.id ?? '') + hostView()?.round?.id !== before,
      3000,
      `the screen after ${view.phase}`,
    );
  }

  // Let every phone settle (reconnects still in flight) and receive its final card.
  await until(
    () => bots.every((b) => b.socket.connected && b.view?.phase === 'FINAL' && b.view.final),
    15_000,
    'every phone to show its final card',
  ).catch((err: Error) => problems.push(err.message));

  const reply = await emit(hostSocket, 'host:results', {});
  if (!reply.ok) throw new Error(`host:results failed: ${JSON.stringify(reply)}`);
  const results = reply.results as GameResults;
  checkResults(results, bots, quiz);

  const h = await health(url);
  expect(
    h.status === 'ok' && h.phase === 'FINAL' && h.players === count,
    `health: ${JSON.stringify(h)}`,
  );
  const finalHost = hostView()!;
  expect(
    finalHost.players.every((p) => p.connected),
    'some players are shown as offline at the end',
  );

  // Clean up a shared server: remove the bots and go back to an empty lobby.
  if (args.url) {
    for (const bot of bots) await emit(hostSocket, 'host:kick', { playerId: bot.playerId });
    await emit(hostSocket, 'host:restart', {});
  }
  bots.forEach((b) => b.close());
  hostSocket.close();
  await stop();

  // Report
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const outcomes = bots.flatMap((b) => [...b.outcomes.values()]);
  const counted = (s: Outcome['status']) => outcomes.filter((o) => o.status === s).length;
  console.log(
    [
      `  game: ${questionsSeen} questions in ${seconds} s, ${results.answers.length} answers recorded`,
      `  answers: ${counted('ok')} accepted, ${counted('rejected')} rejected (${
        [...new Set(outcomes.filter((o) => o.error).map((o) => o.error))].join(', ') || 'none'
      }), ${counted('lost')} unconfirmed`,
      `  connections: ${bots.reduce((n, b) => n + b.drops, 0)} drops across ${bots.filter((b) => b.drops > 0).length} players, all back by the end`,
      `  top 3: ${results.ranking
        .slice(0, 3)
        .map((r) => `${r.position}. ${r.nickname} ${r.score}`)
        .join(' · ')}`,
    ].join('\n'),
  );
  if (problems.length > 0) {
    console.error(`\nFAILED: ${problems.length} problem(s) (replay with --seed ${seed})`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log('\nPASSED: scores, ranking and final cards are consistent.');
  process.exit(0);
}

main().catch((err: unknown) => {
  console.error(`\nbots: ${err instanceof Error ? err.message : String(err)} (seed ${seed})`);
  process.exit(1);
});
