import { randomUUID } from "node:crypto";
import type { Response } from "express";
import { z } from "zod";
import { DownloadActivity, type kinds } from "../models/DownloadActivity.ts";
import { GuestSession, type Guest } from "../models/GuestSession.ts";
import { Event, type EventDoc } from "../models/Event.ts";
import { log } from "../config/redis.ts";

export const retentionDays = z.coerce.number().int().min(1).max(90)
  .parse(process.env.DOWNLOAD_HISTORY_RETENTION_DAYS ?? 7);
export const day = 86400000;
export const permissions = (event: EventDoc) => ({
  allowIndividualDownloads: event.allowIndividualDownloads !== false,
  allowBulkDownloads: event.allowBulkDownloads !== false,
});
export const guestScope = (guest: Guest) => ({
  eventId: guest.eventId, guestSessionRef: guest._id, consentRef: guest.consent._id,
});

export async function reconcile(scope: object, now: Date) {
  // Even the longest ZIP deadline is only 30 seconds.
  await DownloadActivity.updateMany({ ...scope, status: "started",
    startedAt: { $lt: new Date(+now - 300000) }, expiresAt: { $gt: now } },
    { $set: { status: "interrupted", completedAt: now } });
}

export async function track(res: Response, guest: Guest, downloadType: typeof kinds[number], matchIds: string[]) {
  const transferId = randomUUID();
  const startedAt = new Date();
  const scope = guestScope(guest);
  try {
    await new DownloadActivity({ ...scope, transferId, startedAt, downloadType, matchIds,
      requestedPhotoCount: matchIds.length, expiresAt: new Date(+startedAt + retentionDays * day) })
      .save({ wtimeout: 1500 });
    // A withdrawal or deletion can race insertion. Never upsert after cleanup.
    if (!await GuestSession.exists({ _id: guest._id, "consent._id": scope.consentRef, "consent.status": "Accepted" })
        || !await Event.exists({ _id: guest.eventId })) {
      await DownloadActivity.deleteOne({ transferId });
      return;
    }
  } catch {
    log("activity_start_unavailable");
    return;
  }

  let settled = false;
  function settle() {
    if (settled) return;
    settled = true;
    const failed = res.locals.zipFailure || res.locals.downloadFailure || res.statusCode >= 400;
    const status = failed ? "failed" : res.writableFinished ? "completed" : "interrupted";
    const completedAt = new Date();
    const totals = status === "completed"
      ? { deliveredPhotoCount: matchIds.length, bytesTransferred: res.locals.transferBytes } : { deliveredPhotoCount: 0 };
    void DownloadActivity.updateOne({ transferId, status: "started", expiresAt: { $gt: completedAt } },
      { $set: { status, completedAt, ...totals } }, { timeoutMS: 1500 })
      .catch(() => log("activity_finish_unavailable"));
  }
  res.once("finish", settle);
  res.once("close", settle);
  if (res.destroyed || res.writableFinished) settle();
}
