import { once } from "node:events";
import { finished } from "node:stream/promises";
import type { RequestHandler, Response } from "express";
import { Zip, ZipPassThrough } from "fflate";
import { z } from "zod";
import { log } from "../config/redis.ts";
import { HttpError } from "../middleware/http.ts";
import { checkDemoImage, demoFilename } from "./guestDownload.service.ts";

const integer = (fallback: number, maximum: number) =>
  z.coerce.number().int().positive().max(maximum).default(fallback);

export const zipSettings = z.object({
  GUEST_ZIP_MAX_PHOTOS: integer(10, 10),
  GUEST_ZIP_MAX_SOURCE_BYTES: integer(5242880, 5242880),
  GUEST_ZIP_MAX_OUTPUT_BYTES: integer(5259264, 5259264),
  GUEST_ZIP_SESSION_LIMIT: integer(3, 10000),
  GUEST_ZIP_IP_LIMIT: integer(15, 10000),
  GUEST_ZIP_MAX_CONCURRENT: integer(1, 4),
  GUEST_ZIP_TIMEOUT_MS: integer(20000, 30000),
});
type Settings = z.infer<typeof zipSettings>;

const selection = z.strictObject({ matchIds: z.array(z.uuidv4()).nonempty() });
export function selectedIds(body: unknown, max: number) {
  const data = selection.safeParse(body);
  if (!data.success || new Set(data.data.matchIds).size !== data.data.matchIds.length) {
    throw new HttpError(400, "Choose distinct demo photos.");
  }
  if (data.data.matchIds.length > max) throw new HttpError(413, "Too many photos.");
  return data.data.matchIds;
}

export const observeZip: RequestHandler = (_req, res, next) => {
  res.set({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
  log("guest_zip_request");
  res.once("close", () => {
    const status = res.statusCode;
    const outcome = res.locals.zipFailure ? "failed" : !res.writableFinished ? "interrupted" :
      status >= 500 ? "failed" : status >= 400 ? "denied" : "completed";
    log("guest_zip_" + outcome, { status });
  });
  next();
};

type Selection = {
  ids: string[];
  accept?: () => Promise<void>;
  verify: (ids: string[]) => Promise<void>;
  render: (id: string) => Promise<Buffer | null>;
};

// ZipPassThrough uses STORE. Drain each synchronous batch before pushing more input.
async function produce(res: Response, settings: Settings, plan: Selection, signal: AbortSignal) {
  let sourceBytes = 0;
  let outputBytes = 0;
  let final = false;
  const chunks: Uint8Array[] = [];
  const zip = new Zip((error, data, last) => {
    if (error) throw error;
    outputBytes += data.length;
    if (outputBytes > settings.GUEST_ZIP_MAX_OUTPUT_BYTES) throw new HttpError(413, "Archive too large.");
    chunks.push(data);
    final = last;
  });
  async function flush() {
    for (const chunk of chunks) {
      signal.throwIfAborted();
      if (!res.headersSent) res.set({
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="EventLens-Demo-Photos.zip"',
        "Cross-Origin-Resource-Policy": "same-site",
      });
      if (!res.write(chunk)) await once(res, "drain", { signal });
    }
    chunks.length = 0;
  }
  try {
    await plan.verify(plan.ids);
    signal.throwIfAborted();
    await plan.accept?.();
    signal.throwIfAborted();
    log("guest_zip_started", { count: plan.ids.length });
    for (const [index, id] of plan.ids.entries()) {
      signal.throwIfAborted();
      if (index) await plan.verify([id]);
      signal.throwIfAborted();
      const image = await plan.render(id);
      signal.throwIfAborted();
      if (!image) throw new HttpError(404, "Demo result unavailable.");
      checkDemoImage(image);
      sourceBytes += image.length;
      if (sourceBytes > settings.GUEST_ZIP_MAX_SOURCE_BYTES) throw new HttpError(413, "Selection too large.");
      await plan.verify([id]);
      signal.throwIfAborted();
      const entry = new ZipPassThrough(demoFilename(index + 1));
      entry.mtime = new Date(2000, 0, 1);
      zip.add(entry);
      for (let offset = 0; offset < image.length; offset += 16384) {
        signal.throwIfAborted();
        entry.push(image.subarray(offset, offset + 16384), offset + 16384 >= image.length);
        await flush();
      }
    }
    await plan.verify(plan.ids);
    signal.throwIfAborted();
    zip.end();
    if (!final) throw Error("Incomplete ZIP");
    await flush();
    res.locals.transferBytes = outputBytes;
    res.end();
    await finished(res, { cleanup: true });
  } finally {
    chunks.length = 0;
    zip.terminate();
  }
}

export function zipSender(settings: Settings) {
  let active = 0;
  return async (res: Response, plan: Selection) => {
    if (res.destroyed) return;
    if (active >= settings.GUEST_ZIP_MAX_CONCURRENT) {
      res.set("Retry-After", "2");
      throw new HttpError(429, "Another archive is being prepared. Please retry.");
    }
    active++;
    const controller = new AbortController();
    const interrupt = () => { if (!res.writableFinished) controller.abort(); };
    res.once("close", interrupt);
    const timer = setTimeout(() => controller.abort(new HttpError(503, "Archive timed out.")),
      settings.GUEST_ZIP_TIMEOUT_MS);
    const { signal } = controller;
    const stopped = new Promise<never>((_, reject) =>
      signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
    try {
      await Promise.race([produce(res, settings, plan, signal), stopped]);
    } catch (error) {
      if (res.destroyed) return;
      if (!res.headersSent) throw error;
      res.locals.zipFailure = true;
      res.destroy();
    } finally {
      clearTimeout(timer);
      res.off("close", interrupt);
      active--;
      log("guest_zip_cleanup", { active });
    }
  };
}
