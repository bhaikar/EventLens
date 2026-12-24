import { Types } from "mongoose";
import { busyStates, type Dispatch } from "../queues/photo.queue.ts";
import { Event } from "../models/Event.ts";
import { Photo, photoView, type PhotoDoc } from "../models/Photo.ts";
import { HttpError } from "../middleware/http.ts";
import { inspectImage } from "./image.service.ts";
import type { Storage } from "./storage.service.ts";

export type Scope = { ownerId: Types.ObjectId; eventId: Types.ObjectId };
const missing = () => new HttpError(404, "Photograph not found.");
const unavailable = () => new HttpError(503, "Photo operation interrupted. Please retry.");
const conflict = () => new HttpError(409, "This photograph already exists in this event.");

export function photoService(storage: Storage, jobs: Dispatch) {
  const config = storage.config;
  const limits = {
    maxBytes: config.MAX_UPLOAD_SIZE_MB * 1024 ** 2, batch: config.MAX_UPLOAD_BATCH,
    concurrency: config.MAX_UPLOAD_CONCURRENCY, quotaBytes: config.EVENT_QUOTA_MB * 1024 ** 2,
  };
  // One Express instance in this milestone. Reserve a slot before parsing multipart.
  let running = 0;
  const active = new Set<string>();
  async function limited<T>(run: () => Promise<T>) {
    if (running >= limits.concurrency) throw new HttpError(429, "Upload slots busy. Retry shortly.");
    running++;
    try { return await run(); } finally { running--; }
  }

  async function find(scope: Scope, id: string) {
    if (!/^[0-9a-f]{24}$/i.test(id)) throw missing();
    const photo = await Photo.findOne({ ...scope, _id: id, deletePending: false });
    if (!photo) throw missing();
    return photo;
  }

  async function list(scope: Scope, page: number, limit: number, order: 1 | -1, status?: PhotoDoc["processingStatus"]) {
    const match = { ...scope, deletePending: false };
    const filter = { ...match, ...(status ? { processingStatus: status } : {}) };
    const count = (value: string) => ({ $sum: { $cond: [{ $eq: ["$processingStatus", value] }, 1, 0] } });
    const [items, total, [stats]] = await Promise.all([
      Photo.find(filter).sort({ createdAt: order, _id: order }).skip((page - 1) * limit).limit(limit),
      Photo.countDocuments(filter),
      Photo.aggregate([
        { $match: match },
        { $group: {
          _id: null, total: { $sum: 1 }, ready: count("Ready"), failed: count("Failed"),
          processing: count("Processing"), pending: count("Pending"), queued: count("Queued"), retrying: count("Retrying"),
          originals: { $sum: { $cond: [{ $eq: ["$uploadStatus", "Completed"] }, "$fileSize", 0] } },
          thumbnails: { $sum: "$thumbnailBytes" }, previews: { $sum: "$previewBytes" },
        } },
        { $project: { _id: 0 } },
      ]),
    ]);
    return { items: items.map(photoView), total, page, pages: Math.ceil(total / limit), limits,
      stats: stats ?? { pending: 0, queued: 0, retrying: 0, total: 0, ready: 0, failed: 0, processing: 0, originals: 0, thumbnails: 0, previews: 0 } };
  }

  async function purge(photo: PhotoDoc) {
    void jobs.cancel(photo);
    const fresh = await Photo.findOne({ _id: photo._id, deletePending: true });
    if (!fresh) return;
    if (active.has(photo.id) || (fresh.leaseUntil && +fresh.leaseUntil > Date.now())) {
      throw new HttpError(409, "Cancellation pending.");
    }
    // Completion is recorded only after all three idempotent object deletes succeed.
    for (const key of [photo.thumbnailKey, photo.previewKey, photo.storageKey]) await storage.remove(key);
    await Photo.deleteOne({ _id: photo._id, ownerId: photo.ownerId, eventId: photo.eventId, deletePending: true });
  }

  async function remove(scope: Scope, ids: string[]) {
    const photos = await Photo.find({ ...scope, _id: { $in: ids } });
    if (photos.length !== new Set(ids).size) throw missing();
    await Photo.updateMany({ ...scope, _id: { $in: ids } }, { deletePending: true });
    let pending = 0;
    for (const photo of photos) {
      if (active.has(photo.id)) { pending++; continue; }
      try { await purge(photo); } catch { pending++; }
    }
    return { deleted: photos.length, pending };
  }

  // One API owns cleanup. A concurrent sweep and manual retry must not delete new WebPs.
  async function cleanDerivatives(photo: PhotoDoc) {
    if (active.has(photo.id)) throw new HttpError(409, "Cleanup in progress. Retry shortly.");
    active.add(photo.id);
    try {
      const where = { _id: photo._id, derivativesPending: true, processingStatus: "Failed" as const };
      if (!await Photo.exists(where)) return;
      await storage.remove(photo.thumbnailKey);
      await storage.remove(photo.previewKey);
      await Photo.updateOne(where, { derivativesPending: false, thumbnailBytes: 0, previewBytes: 0 });
    } finally { active.delete(photo.id); }
  }

  async function capacity(ownerId: Types.ObjectId, reserved = false) {
    const match = { deletePending: false, processingStatus: { $in: [...busyStates] } };
    const [all, mine] = await Promise.all([Photo.countDocuments(match), Photo.countDocuments({ ...match, ownerId })]);
    const max = jobs.config.MAX_PENDING_PHOTOS;
    const offset = reserved ? 1 : 0;
    if (all >= max + offset || mine >= Math.ceil(max / 2) + offset) {
      throw new HttpError(429, "Processing backlog full. Retry shortly.");
    }
  }

  function accepted(photo: PhotoDoc) {
    void jobs.dispatch(photo);
    return { ...photoView(photo), photoId: photo.id, message: "Original saved. Processing pending." };
  }

  async function retry(scope: Scope, id: string) {
    await capacity(scope.ownerId);
    const failed = await find(scope, id);
    if (failed.processingStatus !== "Failed") throw new HttpError(409, "Refresh before retrying.");
    if (failed.derivativesPending) await cleanDerivatives(failed);
    const photo = await Photo.findOneAndUpdate({ ...scope, _id: id, deletePending: false,
      uploadStatus: "Completed", processingStatus: "Failed", derivativesPending: { $ne: true } }, {
      $set: { processingStatus: "Pending", dispatchPending: true, processingAttempts: 0,
        processingVersion: failed.processingVersion + 1, queuedAt: new Date() },
      $unset: { processingStartedAt: 1, processingCompletedAt: 1, processingDurationMs: 1,
        queueWaitMs: 1, lastProcessingError: 1, nextRetryAt: 1 },
    }, { returnDocument: "after" });
    if (!photo) throw new HttpError(409, "Refresh before retrying.");
    return accepted(photo);
  }

  async function upload(scope: Scope, file: Express.Multer.File, aborted: () => boolean) {
    const info = await inspectImage(file);
    if (aborted()) throw unavailable();
    const id = new Types.ObjectId();
    const root = "events/" + scope.eventId + "/";
    const saved = new Photo({
      ...scope, ...info, _id: id, uploadStatus: "Uploading",
      storageKey: root + "originals/" + id + "." + info.extension,
      thumbnailKey: root + "thumbnails/" + id + ".webp",
      previewKey: root + "previews/" + id + ".webp",
    });
    active.add(saved.id);
    try {
      const previous = await Photo.findOne({ ...scope, checksum: info.checksum, deletePending: true });
      if (previous) await purge(previous);
      try { await saved.save(); }
      catch (error) {
        if ((error as { code?: number }).code === 11000) throw conflict();
        throw unavailable();
      }
      try {
        await capacity(scope.ownerId, true);
        // Count reservations as well as completed originals so concurrent writes cannot exceed quota.
        const [usage] = await Photo.aggregate([{ $match: scope }, { $group: { _id: null, bytes: { $sum: "$fileSize" } } }]);
        if (usage?.bytes > limits.quotaBytes) throw new HttpError(413, "Event original storage quota exceeded.");
        if (!await Event.exists({ _id: scope.eventId, ownerId: scope.ownerId })) throw missing();
        await storage.put(saved.storageKey, file.path, file.size, file.mimetype);
        if (aborted()) throw unavailable();
        const updated = await Photo.findOneAndUpdate({ ...scope, _id: id, deletePending: false },
          { uploadStatus: "Completed", processingStatus: "Pending", dispatchPending: true, queuedAt: new Date() },
          { returnDocument: "after" });
        if (!updated) throw missing();
        return accepted(updated);
      } catch (error) {
        active.delete(saved.id);
        await Photo.updateOne({ ...scope, _id: id, uploadStatus: "Uploading" }, { uploadStatus: "Failed", deletePending: true });
        await purge(saved).catch(() => undefined);
        throw error;
      }
    } finally { active.delete(saved.id); }
  }

  let sweeping = false;
  async function recover() {
    if (sweeping) return;
    sweeping = true;
    try {
      // An orphan also covers a crash between deleting the event and marking its photos.
      const orphans = await Photo.aggregate([
        { $match: { deletePending: false } },
        { $lookup: { from: "events", localField: "eventId", foreignField: "_id", as: "parent" } },
        { $match: { parent: { $size: 0 } } }, { $limit: 100 }, { $project: { _id: 1 } },
      ]);
      if (orphans.length) await Photo.updateMany({ _id: { $in: orphans.map(o => o._id) } }, { deletePending: true });
      const stale = { updatedAt: { $lt: new Date(Date.now() - 120000) }, deletePending: false };
      const interrupted = await Photo.find({ ...stale, uploadStatus: { $in: ["Pending", "Uploading"] } }).limit(100);
      for (const photo of interrupted) {
        if (active.has(photo.id)) continue;
        await Photo.updateOne({ _id: photo._id, ...stale }, { deletePending: true, uploadStatus: "Failed" });
      }
      for (const photo of await Photo.find({ deletePending: true }).limit(100)) {
        if (!photo.leaseUntil || +photo.leaseUntil <= Date.now()) await purge(photo);
      }
      for (const photo of await Photo.find({ derivativesPending: true, deletePending: false }).limit(100)) {
        if (!active.has(photo.id)) await cleanDerivatives(photo);
      }
    } finally { sweeping = false; }
  }

  async function status(scope: Scope, ids: string[]) {
    const match = { ...scope, deletePending: false };
    const [groups, rows] = await Promise.all([
      Photo.aggregate<{ _id: PhotoDoc["processingStatus"]; total: number }>([
        { $match: match }, { $group: { _id: "$processingStatus", total: { $sum: 1 } } },
      ]),
      ids.length ? Photo.find({ ...match, _id: { $in: ids } }).limit(100) : [],
    ]);
    const counts = { Pending: 0, Queued: 0, Processing: 0, Retrying: 0, Ready: 0, Failed: 0 };
    for (const group of groups) counts[group._id] = group.total;
    return { total: Object.values(counts).reduce((sum, n) => sum + n, 0),
      pending: counts.Pending, queued: counts.Queued, processing: counts.Processing,
      retrying: counts.Retrying, ready: counts.Ready, failed: counts.Failed,
      items: rows.map(row => ({ id: row.id, processingStatus: row.processingStatus })) };
  }

  return { list, find, upload, retry, remove, recover, limited, storage, limits, status };
}
export type Photos = ReturnType<typeof photoService>;
