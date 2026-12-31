import { history } from "../controllers/history.controller.ts";
import { observeZip, zipSettings } from "../services/guestZip.service.ts";
import { z } from "zod";
import { observeDownload } from "../services/guestDownload.service.ts";
import { json, Router } from "express";
import { rateLimit } from "express-rate-limit";
import { protectWrites } from "../middleware/auth.middleware.ts";
import { guestAuth, requireParticipation } from "../middleware/guestAuth.middleware.ts";
import { HttpError } from "../middleware/http.ts";
import { portalController } from "../controllers/portal.controller.ts";
import type { GuestLinks } from "../services/guest.service.ts";
import type { DiscoveryQueue } from "../queues/discovery.queue.ts";

export function portalRoutes(origin: string, secure: boolean, links: GuestLinks, ping: () => Promise<boolean>, jobs?: DiscoveryQueue) {
  const router = Router();
  const settings = zipSettings.parse(process.env);
  const controller = portalController(links, secure, jobs, settings);
  const throttle = (limit: number) => rateLimit({ limit, windowMs: 60000, legacyHeaders: false, standardHeaders: "draft-8",
    message: { ok: false, error: "Please wait a minute and try again." } });
  const archive = "/guest-photos/download-zip";
  router.post(archive, observeZip, throttle(settings.GUEST_ZIP_IP_LIMIT));
  const download = "/guest-photos/:matchId/download";
  const limit = z.coerce.number().int().min(1).max(10000);
  router.head(download, (_req, res) => { res.sendStatus(405); });
  router.get(download, observeDownload, throttle(limit.parse(process.env.GUEST_DOWNLOAD_IP_LIMIT ?? 60)));
  router.use(["/guest-sessions", "/guest-consent", "/guest-gallery", "/guest-photos", "/guest-discovery", "/guest-downloads"],
    throttle(360), protectWrites(origin), json({ limit: "2kb" }), async (_req, res, next) => {
      res.set({ "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, noarchive" });
      if (!await ping()) throw new HttpError(503, "Guest service unavailable.");
      next();
    });
  router.post("/guest-sessions/check", controller.check);
  router.post("/guest-sessions", throttle(30), controller.create);
  router.delete("/guest-sessions/me", controller.logout);
  router.delete("/guest-sessions/data", controller.erase);
  router.use(["/guest-sessions", "/guest-consent", "/guest-gallery", "/guest-photos", "/guest-discovery", "/guest-downloads"], guestAuth(!!jobs));
  router.get("/guest-sessions/me", controller.me);
  router.get("/guest-consent", controller.me);
  router.post("/guest-consent", controller.consent);
  router.post("/guest-consent/withdraw", controller.withdraw);
  router.use(["/guest-gallery", "/guest-photos", "/guest-discovery", "/guest-downloads"], requireParticipation);
  router.post("/guest-discovery", throttle(30), controller.start);
  router.get("/guest-discovery/:requestId", controller.status);
  router.delete("/guest-discovery/:requestId", controller.cancel);
  if (jobs) {
    const handler = history(jobs, settings.GUEST_ZIP_MAX_PHOTOS);
    router.use("/guest-downloads", throttle(90));
    router.route("/guest-downloads/history{/:activityId}").get(handler).delete(handler);
  }
  router.get("/guest-gallery", controller.gallery);
  router.post(archive, rateLimit({
    limit: settings.GUEST_ZIP_SESSION_LIMIT, windowMs: 60000, standardHeaders: "draft-8", legacyHeaders: false,
    keyGenerator: (_req, res) => res.locals.guest._id.toString(),
    message: { ok: false, error: "Please wait a minute before requesting another ZIP." },
  }), controller.archive);
  router.get(download, rateLimit({
    limit: limit.parse(process.env.GUEST_DOWNLOAD_SESSION_LIMIT ?? 12),
    windowMs: 60000, standardHeaders: "draft-8", legacyHeaders: false,
    keyGenerator: (_req, res) => res.locals.guest._id.toString(),
    message: { ok: false, error: "Please wait a minute before downloading again." },
  }), controller.download);
  router.get("/guest-gallery/:matchId/:kind", controller.gallery);
  router.delete("/guest-gallery/:matchId", controller.gallery);
  router.post("/guest-gallery/:matchId/report", controller.gallery);
  return router;
}
