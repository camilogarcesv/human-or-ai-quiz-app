import { pino } from 'pino';

const pretty = process.env.NODE_ENV !== 'production' && process.env.LOG_FORMAT !== 'json';

/** Structured JSON logs in production; readable lines in development. */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
  base: undefined,
  ...(pretty && {
    transport: {
      target: 'pino-pretty',
      options: { translateTime: 'HH:MM:ss.l', ignore: 'pid,hostname' },
    },
  }),
});

export type Logger = typeof logger;
