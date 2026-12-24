# Failure recovery

A successful upload commits the original and a MongoDB instruction to generate images. Writing storage, MongoDB and Redis cannot be one atomic operation here. The dispatchPending field lives on the photo itself. This is a durable outbox, a record of work the API still owes even if it exits before contacting Redis.

The API reconciles on startup and every ten seconds. It checks all unfinished completed uploads, including Queued rows whose Redis job may have disappeared. A separate 30-second maintenance pass handles deletion and failed derivatives. These intervals are targets and service outages can delay them.

| Failure | Recovery |
| --- | --- |
| Upload interrupted before acceptance | Uncommitted reservations older than two minutes are cleaned up. An ambiguous client timeout may still have committed. Refresh before resubmitting. |
| Redis offline, full or recently restarted | Pending work survives in MongoDB. Restore capacity or connectivity. Reconciliation checks the deterministic ID and re-adds missing work. |
| Worker crashes before or after a write | BullMQ checks stalled work every 15 seconds with a 30-second lock. MongoDB uses a separate 45-second lease renewed every ten seconds and before writes. Another worker can reclaim expired work. Duplicate deliveries cannot publish without a valid claim. |
| Database fails around the final update | Ready is conditional. Recovery sees the saved state or replaces the same WebPs and byte totals. No duplicate row is created. |
| Temporary storage or network failure | Retry with backoff. After exhaustion keep the original, mark Failed and retain a sanitised reason. Retry processing creates a new version. |
| Invalid task or damaged original | Reject invalid payloads before touching storage. A checksum mismatch fails immediately. |
| Photo or event deleted | Hide immediately, attempt cancellation, recheck ownership and deletion before writing, and defer removal while a write lease is live. Sweep all three keys when safe. An orphan scan catches missing parents. |
| Abrupt termination leaves temporary data | Each container uses private tmpfs. Startup on the host scans only recognised job directories belonging to dead process IDs. Active processes and unrelated directories are skipped. |

## Boundaries

The API coordinates reservations and cleanup in one process. Scale workers only. A slow dependency can delay recovery. MongoDB and private object storage still need independent backups before any production use. The queue cannot reconstruct a lost original. There is no cross-service exactly-once transaction.

## Reproduce safely

Run `npm --prefix backend run test:integration`. The [photo suite](../backend/tests/photos.integration.mjs) creates isolated containers on random loopback ports and fictional accounts. It pauses and restarts only those containers, removes a test job, kills a child worker, injects write failures and races deletions. No existing volume is mounted. Avoid clearing real Redis data, deleting a development volume or testing outages against personal files.

**Exercise** Predict which state the gallery shows if Redis drops a job while MongoDB says Queued. Find where the reconciliation loop tests for a missing job. Then find the database condition that protects a Ready row.
