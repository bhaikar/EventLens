import { Queue } from "bullmq";
import { z } from "zod";
import { connection, log, type QueueConfig } from "../config/redis.ts";
import { Photo, type PhotoDoc } from "../models/Photo.ts";

const id = z.string().regex(/^[a-f0-9]{24}$/);
export const payload = z.strictObject({ photoId: id, eventId: id, processingVersion: z.number().int().positive() });
export type PhotoJob = z.infer<typeof payload>;
export const jobId = (p: PhotoJob) => "photo-" + p.photoId + "-v" + p.processingVersion;
export const busyStates = ["Pending", "Queued", "Processing", "Retrying"] as const;

export function photoQueue(config: QueueConfig) {
  const keep = { age: config.QUEUE_RETENTION_HOURS * 3600, count: 1000 };
  const queue = new Queue(config.PHOTO_QUEUE_NAME, {
    connection: connection(config),
    defaultJobOptions: {
      attempts: config.MAX_JOB_ATTEMPTS,
      backoff: { type: "exponential", delay: config.JOB_BACKOFF_DELAY_MS },
      removeOnComplete: keep, removeOnFail: keep, stackTraceLimit: 0,
    },
  });
  queue.on("error", () => log("queue_unavailable"));

  const data = (photo: PhotoDoc) => ({
    photoId: String(photo._id), eventId: String(photo.eventId), processingVersion: photo.processingVersion,
  });

  // MongoDB already holds the work. An unavailable producer cannot block the HTTP response.
  async function dispatch(photo: PhotoDoc) {
    const task = data(photo);
    const where = { _id: photo._id, processingVersion: task.processingVersion, deletePending: false };
    try {
      const existing = await queue.getJob(jobId(task));
      const state = await existing?.getState();
      if (state === "active") return;
      const exhausted = photo.processingAttempts >= config.MAX_JOB_ATTEMPTS ||
        (state === "failed" && existing && existing.attemptsMade >= config.MAX_JOB_ATTEMPTS);
      if (exhausted) {
        await Photo.updateOne({ ...where, processingStatus: { $in: ["Pending", "Queued", "Retrying"] } },
          { processingStatus: "Failed", lastProcessingError: "Processing interrupted.", dispatchPending: false,
            processingCompletedAt: new Date(), derivativesPending: true });
        return;
      }
      if (existing && (state === "failed" || state === "completed")) await existing.remove();
      if (!existing || state === "failed" || state === "completed" || state === "unknown") {
        await queue.add("PROCESS_PHOTO", task, {
          jobId: jobId(task), delay: Math.max(0, (photo.nextRetryAt?.getTime() ?? 0) - Date.now()),
        });
      }
      if (photo.processingStatus !== "Pending") return;
      await Photo.updateOne({ ...where, processingStatus: "Pending" },
        { processingStatus: "Queued", dispatchPending: false });
    } catch { log("dispatch_deferred", { job: jobId(task) }); }
  }

  async function cancel(photo: PhotoDoc) {
    try { await queue.remove(jobId(data(photo))); }
    catch { /* A missing or locked job will check the tombstone on delivery. */ }
  }

  let reconciling = false;
  async function reconcile() {
    if (reconciling) return;
    reconciling = true;
    try {
      // Defaults on hydrated documents do not backfill legacy MongoDB fields.
      await Photo.updateMany({ processingVersion: { $exists: false }, uploadStatus: "Completed",
        processingStatus: { $in: ["Pending", "Processing"] }, deletePending: false },
        { processingVersion: 1, processingAttempts: 0, processingStatus: "Pending", dispatchPending: true });
      await Photo.updateMany({ processingStatus: "Processing", deletePending: false,
        leaseUntil: { $lt: new Date() } }, { processingStatus: "Pending", dispatchPending: true, $unset: { claim: 1 } });
      await queue.setGlobalConcurrency(config.GLOBAL_CONCURRENCY);
      const cursor = Photo.find({ deletePending: false, uploadStatus: "Completed",
        processingStatus: { $in: ["Pending", "Queued", "Retrying"] } })
        .sort({ dispatchPending: -1, createdAt: 1 }).cursor({ batchSize: 50 });
      for await (const photo of cursor) await dispatch(photo);
    } finally { reconciling = false; }
  }

  return { config, queue, dispatch, cancel, reconcile, close: () => queue.close() };
}
export type Dispatch = ReturnType<typeof photoQueue>;
