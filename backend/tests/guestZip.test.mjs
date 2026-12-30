import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import express from "express";
import { Zip } from "fflate";
import sharp from "sharp";
import { notice } from "../src/config/guest.ts";
import { GuestSession } from "../src/models/GuestSession.ts";
import { Event } from "../src/models/Event.ts";
import { handleError } from "../src/middleware/http.ts";
import { portalRoutes } from "../src/routes/portal.routes.ts";
import { digest, opaque } from "../src/services/guestSession.service.ts";
import { LocalMockDiscoveryProvider } from "../src/providers/MockDiscoveryProvider.ts";
import { assigned } from "../src/providers/simulation.ts";
import { extractStored } from "./zipReader.mjs";

async function setup(t, settings = {}) {
  const token = opaque();
  const event = { guestNonce: opaque(), status: "Published", syntheticDemo: true, guestAccessEnabled: true };
  const expiresAt = new Date(Date.now() + 60000);
  const matches = assigned.Mira.map(fixture => ({ key: randomUUID(), fixture, status: "Available" }));
  const guest = { _id: randomUUID(), eventId: randomUUID(), lastAccessedAt: new Date(),
    invitationVersion: digest(event.guestNonce), expiresAt,
    consent: { ...notice, _id: randomUUID(), expiresAt, status: "Accepted" },
    discovery: { key: randomUUID(), provider: "local_mock", persona: "Mira", status: "Completed", expiresAt, matches } };
  const ids = matches.map(m => m.key);
  const provider = new LocalMockDiscoveryProvider();
  const state = { guest, event, connected: true };
  t.mock.method(GuestSession, "findOne", async f => f.sessionTokenHash === digest(token) &&
    state.guest.expiresAt > f.expiresAt.$gt ? structuredClone(state.guest) : null);
  t.mock.method(Event, "findById", id => ({ select: () => id === state.guest.eventId ? state.event : null }));
  t.mock.method(GuestSession, "exists", async ({ $and }) => $and.every(f => {
    const g = state.guest;
    const match = f["discovery.matches"].$elemMatch;
    return g._id === f._id && g.eventId === f.eventId && g.consent.status === f["consent.status"] &&
      g.discovery.key === f["discovery.key"] && g.discovery.status === f["discovery.status"] &&
      g.discovery.matches.some(m => m.key === match.key && m.fixture === match.fixture && m.status === match.status);
  }));
  const app = express();
  const origin = "http://127.0.0.1:3000";
  const previous = process.env;
  try {
    process.env = { ...previous, GUEST_ZIP_SESSION_LIMIT: "100", GUEST_ZIP_IP_LIMIT: "120", ...settings };
    app.use(portalRoutes(origin, false, {}, async () => state.connected, { provider }));
  } finally { process.env = previous; }
  app.use(handleError);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  const post = (body = { matchIds: ids.slice(0, 1) }, headers = {}, signal) =>
    fetch("http://127.0.0.1:" + server.address().port + "/guest-photos/download-zip", {
      method: "POST", signal, body: JSON.stringify(body),
      headers: { origin, "X-EventLens-Request": "1", "Content-Type": "application/json",
        cookie: "eventlens.guest=" + token, ...headers },
    });
  const deny = async (code, ...args) => {
    const res = await post(...args);
    assert.equal(res.status, code);
    assert.equal(res.headers.get("content-disposition"), null);
    assert.match(res.headers.get("content-type"), /application\/json/);
    assert.equal((await res.json()).ok, false);
  };
  return { guest, event, state, ids, provider, post, deny };
}

for (const [name, count] of [["local_mock", 1], ["fastapi_mock", 3], ["local_mock", 6]]) {
  test(name + " ZIP extracts " + count + " exact WebPs without Python service", async t => {
    const { guest, ids, post, provider } = await setup(t);
    guest.discovery.provider = name;
    const matchIds = ids.slice(0, count).reverse();
    const res = await post({ matchIds });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "application/zip");
    assert.equal(res.headers.get("content-length"), null);
    assert.equal(res.headers.get("cache-control"), "private, no-store");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("content-disposition"), 'attachment; filename="EventLens-Demo-Photos.zip"');
    const entries = extractStored(Buffer.from(await res.arrayBuffer()));
    assert.equal(entries.length, count);
    for (const [i, entry] of entries.entries()) {
      assert.equal(entry.name, "EventLens-Demo-Photo-00" + (i + 1) + ".webp");
      const expected = await provider.image(guest.discovery, matchIds[i], true);
      assert.ok(entry.data.equals(expected));
      assert.equal((await sharp(entry.data).raw().toBuffer({ resolveWithObject: true })).info.width, 1200);
    }
  });
}

test("CSRF, allowlist, duplicates, identifiers, count and body are checked before rendering", async t => {
  const { deny, ids, provider } = await setup(t, { GUEST_ZIP_MAX_PHOTOS: "2" });
  const image = t.mock.method(provider, "image");
  await deny(403, undefined, { origin: "http://example.invalid" });
  await deny(403, undefined, { "X-EventLens-Request": "" });
  await deny(415, undefined, { "Content-Type": "text/plain" });
  for (const matchIds of [[], ["mint"], ["../path"], [ids[0], ids[0]], ["https://example.invalid"]]) {
    await deny(400, { matchIds });
  }
  await deny(400, { matchIds: [ids[0]], filename: "x.zip" });
  await deny(413, { matchIds: ids });
  await deny(413, { matchIds: ["x".repeat(3000)] });
  assert.equal(image.mock.callCount(), 0);
});

test("all-or-nothing selection denies invalid sessions, events, discovery and consent", async t => {
  const { guest, event, ids, provider, deny, state } = await setup(t);
  const image = t.mock.method(provider, "image");
  await deny(401, undefined, { cookie: "" });
  for (const [obj, field, value, status] of [
    [guest, "expiresAt", new Date(0), 401], [guest.consent, "status", "Withdrawn", 403],
    [event, "guestNonce", opaque(), 401], [event, "guestNonce", null, 401],
    [event, "guestLinkExpiresAt", new Date(0), 401], [event, "status", "Archived", 401],
    [event, "guestAccessEnabled", false, 401], [event, "syntheticDemo", false, 403],
    [guest.discovery, "status", "Failed", 404], [guest.discovery, "matches", [], 404],
    [guest.discovery.matches[1], "status", "Removed", 404],
    [guest.discovery.matches[1], "fixture", "events/original.jpg", 404], [state, "connected", false, 503],
  ]) {
    const old = obj[field];
    obj[field] = value;
    await deny(status, { matchIds: ids.slice(0, 2) });
    obj[field] = old;
  }
  const other = structuredClone(guest);
  other._id = randomUUID();
  other.discovery.matches[0].key = randomUUID();
  state.guest = other;
  await deny(404, { matchIds: [ids[1], ids[0]] });
  other.eventId = randomUUID();
  await deny(404, { matchIds: [ids[1], ids[0]] });
  assert.equal(image.mock.callCount(), 0);
});

for (const limit of ["IP_LIMIT", "SESSION_LIMIT"]) {
  test(limit + " throttles independently", async t => {
    const { post, deny } = await setup(t, { ["GUEST_ZIP_" + limit]: "1" });
    assert.ok((await (await post()).arrayBuffer()).byteLength);
    await deny(429);
  });
}

for (const key of ["MAX_SOURCE_BYTES", "MAX_OUTPUT_BYTES"]) {
  test(key + " bounds the first batch before attachment headers", async t => {
    const { deny } = await setup(t, { ["GUEST_ZIP_" + key]: "20" });
    await deny(413);
  });
}

test("render and ZIP errors release capacity and allow subsequent requests", async t => {
  const { deny, post, provider } = await setup(t);
  const render = t.mock.method(provider, "image", async () => { throw Error("renderer"); });
  await deny(500);
  render.mock.restore();
  const add = t.mock.method(Zip.prototype, "add", () => { throw Error("archive"); });
  await deny(500);
  add.mock.restore();
  assert.equal(extractStored(Buffer.from(await (await post()).arrayBuffer())).length, 1);
});

test("concurrency and timeout free the slot even for a stalled renderer", async t => {
  const { deny, provider, post } = await setup(t, { GUEST_ZIP_TIMEOUT_MS: "350" });
  const start = Promise.withResolvers();
  const render = t.mock.method(provider, "image", async () => { start.resolve(); return new Promise(() => {}); });
  const pending = deny(503);
  await start.promise;
  await deny(429);
  await pending;
  render.mock.restore();
  const res = await post();
  assert.equal(res.status, 200);
  await res.arrayBuffer();
});

for (const mode of ["withdraw", "disconnect", "renderer"]) {
  test("mid-stream " + mode + " stops remaining work and frees capacity", { timeout: 10000 }, async t => {
    const { post, guest, provider, ids } = await setup(t);
    const next = Promise.withResolvers();
    const original = provider.image.bind(provider);
    const render = t.mock.method(provider, "image", async (...args) => {
      if (args[1] === ids[1]) {
        await next.promise;
        if (mode === "renderer") throw Error("fixture failed");
      }
      return original(...args);
    });
    const res = await post({ matchIds: ids });
    assert.equal(res.status, 200);
    if (mode === "disconnect") await res.body.cancel();
    if (mode === "withdraw") guest.consent.status = "Withdrawn";
    next.resolve();
    if (mode !== "disconnect") await assert.rejects(res.arrayBuffer());
    await wait(100);
    assert.ok(render.mock.callCount() <= 2);
    render.mock.restore();
    guest.consent.status = "Accepted";
    const recovered = await post();
    assert.equal(recovered.status, 200);
    await recovered.arrayBuffer();
  });
}
