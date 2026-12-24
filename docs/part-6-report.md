# Part 6 verification and learning guide

## What changed

An upload reserves one private original and a MongoDB instruction to finish the work. The browser sees HTTP 202 and an owner-scoped processing state. A separate worker makes both smaller images and publishes them together. The app keeps using the original session, authorisation, photo validation and QR rules.

| Where to look | Responsibility |
| --- | --- |
| [Compose](../docker-compose.yml) and [setup](../backend/setup.mjs) | Generated local credentials, private jobs network, persistent Redis, worker health and restart |
| [Redis configuration](../backend/src/config/redis.ts) | Validated producer and worker settings |
| [Queue](../backend/src/queues/photo.queue.ts) | Dispatch, cancellation, deduplication and reconciliation |
| [Photo](../backend/src/models/Photo.ts) and [service](../backend/src/services/photo.service.ts) | Durable reservation, owner status, manual retries and cleanup |
| [Worker entry point](../backend/src/workers/worker.ts) and [processor](../backend/src/workers/photo.worker.ts) | Lifetime, heartbeat, claims, private reads and Sharp writes |
| [Gallery](../frontend/src/components/PhotoGallery.tsx) and [upload queue](../frontend/src/components/UploadQueue.tsx) | Separate byte progress from persisted processing states |
| [Integration suite](../backend/tests/photos.integration.mjs) | Disposable infrastructure, browser-independent HTTP checks, faults and benchmarks |

See the [architecture and sequence diagrams](asynchronous-processing.md), [API and schema](photo-management.md), [Redis settings](redis.md), [BullMQ version and retry policy](bullmq.md), [startup instructions](../README.md), [scaling and logs](background-workers.md) and [CPU, memory and timings](performance-benchmarks.md).

## Checks on Windows

| Check | Observed result |
| --- | --- |
| npm --prefix frontend run check | Strict typecheck, 7 tests and production build passed |
| npm --prefix backend run check | Strict typecheck, 7 tests and build passed |
| npm --prefix backend run test:integration | 40 passed, including 22 private photo tests |
| Optional synthetic benchmark | One additional test covering 12 measured batches |
| docker compose config --quiet | Passed |
| docker compose up -d --build --wait and docker compose ps | Express, MongoDB, SeaweedFS, Redis and worker healthy |
| Worker heartbeat and scaling | Checked heartbeat, two healthy replicas and return to one |
| Desktop and phone Chromium | 1440 × 960 and 390 × 844, no uncaught page errors or horizontal overflow |

The integration suite used two isolated accounts and verified anonymous rejection, cross-owner denials, guest field limits, byte preservation, orientation, metadata removal, storage totals and duplicate checks. It exercised real Redis and MongoDB restarts, storage restart and outage, API restart, queue removal, delayed retries, a killed worker and two independent processes. A simulated database failure after writing the preview caused a second attempt without doubling byte totals. [Recovery details](failure-recovery.md) distinguish those tests from normal development operations.

The browser runs created synthetic fixtures, opened the organiser gallery, selected six JPEGs while the worker was stopped, saw queued work, restarted processing, verified polling stopped and tried a duplicate. The mobile run also reloaded mid-queue. Both covered status filters, sorting, preview navigation, byte-for-byte download, individual deletion and bulk deletion. The generated accounts, events and sessions were cleaned up. Screenshots remain local.

## Issues addressed and limits

- Updated queue dependencies after the original dependency selection triggered audit findings. The backend audit reported zero known vulnerabilities at verification time.
- Corrected Compose interpolation so credentials resolve inside Redis, aligned the connection settings with BullMQ 6 types and used a dedicated Redis health probe.
- Guarded cleanup against concurrent manual retries, preserved deletion flags during writes and changed upload tests to await processing separately.
- Local data services remain private. No production deployment, AI, biometric work, real attendees or public photo access. A single API coordinates cleanup and admission. Multiple API replicas, guaranteed per-owner scheduling, physical phones, other browsers, long-running load and power-loss durability were not verified.

## Try it yourself before Part 7

1. Stop the worker, upload a synthetic gradient and compare HTTP 202 with the visible Queued state. Start the worker and explain why the gallery updates after a reload.
2. Upload the same file twice to one event and then to a second event. Find the compound index that determines the result.
3. Read the stalled-job test. Explain how a queue lock, a MongoDB lease and a processing version each solve different problems. Compare one and two workers using the 100-file measurements.

Before starting guest work, distinguish authentication from authorisation, a public invitation from a private capability, and a session from consent. Understand why revocation must be checked server-side on every sensitive request. Part 7 has not started.
