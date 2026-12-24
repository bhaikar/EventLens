import type { RequestHandler } from "express";
import { HttpError } from "./http.ts";
import { currentEvent, denied, readGuest } from "../services/guestSession.service.ts";
import { validNotice, type Guest } from "../models/GuestSession.ts";

declare global {
  namespace Express {
    interface Locals { guest: Guest; demo: boolean }
  }
}

export function guestAuth(enabled: boolean): RequestHandler {
  return async (req, res, next) => {
    const guest = await readGuest(req);
    if (!guest) throw denied();
    const event = await currentEvent(guest);
    if (!event) throw denied();
    res.locals.guest = guest;
    res.locals.demo = enabled && event.syntheticDemo;
    next();
  };
}

export const requireParticipation: RequestHandler = (_req, res, next) => {
  const { guest, demo } = res.locals;
  if (!demo || !validNotice(guest) || guest.consent.status !== "Accepted") {
    throw new HttpError(403, "Current demonstration consent required.");
  }
  next();
};
