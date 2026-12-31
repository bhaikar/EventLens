import { DownloadActivity } from "../models/DownloadActivity.ts";
import type { RequestHandler } from "express";
import { Photo } from "../models/Photo.ts";
import { Event, organiserView } from "../models/Event.ts";
import { found, listEvents, owned } from "../services/event.service.ts";
import { createEvent, editEvent, listQuery, noFields } from "../validators/event.validator.ts";

export const create: RequestHandler = async (req, res) => {
  const event = await Event.create({ ...createEvent.parse(req.body), ownerId: res.locals.organiser._id });
  res.status(201).json({ ok: true, data: organiserView(event) });
};

export const list: RequestHandler = async (req, res) => {
  res.json({ ok: true, data: await listEvents(res.locals.organiser._id, listQuery.parse(req.query)) });
};

export const detail: RequestHandler = async (req, res) => {
  const where = owned(res.locals.organiser._id, req.params.eventId);
  res.json({ ok: true, data: organiserView(found(await Event.findOne(where))) });
};

export const update: RequestHandler = async (req, res) => {
  const where = owned(res.locals.organiser._id, req.params.eventId);
  const fields = editEvent.parse(req.body);
  const options = { returnDocument: "after" as const, runValidators: true };
  // Extending an expired invitation must never bring its old QR code back to life.
  const now = new Date();
  const changingExpiry = fields.guestLinkExpiresAt !== undefined;
  let event = await Event.findOneAndUpdate(changingExpiry ? {
    ...where, $or: [{ guestLinkExpiresAt: null }, { guestLinkExpiresAt: { $gt: now } }],
  } : where, { $set: fields }, options);
  if (!event && changingExpiry) {
    event = await Event.findOneAndUpdate({ ...where, guestLinkExpiresAt: { $lte: now } },
      { $set: { ...fields, guestAccessEnabled: false }, $unset: { guestNonce: 1 } }, options);
  }
  res.json({ ok: true, data: organiserView(found(event)) });
};

export function transition(status: "Published" | "Archived"): RequestHandler {
  return async (req, res) => {
    noFields.parse(req.body ?? {});
    const where = owned(res.locals.organiser._id, req.params.eventId);
    const change = status === "Archived"
      ? { $set: { status, guestAccessEnabled: false }, $unset: { guestNonce: 1 } }
      : { $set: { status } };
    const event = await Event.findOneAndUpdate(where, change, { returnDocument: "after" });
    res.json({ ok: true, data: organiserView(found(event)) });
  };
}

export const remove: RequestHandler = async (req, res) => {
  noFields.parse(req.body ?? {});
  const where = owned(res.locals.organiser._id, req.params.eventId);
  found(await Event.findOneAndDelete(where));
  await Photo.updateMany({ eventId: where._id, ownerId: where.ownerId }, { deletePending: true });
  await DownloadActivity.deleteMany({ eventId: where._id });
  res.json({ ok: true, data: { deleted: true } });
};
