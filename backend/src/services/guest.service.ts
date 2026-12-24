import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Event, type EventDoc } from "../models/Event.ts";
import { HttpError } from "../middleware/http.ts";
import { found, type owned } from "./event.service.ts";

type OwnerFilter = ReturnType<typeof owned>;

export function guestLinks(origin: string, secret: string) {
  // A purpose-specific key signs random nonces. No usable link is stored in MongoDB.
  const key = createHmac("sha256", secret).update("EventLens guest links v1").digest();
  const sign = (nonce: string) => createHmac("sha256", key).update(nonce).digest("base64url");
  const published = () => ({
    status: "Published" as const,
    $or: [{ guestLinkExpiresAt: null }, { guestLinkExpiresAt: { $gt: new Date() } }],
  });

  function url(event: EventDoc) {
    if (!event.guestNonce) throw new HttpError(409, "Generate a guest link first.");
    return origin + "/e/" + event.guestNonce + "." + sign(event.guestNonce);
  }

  async function inactive(where: OwnerFilter): Promise<never> {
    found(await Event.findOne(where));
    throw new HttpError(409, "Publish the event and check guest access and expiry.");
  }

  async function invitation(token: string) {
    const invalid = () => new HttpError(404, "Guest link unavailable.");
    const match = /^([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43})$/.exec(token);
    if (!match || !timingSafeEqual(Buffer.from(match[2]!), Buffer.from(sign(match[1]!)))) throw invalid();
    const event = await Event.findOne({ guestNonce: match[1], ...published(), guestAccessEnabled: true })
      .select("+guestNonce");
    if (!event) throw invalid();
    return event;
  }

  return {
    invitation,
    async generate(where: OwnerFilter) {
      // One atomic replacement also revokes any previous code. Never race an archive.
      const event = await Event.findOneAndUpdate(
        { ...where, ...published() },
        { $set: { guestAccessEnabled: true, guestNonce: randomBytes(32).toString("base64url") } },
        { returnDocument: "after" },
      ).select("+guestNonce");
      return event ? url(event) : inactive(where);
    },
    async current(where: OwnerFilter) {
      const event = await Event.findOne({ ...where, ...published(), guestAccessEnabled: true }).select("+guestNonce");
      return event ? url(event) : inactive(where);
    },
    async resolve(token: string) {
      const event = await invitation(token);
      return {
        name: event.name, eventDate: event.eventDate, coverTheme: event.coverTheme,
        access: "Active", ...(event.showVenueToGuests && { venue: event.venue }),
      };
    },
  };
}

export type GuestLinks = ReturnType<typeof guestLinks>;
