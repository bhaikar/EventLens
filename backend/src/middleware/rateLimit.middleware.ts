import { rateLimit } from "express-rate-limit";

export function authLimit(limit: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { ok: false, error: "Too many attempts. Try again in 15 minutes." },
  });
}
