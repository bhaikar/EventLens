import { permissions, track } from "../services/activity.service.ts";
import { DownloadActivity } from "../models/DownloadActivity.ts";
import { selectedIds, zipSender, zipSettings } from "../services/guestZip.service.ts";
import { demoDownload } from "../services/guestDownload.service.ts";
import { providerName } from "../providers/simulation.ts";
import { randomUUID } from "node:crypto";
import type { RequestHandler, Response } from "express";
import { z } from "zod";
import { guestConfig, notice } from "../config/guest.ts";
import { active, GuestSession, permitted, validNotice, type Guest } from "../models/GuestSession.ts";
import { HttpError } from "../middleware/http.ts";
import { cookie, currentEvent, denied, digest, opaque, readGuest, safeSession } from "../services/guestSession.service.ts";
import type { GuestLinks } from "../services/guest.service.ts";
import type { DiscoveryQueue } from "../queues/discovery.queue.ts";
import { noFields } from "../validators/event.validator.ts";

const invitation = z.strictObject({ token: z.string().length(87) });
const decision = z.strictObject({ status: z.enum(["Accepted", "Declined"]), version: z.literal(notice.version) });
const persona = z.strictObject({ persona: z.enum(["Mira", "Leo", "Noor"]) });
const missing = () => new HttpError(404, "Demo result unavailable.");
const scope = (guest: Guest) => ({ _id: guest._id, eventId: guest.eventId, ...active() });
const changed = () => new HttpError(409, "Participation changed. Refresh to continue.");
const ok = (res: Response, data: unknown) => { res.json({ ok: true, data }); };

export function portalController(links: GuestLinks, secure: boolean, jobs?: DiscoveryQueue, limits = zipSettings.parse(process.env)) {
  const sendZip = zipSender(limits);
  const settings = guestConfig();
  const flags = { httpOnly: true, sameSite: "lax" as const, secure, path: "/api/v1" };

  const enter = (create: boolean): RequestHandler => async (req, res) => {
    const { token } = invitation.parse(req.body);
    const event = await links.invitation(token);
    const demo = !!jobs && event.syntheticDemo;
    const version = digest(event.guestNonce!);
    let guest = await readGuest(req);
    if (guest && (guest.invitationVersion !== version || !event._id.equals(guest.eventId))) guest = null;
    if (create && !guest) {
      const raw = opaque();
      const expiresAt = new Date(Math.min(Date.now() + settings.minutes * 60000,
        event.guestLinkExpiresAt?.getTime() ?? Infinity));
      guest = await GuestSession.create({ eventId: event._id, sessionTokenHash: digest(raw),
        context: randomUUID(), invitationVersion: version, expiresAt, consent: { ...notice, expiresAt } });
      res.cookie(cookie, raw, { ...flags, expires: expiresAt });
      res.status(201);
    }
    ok(res, { demo, downloads: permissions(event), minutes: settings.minutes, invitationExpiresAt: event.guestLinkExpiresAt,
      session: guest ? safeSession(guest, demo) : null });
  };

  const me: RequestHandler = async (_req, res) => {
    const { guest, demo } = res.locals;
    ok(res, safeSession(guest, demo));
  };

  const end = (erase: boolean): RequestHandler => async (req, res) => {
    noFields.parse(req.body);
    const guest = await readGuest(req);
    if (!guest) throw denied();
    const previous = erase ? await GuestSession.findOneAndDelete(scope(guest))
      : await GuestSession.findOneAndUpdate(scope(guest), {
        $set: { status: "Revoked", revokedAt: new Date() }, $unset: { discovery: 1 },
      });
    if (erase) await DownloadActivity.deleteMany({ eventId: guest.eventId, guestSessionRef: guest._id });
    res.clearCookie(cookie, flags);
    void jobs?.discard(previous?.discovery?.key);
    ok(res, { deleted: erase, ended: true });
  };

  const consent: RequestHandler = async (req, res) => {
    const { status } = decision.parse(req.body);
    const { guest, demo } = res.locals;
    if (!demo) throw missing();
    if (validNotice(guest) && guest.consent.status === "Accepted") throw changed();
    const updated = await GuestSession.findOneAndUpdate({ ...scope(guest), "consent._id": guest.consent._id,
      "consent.status": guest.consent.status }, {
      $set: { consent: { ...notice, status, expiresAt: guest.expiresAt,
        ...(status === "Accepted" ? { acceptedAt: new Date() } : { declinedAt: new Date() }) } },
      $unset: { discovery: 1 },
    }, { returnDocument: "after" });
    if (!updated) throw changed();
    void jobs?.discard(guest.discovery?.key);
    ok(res, safeSession(updated, demo));
  };

  const withdraw: RequestHandler = async (req, res) => {
    noFields.parse(req.body);
    const { guest, demo } = res.locals;
    const before = await GuestSession.findOneAndUpdate({ ...scope(guest), "consent.status": "Accepted" },
      { $set: { "consent.status": "Withdrawn", "consent.withdrawnAt": new Date() }, $unset: { discovery: 1 } });
    if (!before) throw changed();
    await DownloadActivity.deleteMany({ eventId: guest.eventId, guestSessionRef: guest._id, consentRef: guest.consent._id });
    void jobs?.discard(before.discovery?.key);
    ok(res, { ...safeSession(guest, demo), consent: "Withdrawn", discovery: null });
  };

  const start: RequestHandler = async (req, res) => {
    const { guest } = res.locals;
    const { persona: name } = persona.parse(req.body);
    if (!jobs) throw missing();
    const key = randomUUID();
    const updated = await GuestSession.findOneAndUpdate({
      ...scope(guest), ...permitted(), "consent._id": guest.consent._id,
      $or: [{ discovery: null }, { "discovery.status": { $in: ["Failed", "Cancelled"] } }],
    }, { $set: { discovery: { key, persona: name, provider: providerName(), expiresAt: guest.consent.expiresAt } } }, { returnDocument: "after" });
    if (!updated) throw new HttpError(409, "A request already exists. Refresh to view it.");
    void jobs.dispatch(key);
    ok(res.status(202), safeSession(updated, true));
  };

  const status: RequestHandler = (req, res) => {
    const { guest } = res.locals;
    const d = guest.discovery;
    if (!jobs || !d || req.params.requestId !== d.key || +d.expiresAt <= Date.now()) throw missing();
    ok(res, { id: d.key, status: jobs.provider.status(d), message: d.errorReason });
  };
  const cancel: RequestHandler = async (req, res) => {
    noFields.parse(req.body);
    const { guest } = res.locals;
    const key = z.uuid().parse(req.params.requestId);
    const updated = await GuestSession.findOneAndUpdate({ ...scope(guest), ...permitted(), "discovery.key": key,
      "discovery.status": { $in: ["Pending", "Queued", "Processing"] } },
      { "discovery.status": "Cancelled" }, { returnDocument: "after" });
    if (!updated) throw changed();
    void jobs?.discard(key);
    ok(res, safeSession(updated, true));
  };

  const gallery = (mode: "gallery" | "download" | "zip"): RequestHandler => async (req, res) => {
    const { guest } = res.locals;
    const d = guest.discovery;
    if (!jobs || !d || !["mock", "local_mock", "fastapi_mock"].includes(d.provider) || d.status !== "Completed" || +d.expiresAt <= Date.now()) throw missing();
    const items = jobs.provider.matches(d);
    const download = mode === "download";
    const id = typeof req.params.matchId === "string" ? req.params.matchId : undefined;
    if (download && (!z.uuidv4().safeParse(id).success || Object.keys(req.query).length ||
        req.headers["transfer-encoding"] || Number(req.headers["content-length"] ?? 0) !== 0)) {
      throw new HttpError(400, "Invalid download request.");
    }
    const filter = (id: string) => ({ ...scope(guest), ...permitted(), "discovery.key": d.key,
      "consent._id": guest.consent._id, invitationVersion: guest.invitationVersion,
      "discovery.persona": d.persona, "discovery.provider": d.provider,
      "discovery.status": "Completed" as const, "discovery.expiresAt": { $gt: new Date() },
      "discovery.matches": { $elemMatch: { key: id, fixture: d.matches.find(m => m.key === id)?.fixture, status: "Available" as const } } });
    if (mode === "zip") {
      if (Object.keys(req.query).length) throw new HttpError(400, "Invalid selection.");
      const ids = selectedIds(req.body, limits.GUEST_ZIP_MAX_PHOTOS);
      if (!ids.every(key => items.some(item => item.id === key))) throw missing();
      return sendZip(res, {
        ids,
        accept: () => track(res, guest, "zip", ids),
        async verify(keys) {
          const event = await currentEvent(guest);
          if (!event?.syntheticDemo) throw missing();
          if (!permissions(event).allowBulkDownloads) throw new HttpError(403, "ZIP downloads disabled.");
          if (!await GuestSession.exists({ $and: keys.map(filter) })) throw missing();
        },
        render: key => jobs.provider.image(d, key, true),
      });
    }
    if (!id) return ok(res, { items, maxZipPhotos: limits.GUEST_ZIP_MAX_PHOTOS });
    if (!items.some(item => item.id === id)) throw missing();
    if (req.method === "DELETE" || req.method === "POST") {
      noFields.parse(req.body);
      const report = req.method === "POST";
      const result = await GuestSession.updateOne(filter(id), {
        $set: { "discovery.matches.$.status": report ? "Reported" : "Removed" }, ...(report && { $inc: { reports: 1 } }),
      });
      if (!result.modifiedCount) throw missing();
      return ok(res, { removed: true, reported: report });
    }
    const kind = req.params.kind;
    if (!download && kind !== "thumbnail" && kind !== "preview") throw missing();
    async function verify(key: string) {
      const event = await currentEvent(guest);
      if (!event?.syntheticDemo || !await GuestSession.exists(filter(key))) throw missing();
      if (download && !permissions(event).allowIndividualDownloads) throw new HttpError(403, "Downloads disabled.");
    }
    if (download) {
      await verify(id);
      await track(res, guest, "individual", [id]);
    }
    const image = await jobs.provider.image(d, id, download || kind === "preview");
    if (!image) throw missing();
    await verify(id);
    if (download) return demoDownload(res, image, d.matches.findIndex(match => match.key === id) + 1);
    res.set({ "Cross-Origin-Resource-Policy": "same-site", "Cache-Control": "private, no-store" }).type("webp").send(image);
  };
  return { check: enter(false), create: enter(true), me, logout: end(false), erase: end(true),
    consent, withdraw, start, status, cancel, gallery: gallery("gallery"), download: gallery("download"), archive: gallery("zip") };
}
