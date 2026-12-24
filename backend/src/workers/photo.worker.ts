import { randomUUID, createHash } from "node:crypto";
import { createWriteStream, createReadStream } from "node:fs";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { UnrecoverableError, Worker, type Job } from "bullmq";
import { connection, log, type QueueConfig } from "../config/redis.ts";
import { Event } from "../models/Event.ts";
import { Photo } from "../models/Photo.ts";
import { payload, jobId } from "../queues/photo.queue.ts";
import { renderImages } from "../services/image.service.ts";
import type { Storage } from "../services/storage.service.ts";
import { temporary } from "../services/temporary.ts";

class InvalidOriginal extends Error {}

export async function processPhoto(job: Pick<Job, "name" | "data" | "attemptsMade">, storage: Storage, c: QueueConfig) {
  const parsed = payload.safeParse(job.data);
  if (!parsed.success || job.name !== "PROCESS_PHOTO") throw new UnrecoverableError("Invalid processing job.");
  const data = parsed.data;
  const where = { _id: data.photoId, eventId: data.eventId, processingVersion: data.processingVersion };
  const claim = randomUUID();
  const lease = () => new Date(Date.now() + 45000);
  const start = new Date();
  const photo = await Photo.findOneAndUpdate({
    ...where, uploadStatus: "Completed", deletePending: false, processingAttempts: { $lt: c.MAX_JOB_ATTEMPTS },
    $or: [{ processingStatus: { $in: ["Pending", "Queued", "Retrying"] } },
      { processingStatus: "Processing", leaseUntil: { $lt: start } }],
  }, {
    $set: { processingStatus: "Processing", processingStartedAt: start, claim, leaseUntil: lease(), dispatchPending: false },
    $inc: { processingAttempts: 1 }, $unset: { nextRetryAt: 1 },
  }, { returnDocument: "after" });
  if (!photo) return;

  const owns = { ...where, claim, deletePending: false, processingStatus: "Processing" as const };
  const parent = { _id: photo.eventId, ownerId: photo.ownerId };
  // Renew before each write. A storage operation has a shorter timeout than this lease.
  async function current() {
    if (!await Event.exists(parent)) {
      await Photo.updateOne(owns, { deletePending: true });
      return false;
    }
    const check = await Photo.updateOne({ ...owns, leaseUntil: { $gt: new Date() } }, { leaseUntil: lease() });
    return check.matchedCount === 1;
  }
  const renew = setInterval(() => {
    void Photo.updateOne({ ...owns, leaseUntil: { $gt: new Date() } }, { leaseUntil: lease() }).catch(() => log("lease_deferred", { job: jobId(data) }));
  }, 10000);
  const waitMs = Math.max(0, +start - +(photo.queuedAt ?? photo.createdAt));
  try {
    if (!await current()) return;
    await temporary(async dir => {
      const original = join(dir, "original");
      await pipeline(await storage.stream(photo.storageKey), createWriteStream(original, { flags: "wx" }));
      const hash = createHash("sha256");
      for await (const bytes of createReadStream(original)) hash.update(bytes);
      if (hash.digest("hex") !== photo.checksum) throw new InvalidOriginal();
      const { thumbnail, preview } = await renderImages(original, dir);
      if (!await current()) return;
      await storage.put(photo.thumbnailKey, thumbnail.path, thumbnail.bytes, "image/webp");
      if (!await current()) return;
      await storage.put(photo.previewKey, preview.path, preview.bytes, "image/webp");
      if (!await current()) return;
      const elapsed = Date.now() - +start;
      const result = await Photo.updateOne(owns, {
        $set: { processingStatus: "Ready", thumbnailBytes: thumbnail.bytes, previewBytes: preview.bytes,
          processingCompletedAt: new Date(), processingDurationMs: elapsed, queueWaitMs: waitMs, derivativesPending: false },
        $unset: { claim: 1, leaseUntil: 1, lastProcessingError: 1 },
      });
      if (result.modifiedCount) log("ready", { job: jobId(data), attempt: photo.processingAttempts, waitMs, elapsed });
    });
  } catch (error) {
    const permanent = error instanceof InvalidOriginal || (error instanceof Error &&
      /unsupported image format|corrupt header|input image exceeds pixel limit/i.test(error.message));
    const failed = permanent || photo.processingAttempts >= c.MAX_JOB_ATTEMPTS || job.attemptsMade + 1 >= c.MAX_JOB_ATTEMPTS;
    const reason = permanent ? "Original image failed integrity validation." : "Processing service interrupted.";
    const update = await Photo.updateOne(owns, {
      $set: { processingStatus: failed ? "Failed" : "Retrying", lastProcessingError: reason,
        derivativesPending: failed, processingDurationMs: Date.now() - +start, queueWaitMs: waitMs,
        ...(failed ? { processingCompletedAt: new Date() } :
          { nextRetryAt: new Date(Date.now() + c.JOB_BACKOFF_DELAY_MS * 2 ** (photo.processingAttempts - 1)) }) },
      $unset: { claim: 1, leaseUntil: 1 },
    });
    if (!update.modifiedCount) return;
    log(failed ? "failed" : "retry", { job: jobId(data), attempt: photo.processingAttempts });
    if (failed) throw new UnrecoverableError(reason);
    throw new Error(reason);
  } finally {
    clearInterval(renew);
    await Photo.updateOne({ ...where, claim, deletePending: true }, { $unset: { claim: 1, leaseUntil: 1 } });
  }
}

export function photoWorker(config: QueueConfig, storage: Storage) {
  const worker = new Worker(config.PHOTO_QUEUE_NAME, async job => {
    try { await processPhoto(job, storage, config); }
    catch (error) {
      if (error instanceof UnrecoverableError) throw error;
      throw new Error("Photo processing temporarily unavailable.");
    }
  }, { connection: connection(config, true), concurrency: config.WORKER_CONCURRENCY,
    lockDuration: 30000, stalledInterval: 15000, maxStalledCount: 2 });
  worker.on("error", () => log("worker_connection_error"));
  worker.on("stalled", id => log("stalled", { job: id }));
  return worker;
}
