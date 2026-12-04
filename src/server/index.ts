import { existsSync } from 'node:fs';
import { startServer } from './app.ts';
import { loadConfig } from './config.ts';
import { ContentError, loadContent } from './content.ts';
import { logger } from './logger.ts';
import { buildResults, writeResults } from './game/results.ts';
import { HostAuth } from './realtime/host-auth.ts';
import { GameRuntime } from './realtime/runtime.ts';
import { attachGame } from './realtime/socket.ts';

async function main(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');

  const config = loadConfig(process.env);
  const { quiz, images } = await loadContent(config.contentDir);
  for (const { image, bytes } of images.oversized) {
    logger.warn(
      { event: 'content.image_oversized', image, kb: Math.round(bytes / 1024) },
      'large image',
    );
  }
  const questionCount = quiz.rounds.reduce((n, r) => n + r.questions.length, 0);
  logger.info(
    { event: 'content.loaded', rounds: quiz.rounds.length, questions: questionCount },
    'content loaded',
  );

  const game = new GameRuntime(quiz, logger);

  // Save the results as soon as the final screen is reached (they can also be downloaded there).
  game.subscribe(({ previous, state }) => {
    if (previous.phase === 'FINAL' || state.phase !== 'FINAL') return;
    writeResults(config.resultsDir, buildResults(state, quiz, Date.now())).then(
      (file) => logger.info({ event: 'results.saved', file }, 'results saved'),
      (err: unknown) =>
        logger.error({ event: 'results.save_failed', err }, 'could not save results'),
    );
  });

  const hostAuth = new HostAuth(config.hostPassword);
  const server = await startServer({
    config,
    logger,
    attachSockets: (io) =>
      attachGame(io, { runtime: game, hostAuth, logger, joinUrl: config.publicUrl ?? null }),
    getHealth: () => ({
      status: 'ok',
      players: game.state.players.length,
      phase: game.state.phase,
    }),
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ event: 'server.shutdown', signal }, 'shutting down');
    const force = setTimeout(() => process.exit(1), 5000);
    force.unref();
    game.dispose();
    server.close().then(
      () => process.exit(0),
      () => process.exit(1),
    );
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err: unknown) => {
  // Fail fast with a readable message for config/content mistakes.
  const message = err instanceof ContentError || err instanceof Error ? err.message : String(err);
  console.error(`\nCannot start: ${message}\n`);
  process.exit(1);
});
