import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const logRequest: RequestHandler = (req, res, next) => {
  const start = performance.now();
  res.on("finish", () => {
    // Log only known route patterns. URLs and query strings may contain private data.
    const route = req.route?.path ?? "unmatched";
    const ms = Math.round(performance.now() - start);
    console.info(`${req.method} ${route} ${res.statusCode} ${ms}ms`);
  });
  next();
};

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ ok: false, error: "Route not found" });
};

export const handleError: ErrorRequestHandler = (err, _req, res, _next) => {
  if (res.headersSent) {
    res.end();
    return;
  }
  let status = 500;
  let error = "Internal server error";
  if (err instanceof HttpError) {
    status = err.status;
    error = err.message;
  } else if (err instanceof ZodError) {
    status = 400;
    const issue = err.issues[0];
    error = issue?.code === "unrecognized_keys" ? "Unexpected account fields."
      : issue?.message ?? "Invalid account details.";
  } else if (err?.status === 413) {
    status = 413;
    error = "Request body too large.";
  } else if (err?.status === 400 || err?.status === 415) {
    status = err.status;
    error = "Invalid JSON request.";
  } else if (err instanceof Error && /^(Mongo|Mongoose)/.test(err.name)) {
    status = 503;
    error = "Account service unavailable.";
  } else {
    console.error("Unexpected request error");
  }
  res.status(status).json({ ok: false, error });
};
