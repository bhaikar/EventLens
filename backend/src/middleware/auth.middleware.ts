import type { RequestHandler } from "express";
import { User, type Account } from "../models/User.ts";
import { HttpError } from "./http.ts";

declare global {
  namespace Express {
    interface Locals {
      organiser: Account;
    }
  }
}

export function protectWrites(origin: string, type: "application/json" | "multipart/form-data" = "application/json"): RequestHandler {
  return (req, _res, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      if (req.get("Origin") !== origin || req.get("X-EventLens-Request") !== "1") {
        throw new HttpError(403, "Request origin or CSRF header rejected.");
      }
      if (!req.is(type)) throw new HttpError(415, "Send " + type + ".");
    }
    next();
  };
}

export const requireOrganiser: RequestHandler = async (req, res, next) => {
  const { userId, expiresAt } = req.session;
  if (!userId || !expiresAt || expiresAt <= Date.now()) {
    throw new HttpError(401, "Please sign in again.");
  }
  const user = await User.findOne({ _id: userId, isActive: true });
  if (!user) throw new HttpError(401, "Please sign in again.");
  if (user.role !== "organiser") throw new HttpError(403, "Organiser access required.");
  res.locals.organiser = user;
  next();
};
