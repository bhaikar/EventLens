import { notice } from "../config/guest.ts";
import type { RequestHandler } from "express";
import { Event, organiserView } from "../models/Event.ts";
import { GuestSession } from "../models/GuestSession.ts";
import { found, owned } from "../services/event.service.ts";
import { digest, live } from "../services/guestSession.service.ts";
import { noFields } from "../validators/event.validator.ts";

export const createDemo: RequestHandler = async (req, res) => {
  noFields.parse(req.body);
  const event = await Event.create({ ownerId: res.locals.organiser._id, syntheticDemo: true,
    name: "Skyline Balloon Festival", venue: "Cedar Valley", eventDate: "2030-09-14",
    category: "Festival", coverTheme: "Sunset", showVenueToGuests: true,
    description: "Local discovery demo · Fictional guest profiles and illustrated scenes only." });
  res.status(201).json({ ok: true, data: organiserView(event) });
};

export const guestAnalytics: RequestHandler = async (req, res) => {
  const where = owned(res.locals.organiser._id, req.params.eventId);
  const event = found(await Event.findOne(where).select("+guestNonce"));
  const version = digest(event.guestNonce ?? "");
  const count = (field: string, value: string) => ({ $sum: { $cond: [{ $eq: [field, value] }, 1, 0] } });
  const [totals] = await GuestSession.aggregate([
    { $match: { eventId: event._id, expiresAt: { $gt: new Date() } } },
    { $group: { _id: null, sessions: { $sum: 1 },
      active: { $sum: { $cond: [{ $and: [live(event, version), { $eq: ["$invitationVersion", version] },
        { $eq: ["$status", "Active"] }] }, 1, 0] } },
      accepted: { $sum: { $cond: [{ $and: [{ $eq: ["$consent.status", "Accepted"] },
        { $eq: ["$consent.version", notice.version] }, { $eq: ["$consent.purpose", notice.purpose] },
        { $gt: ["$consent.expiresAt", new Date()] }] }, 1, 0] } },
      declined: count("$consent.status", "Declined"),
      withdrawn: count("$consent.status", "Withdrawn"), completed: { $sum: "$completed" },
      failed: { $sum: "$failed" }, reports: { $sum: "$reports" } } }, { $project: { _id: 0 } },
  ]);
  res.json({ ok: true, data: totals ?? { sessions: 0, active: 0, accepted: 0, declined: 0,
    withdrawn: 0, completed: 0, failed: 0, reports: 0 } });
};
