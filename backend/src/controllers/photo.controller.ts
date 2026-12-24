import { temporary } from "../services/temporary.ts";
import { z } from "zod";
import { pipeline } from "node:stream/promises";
import type { RequestHandler, Request, Response } from "express";
import multer from "multer";
import { HttpError } from "../middleware/http.ts";
import { photoView } from "../models/Photo.ts";
import { Event } from "../models/Event.ts";
import { owned, found } from "../services/event.service.ts";
import type { Photos, Scope } from "../services/photo.service.ts";
import { photoList, selection } from "../validators/photo.validator.ts";
import { noFields } from "../validators/event.validator.ts";

declare global {
  namespace Express {
    interface Locals { photoScope: Scope }
  }
}

export const requireEvent: RequestHandler = async (req, res, next) => {
  const where = owned(res.locals.organiser._id, req.params.eventId);
  found(await Event.findOne(where).select("_id"));
  res.locals.photoScope = { ownerId: where.ownerId, eventId: where._id };
  next();
};

function receive(req: Request, res: Response, dir: string, maxBytes: number) {
  return new Promise<Express.Multer.File>((resolve, reject) => {
    const parse = multer({ dest: dir, limits: { files: 1, fields: 0, parts: 2, fileSize: maxBytes + 1 } }).single("photo");
    parse(req, res, error => {
      if (error?.code === "LIMIT_FILE_SIZE" || (req.file && req.file.size > maxBytes)) {
        reject(new HttpError(413, "Photograph exceeds the file size limit."));
      } else if (error || !req.file || !req.file.size) {
        reject(new HttpError(400, "Send one photograph in the photo field."));
      } else resolve(req.file);
    });
  });
}

export function photoController(photos: Photos) {
  const list: RequestHandler = async (req, res) => {
    const q = photoList.parse(req.query);
    const data = await photos.list(res.locals.photoScope, q.page, q.limit, q.sort === "oldest" ? 1 : -1, q.status);
    res.json({ ok: true, data });
  };
  const upload: RequestHandler = async (req, res) => {
    const data = await photos.limited(() => temporary(async dir => {
      const start = performance.now();
      const file = await receive(req, res, dir, photos.limits.maxBytes);
      const received = performance.now();
      const result = await photos.upload(res.locals.photoScope, file, () => res.destroyed || req.aborted);
      res.set('Server-Timing', 'receive;dur=' + (received - start).toFixed(2) + ', validateStore;dur=' + (performance.now() - received).toFixed(2));
      return result;
    }));
    res.status(202).json({ ok: true, data });
  };
  const byId = (req: Request, res: Response) => photos.find(res.locals.photoScope, String(req.params.photoId));
  const detail: RequestHandler = async (req, res) => {
    res.json({ ok: true, data: photoView(await byId(req, res)) });
  };
  const retry: RequestHandler = async (req, res) => {
    noFields.parse(req.body ?? {});
    const photo = await byId(req, res);
    const data = await photos.limited(() => photos.retry(res.locals.photoScope, photo.id));
    res.status(202).json({ ok: true, data });
  };
  const remove: RequestHandler = async (req, res) => {
    let ids: string[];
    if (req.params.photoId) {
      noFields.parse(req.body ?? {});
      ids = [(await byId(req, res)).id];
    } else ids = selection.parse(req.body).ids;
    const result = await photos.remove(res.locals.photoScope, ids);
    res.status(result.pending ? 202 : 200).json({ ok: true, data: result });
  };
  function media(kind: "thumbnail" | "preview" | "download"): RequestHandler {
    return async (req, res) => {
      const photo = await byId(req, res);
      const original = kind === "download";
      if (photo.uploadStatus !== "Completed" || (!original && photo.processingStatus !== "Ready")) {
        throw new HttpError(409, "Photograph is not ready.");
      }
      const key = original ? photo.storageKey : kind === "thumbnail" ? photo.thumbnailKey : photo.previewKey;
      const body = await photos.storage.stream(key);
      res.set("Cache-Control", "private, no-store");
      res.set("Cross-Origin-Resource-Policy", "same-site");
      if (original) res.attachment(photo.originalFileName);
      res.type(original ? photo.mimeType : "image/webp");
      await pipeline(body, res);
    };
  }
  const status: RequestHandler = async (req, res) => {
    const q = z.strictObject({ ids: z.string().max(2499).optional() }).parse(req.query);
    const ids = q.ids ? selection.parse({ ids: q.ids.split(",") }).ids : [];
    res.json({ ok: true, data: await photos.status(res.locals.photoScope, ids) });
  };
  return { status, list, upload, retry, detail, remove, media };
}
