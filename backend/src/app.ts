import cors from "cors";
import express from "express";
import helmet from "helmet";
import type { SessionConfig } from "./config/session.ts";
import { authRoutes } from "./routes/auth.routes.ts";
import { handleError, logRequest, notFound } from "./middleware/http.ts";
import { apiRoutes } from "./routes/api.ts";

export function createApp(origin: string, ping: () => Promise<boolean>, config?: SessionConfig) {
  const app = express();
  app.disable("x-powered-by");
  app.use(logRequest);
  app.use(helmet({ strictTransportSecurity: config?.secure ? undefined : false }));
  app.use(cors({
    origin: [origin], credentials: true, methods: ["GET", "HEAD", "POST", "PATCH"],
    allowedHeaders: ["Content-Type", "X-EventLens-Request"],
  }));
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  }, apiRoutes(ping));
  if (config) app.use("/api/v1/auth", authRoutes(origin, config, ping));
  app.use(notFound);
  app.use(handleError);
  return app;
}
