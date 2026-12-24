import { portalRoutes } from "./routes/portal.routes.ts";
import type { DiscoveryQueue } from "./queues/discovery.queue.ts";
import { guestConfig } from "./config/guest.ts";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { sessions, type SessionConfig } from "./config/session.ts";
import { guestController } from "./controllers/guest.controller.ts";
import { guestLinks } from "./services/guest.service.ts";
import { eventRoutes } from "./routes/event.routes.ts";
import { authRoutes } from "./routes/auth.routes.ts";
import { handleError, logRequest, notFound } from "./middleware/http.ts";
import { photoRoutes } from "./routes/photo.routes.ts";
import type { Photos } from "./services/photo.service.ts";
import { apiRoutes } from "./routes/api.ts";

export function createApp(origin: string, ping: () => Promise<boolean>, config?: SessionConfig, publicUrl = origin, photos?: Photos, discovery?: DiscoveryQueue) {
  const app = express();
  app.disable("x-powered-by");
  app.use(logRequest);
  app.use(helmet({ strictTransportSecurity: config?.secure ? undefined : false }));
  app.use(cors({
    origin: [origin], credentials: true, methods: ["GET", "HEAD", "POST", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "X-EventLens-Request", "X-EventLens-Context"],
  }));
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  }, apiRoutes(ping));
  if (config) {
    const session = sessions(config, ping);
    const links = guestLinks(publicUrl, config.secret);
    const guest = guestController(links, ping);
    const demo = !config.secure && guestConfig().enabled ? discovery : undefined;
    app.use("/api/v1", portalRoutes(origin, config.secure, links, ping, demo));
    app.use("/api/v1/auth", authRoutes(origin, config, session));
    if (photos) app.use("/api/v1/events/:eventId/photos", photoRoutes(origin, session, photos));
    app.use("/api/v1/events", eventRoutes(origin, session, guest, !!demo));
    app.get("/api/v1/guest/:guestToken", guest.metadata);
  }
  app.use(notFound);
  app.use(handleError);
  return app;
}
