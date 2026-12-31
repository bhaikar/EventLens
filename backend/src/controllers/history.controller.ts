import type { RequestHandler } from "express";
import { z } from "zod";
import { DownloadActivity, kinds, states } from "../models/DownloadActivity.ts";
import type { DiscoveryQueue } from "../queues/discovery.queue.ts";
import { guestScope, permissions, reconcile, retentionDays } from "../services/activity.service.ts";
import { currentEvent, denied } from "../services/guestSession.service.ts";
import { HttpError } from "../middleware/http.ts";
import { noFields } from "../validators/event.validator.ts";

const cursor = z.string().max(70).transform(s => s.split("~"))
  .pipe(z.tuple([z.iso.datetime({ precision: 3 }), z.uuidv4()]));
const filters = z.strictObject({
  type: z.enum(kinds).optional(), status: z.enum(states).optional(),
  limit: z.string().regex(/^([1-9]|1\d|20)$/).default("8").transform(Number),
  cursor: cursor.optional(),
});
const missing = () => new HttpError(404, "History entry unavailable.");

export function history(jobs: DiscoveryQueue, maxPhotos: number): RequestHandler {
  return async (req, res) => {
    const { guest } = res.locals;
    const scope = guestScope(guest);
    const transferId = z.uuidv4().optional().parse(req.params.activityId);
    if (transferId || req.method === "DELETE") noFields.parse(req.query);
    const where = { ...scope, ...(transferId && { transferId }) };
    if (req.method === "DELETE") {
      noFields.parse(req.body);
      const result = await DownloadActivity.deleteMany({ ...where, expiresAt: { $gt: new Date() } });
      if (transferId && !result.deletedCount) throw missing();
      res.json({ ok: true, data: { removed: result.deletedCount } });
      return;
    }

    const query = filters.parse(req.query);
    const [stamp, key] = query.cursor ?? [];
    await reconcile(scope, new Date());
    const rows = await DownloadActivity.find({ ...where, expiresAt: { $gt: new Date() },
      ...(query.type && { downloadType: query.type }), ...(query.status && { status: query.status }),
      ...(stamp && { $or: [{ startedAt: { $lt: new Date(stamp) } },
        { startedAt: new Date(stamp), transferId: { $lt: key } }] }),
    }).sort({ startedAt: -1, transferId: -1 }).limit(query.limit + 1).lean();

    const event = await currentEvent(guest);
    if (!event?.syntheticDemo) throw denied();
    const settings = permissions(event);
    const d = guest.discovery;
    const available = new Set(d?.status === "Completed" && +d.expiresAt > Date.now() &&
      ["mock", "local_mock", "fastapi_mock"].includes(d.provider) ? jobs.provider.matches(d).map(m => m.id) : []);
    const items = rows.slice(0, query.limit).map(row => {
      const zip = row.downloadType === "zip";
      const enabled = zip ? settings.allowBulkDownloads : settings.allowIndividualDownloads;
      const reason = !enabled ? "Disabled by organiser" : row.status === "started" ? "Still preparing" :
        zip && row.matchIds.length > maxPhotos ? "Selection exceeds current limit" :
        !row.matchIds.every(id => available.has(id)) ? "Photo no longer available" : null;
      return { id: row.transferId, type: row.downloadType, status: row.status, startedAt: row.startedAt,
        count: row.requestedPhotoCount, delivered: row.deliveredPhotoCount, bytes: row.bytesTransferred,
        reason, repeatIds: reason ? [] : row.matchIds };
    });
    if (transferId && !items.length) throw missing();
    const last = items.at(-1);
    const next = rows.length > query.limit && last ? last.startedAt.toISOString() + "~" + last.id : null;
    res.json({ ok: true, data: transferId ? items[0] : { items, next, retentionDays } });
  };
}
