import type { RequestHandler, Response } from "express";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { log } from "../config/redis.ts";
import { HttpError } from "../middleware/http.ts";

// Record outcomes only. No URL, match key, session, address or exception text.
export const observeDownload: RequestHandler = (_req, res, next) => {
  log("guest_download_request");
  res.set({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
  res.once("close", () => {
    const status = res.statusCode;
    const outcome = res.locals.downloadFailure ? "failure" :
      !res.writableFinished ? "interrupted" : status >= 500 ? "failure" :
      status === 404 ? "missing" : status >= 400 ? "denied" : "completed";
    log("guest_download_" + outcome, { status });
  });
  next();
};

export const demoFilename = (position: number) =>
  "EventLens-Demo-Photo-" + String(position).padStart(3, "0") + ".webp";

export async function deliverDownload(res: Response, source: Readable, bytes: number, position: number) {
  if (res.destroyed) {
    source.destroy();
    return;
  }
  const filename = demoFilename(position);
  const onError = (err: NodeJS.ErrnoException) => {
    if (err.code !== "ERR_STREAM_PREMATURE_CLOSE" && err.code !== "ECONNRESET") res.locals.downloadFailure = true;
  };
  source.once("error", onError);
  try {
    res.locals.transferBytes = bytes;
    res.set({
      "Content-Type": "image/webp",
      "Content-Disposition": 'attachment; filename="' + filename + '"',
      "Content-Length": String(bytes),
      "Access-Control-Expose-Headers": "Content-Disposition, Retry-After",
      "Cross-Origin-Resource-Policy": "same-site",
    });
    await pipeline(source, res);
  } catch {
    if (!res.destroyed) res.destroy();
  } finally {
    source.off("error", onError);
    source.destroy();
  }
}

// The renderer returns a small, fixed-size synthetic WebP. Slices share memory.
export function checkDemoImage(image: Buffer) {
  if (image.length > 512 * 1024 || image.toString("ascii", 0, 4) !== "RIFF" ||
      image.toString("ascii", 8, 12) !== "WEBP") {
    throw new HttpError(503, "Demo photo unavailable.");
  }
}

export function demoDownload(res: Response, image: Buffer, position: number) {
  checkDemoImage(image);
  function* chunks() {
    for (let i = 0; i < image.length; i += 16384) yield image.subarray(i, i + 16384);
  }
  return deliverDownload(res, Readable.from(chunks(), { objectMode: false }), image.length, position);
}
