import { downloadAnalytics, updateDownloads } from "../controllers/downloadAnalytics.controller.ts";
import { createDemo, guestAnalytics } from "../controllers/guestAnalytics.controller.ts";
import { Router, json, type RequestHandler } from "express";
import { protectWrites, requireOrganiser } from "../middleware/auth.middleware.ts";
import * as events from "../controllers/event.controller.ts";
import type { guestController } from "../controllers/guest.controller.ts";

export function eventRoutes(origin: string, session: RequestHandler, guest: ReturnType<typeof guestController>, demo: boolean) {
  const router = Router();
  router.use(protectWrites(origin), session, requireOrganiser, json({ limit: "16kb" }));
  router.route("/").post(events.create).get(events.list);
  router.get("/demo/config", (_req, res) => { res.json({ ok: true, data: { enabled: demo } }); });
  if (demo) router.post("/demo", createDemo);
  router.get("/:eventId/download-analytics", downloadAnalytics);
  router.patch("/:eventId/download-settings", updateDownloads);
  router.get("/:eventId/guest-analytics", guestAnalytics);
  router.route("/:eventId").get(events.detail).patch(events.update).delete(events.remove);
  router.post("/:eventId/publish", events.transition("Published"));
  router.post("/:eventId/archive", events.transition("Archived"));
  router.route("/:eventId/guest-link").post(guest.generate).get(guest.current).delete(guest.disable);
  router.get("/:eventId/qr.png", guest.png);
  return router;
}
