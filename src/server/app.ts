import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import express from 'express';
import { Server as IoServer } from 'socket.io';
import type { Config } from './config.ts';
import type { Logger } from './logger.ts';

export interface Health {
  status: 'ok';
  players: number;
  phase: string;
}

export interface AppDeps {
  config: Config;
  logger: Logger;
  /** Snapshot for GET /health. */
  getHealth: () => Health;
  /** Attaches the game's socket handlers. */
  attachSockets?: (io: IoServer) => void;
}

export interface RunningServer {
  httpServer: HttpServer;
  io: IoServer;
  url: string;
  close: () => Promise<void>;
}

/** Client routes that must return the single-page app. */
const SPA_ROUTES = ['/', '/host'];

/**
 * One HTTP server serves everything on one port and origin:
 * /health, /content/images/*, the Socket.IO endpoint, and the React client
 * (Vite middleware in development, the built files in production).
 */
export async function startServer(deps: AppDeps, port = deps.config.port): Promise<RunningServer> {
  const { config, logger } = deps;
  const app = express();
  app.disable('x-powered-by');
  const httpServer = createServer(app);

  const io = new IoServer(httpServer, {
    serveClient: false,
    maxHttpBufferSize: 16 * 1024,
    // In dev, Vite's HMR WebSocket shares this server: don't kill upgrades Socket.IO doesn't own.
    destroyUpgrade: config.isProduction,
  });
  deps.attachSockets?.(io);

  app.get('/health', (_req, res) => {
    res.set('Cache-Control', 'no-store').json(deps.getHealth());
  });

  // Only images are public. quiz.json (which holds the answers) is never served.
  app.use(
    '/content/images',
    express.static(path.join(config.contentDir, 'images'), { fallthrough: false, maxAge: '1h' }),
  );

  let closeVite: (() => Promise<void>) | undefined;
  if (config.isProduction) {
    app.use(
      '/assets',
      express.static(path.join(config.clientDistDir, 'assets'), { immutable: true, maxAge: '1y' }),
    );
    app.use(express.static(config.clientDistDir, { index: false }));
    app.get(SPA_ROUTES, (_req, res) => {
      res.set('Cache-Control', 'no-cache').sendFile(path.join(config.clientDistDir, 'index.html'));
    });
  } else {
    const { createServer: createVite } = await import('vite');
    const vite = await createVite({
      configFile: path.join(config.rootDir, 'vite.config.ts'),
      server: { middlewareMode: true, ws: { server: httpServer } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    closeVite = () => vite.close();
  }

  app.use((_req, res) => {
    res.status(404).type('text/plain').send('Not found');
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, () => resolve());
  });
  const { port: actualPort } = httpServer.address() as AddressInfo;
  const url = `http://localhost:${actualPort}`;
  logger.info(
    { event: 'server.listening', url, production: config.isProduction },
    'server listening',
  );

  return {
    httpServer,
    io,
    url,
    close: async () => {
      await closeVite?.();
      // io.close() disconnects every socket and closes the HTTP server. Idle keep-alive
      // connections would otherwise hold the close open until they time out.
      await new Promise<void>((resolve) => {
        io.close(() => resolve());
        httpServer.closeAllConnections();
      });
    },
  };
}
