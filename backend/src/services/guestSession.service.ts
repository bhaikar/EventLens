import { createHash, randomBytes } from "node:crypto";
import type { Request } from "express";
import { notice } from "../config/guest.ts";
import { Event, type EventDoc } from "../models/Event.ts";
import { active, GuestSession, validNotice, type Guest } from "../models/GuestSession.ts";
import { HttpError } from "../middleware/http.ts";

export const cookie = "eventlens.guest";
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const opaque = () => randomBytes(32).toString("base64url");
export const denied = () => new HttpError(401, "Guest session unavailable. Open the invitation again.");

export async function readGuest(req: Request) {
  const token = req.headers.cookie?.split(/;\s*/).find(v => v.startsWith(cookie + "="))?.slice(cookie.length + 1);
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  const guest = await GuestSession.findOne({ sessionTokenHash: digest(token), ...active() });
  const context = req.get("X-EventLens-Context");
  if (context && context !== guest?.context) throw denied();
  if (guest && +guest.lastAccessedAt < Date.now() - 60000) {
    await GuestSession.updateOne({ _id: guest._id, ...active() }, { lastAccessedAt: new Date() });
  }
  return guest;
}

export function live(event: EventDoc | null, version: string) {
  return !!(event?.guestNonce && event.status === "Published" && event.guestAccessEnabled &&
    (!event.guestLinkExpiresAt || +event.guestLinkExpiresAt > Date.now()) && digest(event.guestNonce) === version);
}

export async function currentEvent(guest: Guest) {
  const event = await Event.findById(guest.eventId).select("+guestNonce");
  if (!live(event, guest.invitationVersion)) return null;
  return event;
}

export function safeSession(guest: Guest, demo: boolean) {
  const consent = validNotice(guest) ? guest.consent.status : "Pending";
  const d = guest.discovery;
  return { context: guest.context, expiresAt: guest.expiresAt, consent, notice, demo,
    discovery: demo && consent === "Accepted" && d && +d.expiresAt > Date.now()
      ? { id: d.key, status: d.status, persona: d.persona, count: d.matches.filter(m => m.status === "Available").length }
      : null };
}
