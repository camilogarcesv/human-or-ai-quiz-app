import path from 'node:path';
import { z } from 'zod';

const EnvSchema = z.object({
  HOST_PASSWORD: z
    .string({ error: 'HOST_PASSWORD is required (see .env.example)' })
    .min(1, 'HOST_PASSWORD is required (see .env.example)'),
  PUBLIC_URL: z
    .union([
      z.literal(''),
      z.url({ protocol: /^https?$/, error: 'PUBLIC_URL must be an http(s) URL' }),
    ])
    .optional()
    .transform((v) => (v ? v.replace(/\/+$/, '') : undefined)),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.string().optional(),
});

export interface Config {
  hostPassword: string;
  publicUrl: string | undefined;
  port: number;
  isProduction: boolean;
  rootDir: string;
  contentDir: string;
  resultsDir: string;
  clientDistDir: string;
}

/** Validates environment variables. Throws a readable Error when something is missing. */
export function loadConfig(env: NodeJS.ProcessEnv, rootDir = process.cwd()): Config {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(
      `Invalid environment:\n  - ${parsed.error.issues.map((i) => i.message).join('\n  - ')}`,
    );
  }
  const e = parsed.data;
  return {
    hostPassword: e.HOST_PASSWORD,
    publicUrl: e.PUBLIC_URL,
    port: e.PORT,
    isProduction: e.NODE_ENV === 'production',
    rootDir,
    contentDir: path.join(rootDir, 'content'),
    resultsDir: path.join(rootDir, 'results'),
    clientDistDir: path.join(rootDir, 'dist', 'client'),
  };
}
