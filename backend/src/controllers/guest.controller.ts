import type { RequestHandler } from "express";
import { Event, organiserView } from "../models/Event.ts";
import { HttpError } from "../middleware/http.ts";
import { found, owned } from "../services/event.service.ts";
import type { GuestLinks } from "../services/guest.service.ts";
import { qrPng } from "../services/qr.service.ts";
import { noFields } from "../validators/event.validator.ts";

export function guestController(links: GuestLinks, ping: () => Promise<boolean>) {
  const generate: RequestHandler = async (req, res) => {
    noFields.parse(req.body ?? {});
    const url = await links.generate(owned(res.locals.organiser._id, req.params.eventId));
    res.json({ ok: true, data: { url } });
  };
  const current: RequestHandler = async (req, res) => {
    const url = await links.current(owned(res.locals.organiser._id, req.params.eventId));
    res.json({ ok: true, data: { url } });
  };
  const disable: RequestHandler = async (req, res) => {
    noFields.parse(req.body ?? {});
    const event = await Event.findOneAndUpdate(owned(res.locals.organiser._id, req.params.eventId),
      { $set: { guestAccessEnabled: false }, $unset: { guestNonce: 1 } }, { returnDocument: "after" });
    res.json({ ok: true, data: organiserView(found(event)) });
  };
  const png: RequestHandler = async (req, res) => {
    const url = await links.current(owned(res.locals.organiser._id, req.params.eventId));
    res.attachment("eventlens-guest.png").type("png").send(qrPng(url));
  };
  const metadata: RequestHandler = async (req, res) => {
    res.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    if (!(await ping())) throw new HttpError(503, "Guest service unavailable.");
    res.json({ ok: true, data: await links.resolve(String(req.params.guestToken)) });
  };
  return { generate, current, disable, png, metadata };
}
