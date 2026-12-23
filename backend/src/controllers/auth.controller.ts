import type { RequestHandler } from "express";
import { publicUser } from "../models/User.ts";
import * as schema from "../validators/auth.validator.ts";
import * as auth from "../services/auth.service.ts";
import { cookieName, type SessionConfig } from "../config/session.ts";
import { HttpError } from "../middleware/http.ts";

export const register: RequestHandler = async (req, res) => {
  const { fullName, email, password } = schema.registration.parse(req.body);
  const user = await auth.register(fullName, email, password);
  res.status(201).json({ ok: true, data: publicUser(user) });
};

function persist(action: (done: (error?: unknown) => void) => void) {
  return new Promise<void>((resolve, reject) => {
    action((error) => error ? reject(new HttpError(503, "Session service unavailable.")) : resolve());
  });
}

export function login(config: SessionConfig): RequestHandler {
  return async (req, res) => {
    const { email, password } = schema.login.parse(req.body);
    const user = await auth.authenticate(email, password);
    await persist((done) => req.session.regenerate(done));
    req.session.userId = user.id;
    req.session.expiresAt = Date.now() + config.maxAge;
    await persist((done) => req.session.save(done));
    res.json({ ok: true, data: publicUser(user) });
  };
}

export function logout(config: SessionConfig): RequestHandler {
  return async (req, res) => {
    await persist((done) => req.session.destroy(done));
    res.clearCookie(cookieName, { path: "/", sameSite: "lax", secure: config.secure, httpOnly: true });
    res.json({ ok: true, data: { signedOut: true } });
  };
}

export const me: RequestHandler = (_req, res) => {
  res.json({ ok: true, data: publicUser(res.locals.organiser) });
};

export const updateProfile: RequestHandler = async (req, res) => {
  const { fullName } = schema.profile.parse(req.body);
  const user = res.locals.organiser;
  user.fullName = fullName;
  await user.save();
  res.json({ ok: true, data: publicUser(user) });
};
