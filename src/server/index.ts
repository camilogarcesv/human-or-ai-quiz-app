import { existsSync } from 'node:fs';
import { startServer } from './app.ts';
import { loadConfig } from './config.ts';
import { ContentError, loadContent } from './content.ts';
import { logger } from './logger.ts';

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

  const server = await startServer({
    config,
    logger,
    getHealth: () => ({ status: 'ok', players: 0, phase: 'LOBBY' }),
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ event: 'server.shutdown', signal }, 'shutting down');
    const force = setTimeout(() => process.exit(1), 5000);
    force.unref();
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
