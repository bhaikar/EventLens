import { extractStored } from "./zipReader.mjs";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import mongoose from "mongoose";
import sharp from "sharp";
import { createApp } from "../src/app.ts";
import { pingDatabase } from "../src/config/database.ts";
import { redisConfig } from "../src/config/redis.ts";
import { guestConfig, notice } from "../src/config/guest.ts";
import { GuestSession } from "../src/models/GuestSession.ts";
import { Event } from "../src/models/Event.ts";
import { discoveryQueue } from "../src/queues/discovery.queue.ts";
import { discoveryWorker } from "../src/workers/discovery.worker.ts";
import { MockDiscoveryProvider } from "../src/providers/MockDiscoveryProvider.ts";
import { digest } from "../src/services/guestSession.service.ts";

const origin = "http://127.0.0.1:3000";
const random = () => randomBytes(32).toString("hex");
const config = { secret: random(), secure: false, maxAge: 3600000 };
const password = random();
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", timeout: 120000,
  env: { ...process.env, REDIS_PASSWORD: password } }).trim();
const port = (id, num) => docker("port", id, num + "/tcp").split(":").at(-1);
process.env.AI_PROVIDER = "local_mock";
const provider = new MockDiscoveryProvider();
let mongo, redis, jobs, worker, settings, server, base, alice, bob, a, b;

async function open() {
  settings = redisConfig({ REDIS_HOST: "127.0.0.1", REDIS_PORT: port(redis, 6379), REDIS_PASSWORD: password });
  jobs = discoveryQueue(settings, provider);
  await jobs.queue.waitUntilReady();
  await jobs.reconcile();
  server = createApp(origin, pingDatabase, config, origin, undefined, jobs).listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api/v1";
  worker = discoveryWorker(settings, provider);
}
async function close() {
  server?.close();
  await worker?.close();
  await jobs?.close();
}

async function call(cookie, method, path, body = {}, status = 200, csrf = "1") {
  const response = await fetch(base + path, { method, headers: { Origin: origin, "Content-Type": "application/json",
    "X-EventLens-Request": csrf, ...(cookie && { Cookie: cookie }) },
    body: method === "GET" ? undefined : JSON.stringify(body) });
  assert.equal(response.status, status, method + " " + path.split("/")[1] + " returned " + response.status);
  assert.match(response.headers.get("cache-control"), /no-store/);
  if (path === "/auth/login" || (path === "/guest-sessions" && status === 201)) {
    const value = response.headers.get("set-cookie");
    if (path === "/guest-sessions") {
      assert.ok(value.startsWith("eventlens.guest=") && value.includes("HttpOnly") && value.includes("SameSite=Lax"));
      assert.equal(JSON.stringify(await response.json()).includes(value.split(";")[0].split("=")[1]), false);
    }
    return value.split(";")[0];
  }
  if (response.headers.get("content-type") === "application/zip") return Buffer.from(await response.arrayBuffer());
  if (response.headers.get("content-type").startsWith("image/")) return Buffer.from(await response.arrayBuffer());
  return (await response.json()).data;
}
async function organiser(fullName) {
  const fields = { email: fullName + "@example.test", password: random() };
  await call(null, "POST", "/auth/register", { ...fields, fullName }, 201);
  return call(null, "POST", "/auth/login", fields);
}
async function invitation(owner, demo = true) {
  const event = await call(owner, "POST", demo ? "/events/demo" : "/events",
    demo ? {} : { name: "Ordinary", venue: "Test", eventDate: "2030-01-01", category: "Festival" }, 201);
  const path = "/events/" + event.id;
  await call(owner, "POST", path + "/publish");
  const { url } = await call(owner, "POST", path + "/guest-link");
  return { id: event.id, path, token: new URL(url).pathname.slice(3) };
}
const enter = ({ token }) => call(null, "POST", "/guest-sessions", { token }, 201);
const me = (cookie, status = 200) => call(cookie, "GET", "/guest-sessions/me", {}, status);
const consent = (cookie, status = "Accepted", code = 200) =>
  call(cookie, "POST", "/guest-consent", { status, version: notice.version }, code);
const submit = (cookie, persona = "Mira", code = 202) => call(cookie, "POST", "/guest-discovery", { persona }, code);
const gallery = (cookie, status = 200) => call(cookie, "GET", "/guest-gallery", {}, status);
const session = cookie => ({ sessionTokenHash: digest(cookie.split("=")[1]) });
async function terminal(cookie, expected = "Completed") {
  for (let i = 0; i < 100; i++) {
    const { discovery } = await me(cookie);
    if (discovery?.status === expected) return discovery;
    await wait(100);
  }
  throw Error("No expected terminal state");
}
async function participate(event) {
  const guest = await enter(event);
  await consent(guest);
  return guest;
}
before(async () => {
  process.env.NODE_ENV = "test";
  process.env.GUEST_DEMO_ENABLED = "true";
  mongo = docker("run", "--rm", "-d", "--tmpfs", "/data/db", "--tmpfs", "/data/configdb",
    "-p", "127.0.0.1::27017", "mongo:8.0");
  redis = docker("run", "--rm", "-d", "-p", "127.0.0.1::6379", "-e", "REDIS_PASSWORD",
    "redis:8.12.2-alpine", "sh", "-ec",
    'printf "requirepass %s\\n" "$REDIS_PASSWORD" | redis-server - --maxmemory-policy noeviction --appendonly yes');
  await mongoose.connect("mongodb://127.0.0.1:" + port(mongo, 27017) + "/portal_test",
    { serverSelectionTimeoutMS: 30000, heartbeatFrequencyMS: 1000, socketTimeoutMS: 4500 });
  await open();
  alice = await organiser("Alice");
  bob = await organiser("Bob");
  a = await invitation(alice);
  b = await invitation(bob);
});
after(async () => {
  try { await close(); await mongoose.disconnect(); }
  finally { if (redis) docker("stop", redis); if (mongo) docker("stop", mongo); }
});

test("development opt-in, signed invitations, CSRF and event-scoped restoration", async () => {
  assert.equal(guestConfig({ NODE_ENV: "production", GUEST_DEMO_ENABLED: "true" }).enabled, false);
  assert.equal(guestConfig({ NODE_ENV: "development" }).enabled, false);
  await call(null, "POST", "/guest-sessions", { token: "a".repeat(87) }, 404);
  await call(null, "POST", "/guest-sessions", { token: a.token }, 403, "");
  const g = await enter(a);
  assert.equal((await me(g)).consent, "Pending");
  assert.equal((await call(g, "POST", "/guest-sessions/check", { token: a.token })).session.context, (await me(g)).context);
  assert.equal((await call(g, "POST", "/guest-sessions/check", { token: b.token })).session, null);
  await me(alice, 401);
  await call(g, "GET", "/events", {}, 401);
  await call(g, "GET", a.path + "/photos", {}, 401);
  await gallery(null, 401);
  await gallery(g, 403);
  await submit(g, "Mira", 403);
  await call(g, "POST", "/guest-consent", { status: "Accepted", version: "stale" }, 400);
  await call(g, "POST", "/guest-consent", { status: "Accepted", version: notice.version }, 403, "");
  await consent(g, "Declined");
  await submit(g, "Mira", 403);
  await call(g, "DELETE", "/guest-sessions/me");
  await me(g, 401);
  assert.ok((await GuestSession.collection.indexes()).some(i => i.expireAfterSeconds === 0));
});

test("ordinary event and client ownership fields cannot enable synthetic discovery", async () => {
  const normal = await invitation(alice, false);
  const g = await enter(normal);
  assert.equal((await me(g)).demo, false);
  await consent(g, "Accepted", 404);
  await submit(g, "Mira", 403);
  await call(g, "POST", "/guest-sessions", { token: normal.token, eventId: b.id }, 400);
  await call(alice, "PATCH", normal.path, { syntheticDemo: true }, 400);
  assert.deepEqual(provider.matches({ persona: "Mira", matches: [{ key: "x", status: "Available", fixture: "events/private.jpg" }] }), []);
});

test("two events and independent guests cannot exchange matches, media, requests or reports", async () => {
  const guests = await Promise.all([participate(a), participate(a), participate(b)]);
  const ids = [];
  for (const g of guests) {
    await submit(g);
    const discovery = await terminal(g);
    await submit(g, "Mira", 409);
    const { items } = await gallery(g);
    assert.equal(items.length, 6);
    assert.equal(new Set(items.map(item => item.id)).size, 6);
    assert.deepEqual(Object.keys(items[0]).sort(), ["id", "title"]);
    ids.push({ request: discovery.id, image: "/guest-gallery/" + items[0].id });
  }
  for (const [i, g] of guests.entries()) {
    const { image, request } = ids[i];
    for (const other of guests.filter(item => item !== g)) {
      await call(other, "GET", image + "/preview", {}, 404);
      await call(other, "GET", image.replace("guest-gallery", "guest-photos") + "/download", {}, 404);
      await call(other, "POST", image + "/report", {}, 404);
      await call(other, "GET", "/guest-discovery/" + request, {}, 404);
    }
    await call(null, "GET", image + "/thumbnail", {}, 401);
    for (const [kind, width] of [["thumbnail", 400], ["preview", 1200]]) {
      const meta = await sharp(await call(g, "GET", image + "/" + kind)).metadata();
      assert.equal(meta.width, width);
    }
    await call(g, "GET", image + "/download", {}, 404);
    const download = image.replace("guest-gallery", "guest-photos") + "/download";
    await call(null, "GET", download, {}, 401);
    assert.deepEqual(await call(g, "GET", download), await call(g, "GET", image + "/preview"));
    await call(g, "POST", image + "/report");
    await call(g, "GET", download, {}, 404);
    await call(g, "GET", image + "/thumbnail", {}, 404);
    const next = "/guest-gallery/" + (await gallery(g)).items[0].id;
    await call(g, "DELETE", next);
    await call(g, "GET", next + "/preview", {}, 404);
  }
  const analytics = await call(alice, "GET", a.path + "/guest-analytics");
  assert.equal(analytics.reports, 2);
  assert.equal(analytics.completed, 2);
  await call(bob, "GET", a.path + "/guest-analytics", {}, 404);
  await call(guests[0], "GET", a.path + "/guest-analytics", {}, 401);
});

test("consent changes, expiry, withdrawal and immediate deletion deny old media", async () => {
  const g = await participate(a);
  await submit(g);
  await terminal(g);
  const old = "/guest-gallery/" + (await gallery(g)).items[0].id + "/preview";
  for (const change of [{ version: "old" }, { purpose: "old" }, { expiresAt: new Date(0) }]) {
    const row = await GuestSession.findOne(session(g));
    await GuestSession.updateOne(session(g), { consent: { ...row.consent.toObject(), ...change } });
    await gallery(g, 403);
    await call(g, "GET", old, {}, 403);
    await consent(g);
  }
  await submit(g, "Noor");
  await terminal(g);
  assert.deepEqual((await gallery(g)).items, []);
  await call(g, "POST", "/guest-consent/withdraw");
  assert.equal((await me(g)).consent, "Withdrawn");
  await gallery(g, 403);
  await call(g, "DELETE", "/guest-sessions/data");
  assert.equal(await GuestSession.findOne(session(g)), null);
  await me(g, 401);
});

test("failed provider can retry, interrupted work can be cancelled and withdrawal wins a worker race", async () => {
  const g = await participate(a);
  const start = provider.start;
  const release = Promise.withResolvers();
  try {
    provider.start = async () => { throw Error("fixture error"); };
    await submit(g);
    await terminal(g, "Failed");
    provider.start = async input => { await release.promise; return start.call(provider, input); };
    await submit(g);
    const active = await terminal(g, "Processing");
    await call(g, "DELETE", "/guest-discovery/" + active.id);
    await terminal(g, "Cancelled");
    await submit(g);
    await terminal(g, "Processing");
    await call(g, "POST", "/guest-consent/withdraw");
    release.resolve();
    await wait(350);
    assert.equal((await me(g)).discovery, null);
    await gallery(g, 403);
    assert.ok(!(await GuestSession.findOne(session(g))).discovery);
  } finally { release.resolve(); provider.start = start; }
});

test("expired sessions and rotated, disabled, expired, archived or deleted events fail closed", async () => {
  for (const action of ["session", "rotate", "disable", "expire", "archive", "delete"]) {
    const event = await invitation(bob);
    const g = await participate(event);
    await submit(g);
    await terminal(g);
    const image = "/guest-gallery/" + (await gallery(g)).items[0].id + "/thumbnail";
    if (action === "session") await GuestSession.updateOne(session(g), { expiresAt: new Date(0) });
    if (action === "rotate") await call(bob, "POST", event.path + "/guest-link");
    if (action === "disable") await call(bob, "DELETE", event.path + "/guest-link");
    if (action === "expire") await Event.updateOne({ _id: event.id }, { guestLinkExpiresAt: new Date(0) });
    if (action === "archive") await call(bob, "POST", event.path + "/archive");
    if (action === "delete") await call(bob, "DELETE", event.path);
    await gallery(g, 401);
    await call(g, "GET", image, {}, 401);
    if (action !== "session") await call(null, "POST", "/guest-sessions", { token: event.token }, 404);
  }
});

test("ZIP requires all selected matches in this session and current consent", async () => {
  const g = await participate(a);
  const other = await participate(b);
  await submit(g, "Leo");
  await submit(other, "Mira");
  await terminal(g);
  await terminal(other);
  const matchIds = (await gallery(g)).items.map(item => item.id);
  const foreign = (await gallery(other)).items[0].id;
  const path = "/guest-photos/download-zip";
  await call(g, "POST", path, { matchIds: [matchIds[0], foreign] }, 404);
  const entries = extractStored(await call(g, "POST", path, { matchIds }));
  assert.equal(entries.length, 3);
  for (const [i, entry] of entries.entries()) {
    const preview = await call(g, "GET", "/guest-gallery/" + matchIds[i] + "/preview");
    assert.ok(entry.data.equals(preview));
  }
  await call(g, "POST", "/guest-consent/withdraw");
  await call(g, "POST", path, { matchIds }, 403);
});

test("queued discovery recovers after Redis, worker and API restart, database outage denies reads", async () => {
  const g = await participate(a);
  await worker.close();
  await submit(g, "Leo");
  await terminal(g, "Queued");
  await close();
  docker("restart", redis);
  await open();
  await terminal(g);
  assert.equal((await gallery(g)).items.length, 3);
  docker("pause", mongo);
  try { await gallery(g, 503); } finally { docker("unpause", mongo); }
  for (let i = 0; i < 25 && !await pingDatabase(); i++) await wait(500);
  assert.equal((await gallery(g)).items.length, 3);
});
