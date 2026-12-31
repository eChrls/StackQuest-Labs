import { z } from 'zod';

const Env = z.object({
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.string().min(1),
  MAIL_URL: z.url().default('http://127.0.0.1:4010'),
  SUPPLIER_URL: z.url().default('http://127.0.0.1:4010/supplier'),
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
});

export type Config = z.infer<typeof Env>;

export const loadConfig = (env: NodeJS.ProcessEnv = process.env): Config => Env.parse(env);
