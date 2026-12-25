# Redis in EventLens

Redis is an in-memory data server. BullMQ uses fast Redis operations to order jobs, reserve active work and schedule retries. MongoDB holds accounts, sessions, events and the durable record of what each photo needs. SeaweedFS holds bytes. Losing a queue entry cannot erase the MongoDB record.

The [Compose definition](../docker-compose.yml) pins Redis 8.12.2 Alpine by digest. The jobs network is internal and publishes no Redis port. Setup uses random local credentials shared by the API, worker and Redis. Run `npm --prefix backend run setup` on upgrades. Preserve the ignored backend/.env, .env.redis and .env.seaweed files. Never print resolved Compose values or commit these files. [Redis security](https://redis.io/docs/latest/operate/oss_and_stack/management/security/) explains why network isolation matters even with authentication.

| Setting | Default | Purpose |
| --- | --- | --- |
| REDIS_HOST / REDIS_PORT / REDIS_DB | redis / 6379 / 0 | Compose service, internal port and logical database |
| REDIS_PASSWORD | Generated locally | Authenticated commands including the health check |
| PHOTO_QUEUE_NAME | eventlens-photos | Shared queue name |
| WORKER_CONCURRENCY / GLOBAL_CONCURRENCY | 1 / 1 | Laptop profile per process and across the queue |
| MAX_JOB_ATTEMPTS / JOB_BACKOFF_DELAY_MS | 4 / 2000 | Total tries and first retry delay |
| MAX_PENDING_PHOTOS | 500 | Unfinished photo admission limit |
| QUEUE_RETENTION_HOURS | 24 | Age target for finished jobs |
| SHUTDOWN_TIMEOUT_MS | 30000 | Grace period before forced exit |

[Validation](../backend/src/config/redis.ts) runs in both Node processes. Keep their settings in sync. For these defaults, leave host and port unchanged. Changing the client port alone does not move the server.

## Persistence

The separate eventlens_queue_data volume holds Redis files. The append-only file (AOF) records writes and syncs approximately once a second. A sudden failure can lose recent changes. [Redis persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/) describes the trade-off. MongoDB reconciliation repairs missing jobs. The 256 MiB Redis data budget and noeviction policy reject memory-growing writes at capacity instead of ejecting job records. Allow extra memory for server overhead and AOF rewrites. Investigate persistent pressure promptly.

**Exercise** Run `docker compose ps` and compare Redis with Express. Only Express has a published loopback port. Follow [recovery](failure-recovery.md) in disposable tests. Never clear a live queue to test persistence.
