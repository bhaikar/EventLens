import { json, Router } from "express";
import { sessions, type SessionConfig } from "../config/session.ts";
import { protectWrites, requireOrganiser } from "../middleware/auth.middleware.ts";
import { authLimit } from "../middleware/rateLimit.middleware.ts";
import * as auth from "../controllers/auth.controller.ts";

export function authRoutes(origin: string, config: SessionConfig, ping: () => Promise<boolean>) {
  const router = Router();
  router.use(protectWrites(origin));
  router.use(json({ limit: "8kb" }));
  router.post("/login", authLimit(10));
  router.post("/register", authLimit(10));
  router.use(sessions(config, ping));
  router.post("/register", auth.register);
  router.post("/login", auth.login(config));
  router.post("/logout", auth.logout(config));
  router.get("/me", requireOrganiser, auth.me);
  router.patch("/profile", requireOrganiser, auth.updateProfile);
  return router;
}
