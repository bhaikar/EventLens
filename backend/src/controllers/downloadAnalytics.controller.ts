import type { RequestHandler } from "express";
import { z } from "zod";
import { Event } from "../models/Event.ts";
import { DownloadActivity } from "../models/DownloadActivity.ts";
import { HttpError } from "../middleware/http.ts";
import { found, owned } from "../services/event.service.ts";
import { day, permissions, reconcile, retentionDays } from "../services/activity.service.ts";
import { noFields } from "../validators/event.validator.ts";

const settings = z.strictObject({
  allowIndividualDownloads: z.boolean().optional(), allowBulkDownloads: z.boolean().optional(),
}).refine(value => Object.keys(value).length > 0);

export const updateDownloads: RequestHandler = async (req, res) => {
  noFields.parse(req.query);
  const where = owned(res.locals.organiser._id, req.params.eventId);
  const event = found(await Event.findOneAndUpdate(where, { $set: settings.parse(req.body) },
    { returnDocument: "after" }));
  res.json({ ok: true, data: permissions(event) });
};

const range = z.union([z.strictObject({ range: z.enum(["today", "week"]).default("week") }),
  z.strictObject({ from: z.iso.date(), to: z.iso.date() })]);

export function reportingWindow(input: unknown, now: Date) {
  const query = range.parse(input);
  const today = Math.floor(+now / day) * day;
  const earliest = +now - retentionDays * day;
  const start = "from" in query ? Date.parse(query.from) : today - (query.range === "today" ? 0 : 6 * day);
  const end = "to" in query ? Date.parse(query.to) : today;
  if (end > today || start > end || ("from" in query && start + day <= earliest)) {
    throw new HttpError(400, "Select retained UTC dates through today.");
  }
  return { from: new Date(Math.max(start, earliest)), until: new Date(Math.min(end + day, +now + 1)),
    earliest: new Date(earliest), today: now };
}

const empty = { accepted: 0, individual: 0, zip: 0, completed: 0, interrupted: 0, failed: 0,
  requested: 0, delivered: 0, bytes: 0 };
type Counts = typeof empty;
export function summarise(daily: Counts[]) {
  const totals = { ...empty };
  for (const row of daily) {
    for (const key of Object.keys(empty) as (keyof Counts)[]) totals[key] += row[key];
  }
  return { ...totals, percent: totals.accepted ? Math.round(1000 * totals.completed / totals.accepted) / 10 : 0 };
}

export const downloadAnalytics: RequestHandler = async (req, res) => {
  const event = found(await Event.findOne(owned(res.locals.organiser._id, req.params.eventId)));
  const scope = { eventId: event._id };
  await reconcile(scope, new Date());
  const now = new Date();
  const window = reportingWindow(req.query, now);
  const count = (field: string, value: string) => ({ $sum: { $cond: [{ $eq: [field, value] }, 1, 0] } });
  const daily = await DownloadActivity.aggregate<Counts & { date: Date }>([
    { $match: { ...scope, expiresAt: { $gt: now }, startedAt: { $gte: window.from, $lt: window.until } } },
    { $group: { _id: { $dateTrunc: { date: "$startedAt", unit: "day", timezone: "UTC" } },
      accepted: { $sum: 1 }, individual: count("$downloadType", "individual"), zip: count("$downloadType", "zip"),
      completed: count("$status", "completed"), interrupted: count("$status", "interrupted"),
      failed: count("$status", "failed"), requested: { $sum: "$requestedPhotoCount" },
      delivered: { $sum: "$deliveredPhotoCount" }, bytes: { $sum: "$bytesTransferred" } } },
    { $sort: { _id: 1 } }, { $project: { date: "$_id", _id: 0, accepted: 1, individual: 1, zip: 1,
      completed: 1, interrupted: 1, failed: 1, requested: 1, delivered: 1, bytes: 1 } },
  ]);
  res.set("Cache-Control", "private, no-store").json({ ok: true, data: {
    ...window, settings: permissions(event), totals: summarise(daily), daily,
  } });
};
