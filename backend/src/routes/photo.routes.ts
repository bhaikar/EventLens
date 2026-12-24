import { json, Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { photoController, requireEvent } from "../controllers/photo.controller.ts";
import { protectWrites, requireOrganiser } from "../middleware/auth.middleware.ts";
import type { Photos } from "../services/photo.service.ts";

export function photoRoutes(origin: string, session: RequestHandler, photos: Photos) {
  const router = Router({ mergeParams: true });
  const controller = photoController(photos);
  const throttle = rateLimit({
    windowMs: 60_000, limit: 240, standardHeaders: "draft-8", legacyHeaders: false,
    keyGenerator: (_req, res) => res.locals.organiser.id,
    message: { ok: false, error: "Too many uploads. Retry in one minute." },
  });
  router.use(session, requireOrganiser, requireEvent);
  router.post("/", protectWrites(origin, "multipart/form-data"), throttle, controller.upload);
  router.use(protectWrites(origin), json({ limit: "8kb" }));
  router.get("/", controller.list);
  router.delete("/", controller.remove);
  router.get("/processing-status", controller.status);
  router.get("/:photoId", controller.detail);
  router.delete("/:photoId", controller.remove);
  router.post("/:photoId/retry", throttle, controller.retry);
  for (const kind of ["thumbnail", "preview", "download"] as const) {
    router.get("/:photoId/" + kind, controller.media(kind));
  }
  return router;
}
