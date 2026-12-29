import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import express from "express";
import sharp from "sharp";
import { notice } from "../src/config/guest.ts";
import { GuestSession } from "../src/models/GuestSession.ts";
import { Event } from "../src/models/Event.ts";
import { handleError } from "../src/middleware/http.ts";
import { portalRoutes } from "../src/routes/portal.routes.ts";
import { digest, opaque } from "../src/services/guestSession.service.ts";
import { deliverDownload } from "../src/services/guestDownload.service.ts";
import { LocalMockDiscoveryProvider } from "../src/providers/MockDiscoveryProvider.ts";

async function listen(t, app) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  return "http://127.0.0.1:" + server.address().port;
}

async function setup(t, sessionLimit = 100, ipLimit = 150) {
  const token = opaque();
  const event = { guestNonce: opaque(), status: "Published", syntheticDemo: true, guestAccessEnabled: true };
  const key = randomUUID();
  const expiresAt = new Date(Date.now() + 60000);
  const guest = { _id: randomUUID(), eventId: randomUUID(), lastAccessedAt: new Date(),
    invitationVersion: digest(event.guestNonce), expiresAt,
    consent: { ...notice, _id: randomUUID(), expiresAt, status: "Accepted" },
    discovery: { key: randomUUID(), provider: "local_mock", persona: "Leo", status: "Completed", expiresAt,
      matches: [{ key, fixture: "mint", status: "Available" }] } };
  const state = { connected: true, permitted: true };
  t.mock.method(GuestSession, "findOne", async filter =>
    filter.sessionTokenHash === digest(token) && guest.expiresAt > filter.expiresAt.$gt ? guest : null);
  t.mock.method(Event, "findById", id => ({ select: () => id === guest.eventId ? event : null }));
  t.mock.method(GuestSession, "exists", async filter => state.permitted &&
    filter._id === guest._id && filter.eventId === guest.eventId &&
    filter["discovery.matches"].$elemMatch.fixture === guest.discovery.matches[0]?.fixture);
  const provider = new LocalMockDiscoveryProvider();
  const app = express();
  process.env.GUEST_DOWNLOAD_SESSION_LIMIT = String(sessionLimit);
  process.env.GUEST_DOWNLOAD_IP_LIMIT = String(ipLimit);
  app.use(portalRoutes("http://127.0.0.1:3000", false, {}, async () => state.connected, { provider }));
  app.use(handleError);
  const base = await listen(t, app);
  const get = (id = key, suffix = "", cookie = token) =>
    fetch(base + "/guest-photos/" + id + "/download" + suffix, { headers: { cookie: "eventlens.guest=" + cookie } });
  async function deny(status, ...args) {
    const response = await get(...args);
    assert.equal(response.status, status);
    assert.equal(response.headers.get("content-disposition"), null);
    assert.match(response.headers.get("content-type"), /application\/json/);
    assert.equal((await response.json()).ok, false);
    return response;
  }
  return { guest, event, state, provider, get, deny };
}

for (const name of ["local_mock", "fastapi_mock"]) {
  test(name + " stored match is a private metadata-free WebP even without Python", async t => {
    const { guest, get } = await setup(t);
    guest.discovery.provider = name;
    const res = await get();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "image/webp");
    assert.equal(res.headers.get("cache-control"), "private, no-store");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("content-disposition"), 'attachment; filename="EventLens-Demo-Photo-001.webp"');
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.equal(bytes.length, Number(res.headers.get("content-length")));
    const meta = await sharp(bytes).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height, meta.exif, meta.xmp], ["webp", 1200, 900, undefined, undefined]);
    await sharp(bytes).raw().toBuffer();
  });
}

test("session, invitation, event, consent and final permission gates", async t => {
  const { guest, event, deny, state } = await setup(t);
  await deny(401, undefined, "", "");
  await deny(401, undefined, "", opaque());
  for (const [obj, field, value, code] of [
    [guest, "expiresAt", new Date(0), 401], [event, "status", "Archived", 401],
    [event, "guestAccessEnabled", false, 401], [event, "guestNonce", null, 401],
    [event, "guestNonce", opaque(), 401], [event, "guestLinkExpiresAt", new Date(0), 401],
    [event, "syntheticDemo", false, 403], [guest.consent, "status", "Withdrawn", 403],
    [guest.consent, "expiresAt", new Date(0), 403], [guest.consent, "status", "Pending", 403],
    [state, "permitted", false, 404], [state, "connected", false, 503],
  ]) {
    const original = obj[field];
    obj[field] = value;
    await deny(code);
    obj[field] = original;
  }
});

test("unapproved IDs, paths, URL overrides and inactive matches cannot return bytes", async t => {
  const { guest, deny } = await setup(t);
  await deny(404, randomUUID());
  for (const id of ["mint", "507f1f77bcf86cd799439011", "..%2Fphoto.jpg"]) await deny(400, id);
  await deny(400, undefined, "?url=https://example.invalid");
  await deny(400, undefined, "?key=private");
  const d = guest.discovery;
  for (const status of ["Pending", "Processing", "Failed", "Cancelled"]) {
    d.status = status;
    await deny(404);
  }
  d.status = "Completed";
  d.matches[0].fixture = "ochre";
  await deny(404);
  d.matches[0].fixture = "events/private.jpg";
  await deny(404);
  d.matches = [];
  await deny(404);
});

test("missing, corrupt or failed renderer and revocation while rendering", async t => {
  const { event, provider, deny } = await setup(t);
  const original = provider.image.bind(provider);
  provider.image = async () => null;
  await deny(404);
  provider.image = async () => Buffer.from("invalid");
  await deny(503);
  provider.image = async () => { throw Error("sensitive internal detail"); };
  await deny(500);
  provider.image = async (...args) => { event.guestAccessEnabled = false; return original(...args); };
  await deny(404);
});

for (const [scope, limits] of [["session", [1, 10]], ["IP", [10, 1]]]) {
  test(scope + " limit returns 429 and retry deadline", async t => {
    const { deny, get } = await setup(t, ...limits);
    await (await get()).arrayBuffer();
    const res = await deny(429);
    assert.ok(Number(res.headers.get("retry-after")) > 0);
  });
}

for (const mode of ["disconnect", "source error"]) {
  test("pipeline cleans up on " + mode, { timeout: 5000 }, async t => {
    const app = express();
    const source = new Readable({ read() {} });
    const done = Promise.withResolvers();
    app.get("/", async (_, res) => {
      source.push(Buffer.alloc(64));
      await deliverDownload(res, source, 1024, 1);
      done.resolve();
    });
    const res = await fetch(await listen(t, app));
    if (mode === "disconnect") await res.body.cancel();
    else {
      source.destroy(Error("source failure"));
      await assert.rejects(res.arrayBuffer());
    }
    await done.promise;
    assert.equal(source.destroyed, true);
  });
}

test("a second guest cannot download an exclusive poster, even with a valid same-event invitation", async t => {
  const { guest, get, deny } = await setup(t);
  const exclusive = guest.discovery.matches[0];
  guest.discovery.persona = "Mira";
  exclusive.fixture = "ochre";
  const owner = await get();
  assert.equal(owner.status, 200);
  await owner.arrayBuffer();
  const other = structuredClone(guest);
  other._id = randomUUID();
  other.discovery.key = randomUUID();
  other.discovery.persona = "Leo";
  other.discovery.matches = [{ key: randomUUID(), fixture: "mint", status: "Available" }];
  const secondCookie = opaque();
  GuestSession.findOne.mock.mockImplementation(async filter =>
    filter.sessionTokenHash === digest(secondCookie) ? other : guest);
  await deny(404, exclusive.key, "", secondCookie);
  other.eventId = randomUUID();
  const secondEvent = { guestNonce: opaque(), status: "Published", guestAccessEnabled: true, syntheticDemo: true };
  other.invitationVersion = digest(secondEvent.guestNonce);
  Event.findById.mock.mockImplementation(id => ({ select: () => id === other.eventId ? secondEvent : null }));
  await deny(404, exclusive.key, "", secondCookie);
});

test("removed, reported, expired and organiser-only records stay inaccessible", async t => {
  const { guest, deny } = await setup(t);
  for (const status of ["Removed", "Reported"]) {
    guest.discovery.matches[0].status = status;
    await deny(404);
  }
  guest.discovery.matches[0].status = "Available";
  guest.discovery.expiresAt = new Date(0);
  await deny(404);
  guest.discovery.expiresAt = guest.expiresAt;
  guest.discovery.provider = "organiser";
  await deny(404);
  Event.findById.mock.mockImplementation(() => ({ select: () => null }));
  await deny(401);
});
