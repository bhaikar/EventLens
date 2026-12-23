import { Router } from "express";
import pkg from "../../package.json" with { type: "json" };

export function apiRoutes(ping: () => Promise<boolean>) {
  const router = Router();
  router.get("/health", (_req, res) => {
    res.json({ ok: true, data: { status: "running" } });
  });

  router.get("/health/db", async (_req, res) => {
    if (!(await ping())) {
      res.status(503).json({ ok: false, error: "Database unavailable" });
      return;
    }
    res.json({ ok: true, data: { status: "connected" } });
  });

  router.get("/v1", (_req, res) => {
    res.json({
      ok: true,
      data: { name: "EventLens AI", version: pkg.version, status: "running" },
    });
  });
  return router;
}
