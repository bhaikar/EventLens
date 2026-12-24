# BullMQ and the job queue

A queue is a list of tasks that can wait for available capacity. Express produces work. Independently running Node processes consume it. [BullMQ](https://docs.bullmq.io/guide/connections) coordinates these processes through Redis. EventLens uses BullMQ 6.9.1 and ioredis 6.2.0. The API disables offline buffering and limits retries and command time. Worker connections keep reconnecting. HTTP acceptance does not await Redis.

[photo.queue.ts](../backend/src/queues/photo.queue.ts) adds PROCESS_PHOTO with only photoId, eventId and processingVersion. The stable ID has the form photo-{id}-v1. Jobs have no image data, names, guest tokens, cookies, credentials or download links. A new job kind can reuse the [connection settings](../backend/src/config/redis.ts) with its own validator and handler.

## Duplicate work

A deterministic ID prevents most duplicate enqueues while the job exists. BullMQ may deliver again after a crash or after old records age out. Idempotency means repeating work leaves one consistent result. A single MongoDB conditional update chooses a worker, increments attempts and records its unique claim. An old version, Ready record, deleted record or active claim cannot be acquired again. Deterministic WebP keys and replacing byte counts make repeat writes safe. A worker checks the claim and parent before publishing. See [failure scenarios](failure-recovery.md).

## Capacity and retries

Backpressure limits incoming work when processing falls behind. The browser sends up to three simultaneous files. A single API bounds upload slots, rate-limits writes per organiser and counts unfinished records. The default owner cap is half the backlog rounded up, leaving room for others. A full backlog returns 429. This gives admission limits and FIFO scheduling, without guaranteed equal execution time. [Global concurrency](https://docs.bullmq.io/guide/queues/global-concurrency) limits aggregate work even as more workers start.

[Exponential backoff](https://docs.bullmq.io/guide/retrying-failing-jobs) doubles the delay after each temporary failure. With four total attempts, delays are roughly 2, 4 and 8 seconds. A permanently invalid job or corrupt original stops early. Each finished set retains up to 1,000 entries with a default 24-hour age limit. BullMQ prunes lazily when more jobs finish. MongoDB retains the gallery state independently.

**Exercise** Trace the lost-job test in [photos.integration.mjs](../backend/tests/photos.integration.mjs). Find the two different checks that protect against a second delivery.
