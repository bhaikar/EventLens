# Running the photo workers

[worker.ts](../backend/src/workers/worker.ts) is an independent Node.js 24 process built from the API image. It opens MongoDB, connects to BullMQ and reuses the private storage and Sharp services. It has no HTTP listener. Each worker downloads its own original and uses its own temporary directory. No Express filesystem is shared.

Concurrency is the number of jobs one process may handle at once. The [laptop profile](resource-management.md) sets one slot per worker and one across the photo queue. Horizontal scaling adds another process. More processes cost memory and compete for CPU and storage. Start with one and check the [measurements](performance-benchmarks.md) before increasing it. Sharp bounds its cache and uses two native threads per operation. Within a job it renders the thumbnail first and the preview second.

## Local commands

Run from the repository root with Docker running and dependencies installed.

```sh
npm --prefix backend run setup
docker compose config --quiet
docker compose build backend
docker compose build worker
docker compose up -d --scale worker=1 --wait
docker compose ps
docker compose logs --tail 30 worker
docker compose logs --tail 30 backend
docker compose exec -T worker node dist/workers/health.js
docker compose stop worker
docker compose start worker
docker compose up -d --scale worker=1 --wait worker
npm --prefix frontend run dev
```

For a separately configured host test environment, `npm --prefix backend run worker` runs the TypeScript entry point. Compose DNS names resolve within Docker. Keep the three data services off host ports.

## Health and diagnostics

- Express checks /api/health. The separate /api/health/db probes MongoDB. MongoDB uses its own ping and SeaweedFS checks the S3 listener. Test a private upload for authenticated storage verification.
- Redis requires an authenticated PONG. Every five seconds the worker checks the running consumer, MongoDB connection state and Redis before updating a local heartbeat. Docker checks that PID 1 wrote it within 25 seconds. A healthy heartbeat alone cannot prove that a specific job completed.
- Private API logs sample waiting, active, delayed, completed and failed job counts every 30 seconds. Completed and failed counts reflect retained jobs. Worker JSON logs include timestamps, job IDs, attempts, elapsed and wait milliseconds, retry events, RSS in bytes and cumulative CPU microseconds. These fields can supply counters and histograms later. Never put job IDs in metric labels or share logs publicly.
- [Graceful shutdown](https://docs.bullmq.io/guide/workers/graceful-shutdown) stops accepting new work and lets active work finish. SIGINT and SIGTERM close consumers, producers, storage clients and MongoDB. The default 30-second deadline bounds the wait. Compose allows 130 seconds for configurations up to 120 seconds. Interrupted work follows [recovery](failure-recovery.md).

**Exercise** Stop only the worker, upload a synthetic image and inspect the queue counts. Start it again. Compare the Ready log with the gallery. Keep one replica on the laptop.

## Part 7 · Separate discovery consumer

With the development demo enabled the same Node service starts a [separate queue consumer](photo-discovery.md) for synthetic profiles. Look for discovery_started in worker logs. Both consumers participate in heartbeat and shutdown.
