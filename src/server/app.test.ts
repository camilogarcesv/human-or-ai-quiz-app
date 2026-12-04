import { afterEach, describe, expect, it } from 'vitest';
import { io as connect } from 'socket.io-client';
import { startServer, type RunningServer } from './app.ts';
import { loadConfig } from './config.ts';
import { logger } from './logger.ts';

let server: RunningServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function start(): Promise<RunningServer> {
  const config = { ...loadConfig({ HOST_PASSWORD: 'pw', NODE_ENV: 'production' }), port: 0 };
  server = await startServer(
    { config, logger, getHealth: () => ({ status: 'ok', players: 2, phase: 'LOBBY' }) },
    0,
  );
  return server;
}

describe('HTTP server', () => {
  it('GET /health returns 200 with status, players and phase', async () => {
    const { url } = await start();
    const res = await fetch(`${url}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', players: 2, phase: 'LOBBY' });
  });

  it('serves content images but never quiz.json', async () => {
    const { url } = await start();
    expect((await fetch(`${url}/content/images/photo-1.webp`)).status).toBe(200);
    expect((await fetch(`${url}/content/quiz.json`)).status).toBe(404);
    expect((await fetch(`${url}/content/images/../quiz.json`)).status).toBe(404);
  });

  it('accepts Socket.IO connections on the same port', async () => {
    const { url } = await start();
    const socket = connect(url, { transports: ['websocket'] });
    await new Promise<void>((resolve, reject) => {
      socket.on('connect', resolve);
      socket.on('connect_error', reject);
    });
    socket.close();
  });
});
