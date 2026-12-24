import { z } from "zod";
import type { RedisOptions } from "ioredis";

const int = (value: number, limit: number) => z.coerce.number().int().min(1).max(limit).default(value);
const schema = z.object({
  REDIS_HOST: z.string().min(1).default("redis"),
  REDIS_PORT: int(6379, 65535),
  REDIS_PASSWORD: z.string().min(32).refine(s => !s.startsWith("replace-")),
  REDIS_DB: z.coerce.number().int().min(0).max(15).default(0),
  PHOTO_QUEUE_NAME: z.string().regex(/^[\w-]{1,64}$/).default("eventlens-photos"),
  WORKER_CONCURRENCY: int(2, 4),
  GLOBAL_CONCURRENCY: int(4, 16),
  MAX_JOB_ATTEMPTS: int(4, 10),
  JOB_BACKOFF_DELAY_MS: int(2000, 60000),
  MAX_PENDING_PHOTOS: int(500, 10000),
  QUEUE_RETENTION_HOURS: int(24, 168),
  SHUTDOWN_TIMEOUT_MS: int(30000, 120000),
});

export function redisConfig(env: NodeJS.ProcessEnv) {
  const parsed = schema.safeParse(env);
  if (!parsed.success) throw new Error("Invalid queue configuration. Run npm run setup.");
  return parsed.data;
}
export type QueueConfig = ReturnType<typeof redisConfig>;

export function connection(c: QueueConfig, worker = false) {
  return {
    host: c.REDIS_HOST, port: c.REDIS_PORT, password: c.REDIS_PASSWORD, db: c.REDIS_DB,
    connectTimeout: 1500, retryStrategy: n => Math.min(n * 250, 5000),
    ...(worker ? { maxRetriesPerRequest: null } :
      { maxRetriesPerRequest: 1, commandTimeout: 2000, enableOfflineQueue: false }),
  } satisfies RedisOptions;
}

export function log(event: string, fields: Record<string, number | string> = {}) {
  console.info(JSON.stringify({ at: new Date().toISOString(), event, ...fields }));
}
