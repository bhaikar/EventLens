import { testLabel } from "./ciLabel.mjs";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import mongoose from "mongoose";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { createApp } from "../src/app.ts";
import { pingDatabase } from "../src/config/database.ts";
import { Event } from "../src/models/Event.ts";

const origin = "http://127.0.0.1:3000";
const config = { secret: randomBytes(48).toString("hex"), secure: false, maxAge: 3600000 };
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", timeout: 120000 }).trim();
const draft = {
  name: "Field Notes", category: "Conference", eventDate: "2030-04-05", venue: "Hall [A]",
  description: "Private notes", coverTheme: "Bloom",
};
let container, server, base, alice, bob;

async function start() {
  const port = docker("port", container, "27017/tcp").split(":").at(-1);
  server = createApp(origin, pingDatabase, config, "https://guests.example.test").listen(0, "127.0.0.1");
  await once(server, "listening");
  await mongoose.connect("mongodb://127.0.0.1:" + port + "/eventlens_test", {
    serverSelectionTimeoutMS: 60000, heartbeatFrequencyMS: 1000, socketTimeoutMS: 5000,
  });
  await Event.createIndexes();
  base = "http://127.0.0.1:" + server.address().port + "/api/v1";
}

async function stop() {
  server?.close();
  await mongoose.disconnect();
}

async function request(cookie, method, path, body = {}, status = 200, originHeader = origin) {
  const res = await fetch(base + path, {
    method, headers: { Origin: originHeader, "Content-Type": "application/json", "X-EventLens-Request": "1",
      ...(cookie && { Cookie: cookie }) },
    body: method === "GET" ? undefined : JSON.stringify(body),
  });
  assert.equal(res.status, status, method + " " + path.split("/")[1] + " returned " + res.status);
  assert.match(res.headers.get("cache-control"), /no-store/);
  if (path === "/auth/login") return res.headers.get("set-cookie").split(";")[0];
  if (status === 200 && path.endsWith("qr.png")) return res;
  const result = await res.json();
  return result.data ?? result.error;
}

async function register(name) {
  const credentials = { email: name + "@example.test", password: randomBytes(22).toString("hex") };
  await request(null, "POST", "/auth/register", { ...credentials, fullName: name }, 201);
  return request(null, "POST", "/auth/login", credentials);
}

before(async () => {
  // Only this container's disposable writable layer persists across restart.
  container = docker("run", ...testLabel, "-d", "--tmpfs", "/data/db", "--tmpfs", "/data/configdb",
    "-p", "127.0.0.1::27017", "mongo:8.0", "--dbpath", "/tmp");
  await start();
  alice = await register("Alice");
  bob = await register("Bob");
});

after(async () => {
  try { await stop(); }
  finally { if (container) docker("rm", "-f", container); }
});

const create = (cookie = alice, fields = {}) => request(cookie, "POST", "/events", { ...draft, ...fields }, 201);
const guest = (url, status = 200) => request(null, "GET", new URL(url).pathname.replace("/e/", "/guest/"), {}, status);
const pathFor = event => "/events/" + event.id;

test("anonymous requests, foreign origins, invalid input and protected fields fail", async () => {
  await request(null, "GET", "/events", {}, 401);
  await request(null, "POST", "/events", draft, 401);
  await request(alice, "POST", "/events", draft, 403, "https://other.example");
  for (const change of [{ name: " " }, { eventDate: "2027-02-29" }, { venue: "" }, { category: "Unknown" },
    { ownerId: "x" }, { status: "Published" }, { guestAccessEnabled: true }, { guestNonce: "x" },
    { guestLinkExpiresAt: "2000-01-01T00:00:00Z" }, { coverTheme: "x" }]) {
    await request(alice, "POST", "/events", { ...draft, ...change }, 400);
  }
  for (const q of ["ownerId=x", "page=0", "limit=51", "sort=x", "from=2031-01-01&to=2030-01-01"]) {
    await request(alice, "GET", "/events?" + q, {}, 400);
  }
});

test("create, retrieve, edit and delete a private draft", async () => {
  const event = await create();
  assert.equal(event.status, "Draft");
  assert.equal(event.guestAccessEnabled, false);
  assert.equal(event.showVenueToGuests, false);
  const path = pathFor(event);
  assert.deepEqual(await request(alice, "GET", path), event);
  for (const body of [{ ownerId: event.id }, { $set: draft }, { status: "Archived" }, {}]) {
    await request(alice, "PATCH", path, body, 400);
  }
  assert.equal((await request(alice, "PATCH", path, { name: "New" })).name, "New");
  await request(alice, "POST", path + "/guest-link", {}, 409);
  await request(alice, "DELETE", path);
  await request(alice, "GET", path, {}, 404);
});

test("two organisers cannot read, edit, delete, publish, archive or share each other's events", async () => {
  for (const [owner, other] of [[alice, bob], [bob, alice]]) {
    const path = pathFor(await create(owner));
    await request(owner, "POST", path + "/publish");
    await request(owner, "POST", path + "/guest-link");
    const missing = await request(other, "GET", "/events/000000000000000000000000", {}, 404);
    for (const [method, suffix] of [["GET", ""], ["PATCH", ""], ["DELETE", ""], ["POST", "/publish"],
      ["POST", "/archive"], ["GET", "/qr.png"], ...["GET", "POST", "DELETE"].map(m => [m, "/guest-link"])]) {
      assert.equal(await request(other, method, path + suffix, method === "PATCH" ? { venue: "Changed" } : {}, 404), missing);
      await request(null, method, path + suffix, {}, 401);
    }
    assert.equal((await request(other, "GET", "/events")).stats.total, 0);
    assert.equal((await request(owner, "GET", path)).venue, draft.venue);
    await request(owner, "DELETE", path);
  }
});

test("search is literal, pages sort predictably and statistics ignore filters but respect ownership", async () => {
  const rows = [
    await create(), await create(alice, { name: "Art", category: "Festival", eventDate: "2030-04-06" }),
    await create(alice, { name: "Zoom", eventDate: "2030-04-04" }), await create(bob),
  ];
  await request(alice, "POST", pathFor(rows[0]) + "/publish");
  await request(alice, "POST", pathFor(rows[2]) + "/archive");
  const list = q => request(alice, "GET", "/events?today=2030-04-05&" + q);
  const page = await list("limit=1&page=2&sort=name");
  assert.equal(page.pages, 3);
  assert.equal(page.items[0].name, draft.name);
  assert.deepEqual((await list("sort=date")).items.map(e => e.name), ["Zoom", "Field Notes", "Art"]);
  assert.equal((await list("period=Upcoming&category=Festival&search=art")).total, 1);
  assert.equal((await list("period=Today&search=%5Ba%5D&status=Published")).total, 1);
  assert.equal((await list("search=.*")).total, 0);
  assert.equal((await list("from=2030-04-04&to=2030-04-05")).total, 2);
  assert.deepEqual((await list("period=Past&status=Archived")).stats, { total: 3, published: 1, upcoming: 1, archived: 1 });
  for (const [i, row] of rows.entries()) await request(i === 3 ? bob : alice, "DELETE", pathFor(row));
});

async function published() {
  const path = pathFor(await create());
  assert.equal((await request(alice, "POST", path + "/publish")).status, "Published");
  const { url } = await request(alice, "POST", path + "/guest-link");
  return { path, url };
}

test("download a real PNG, decode its destination and check public field allowlist", async () => {
  const { path, url } = await published();
  assert.ok(url.startsWith("https://guests.example.test/e/") && !url.includes(path.split("/").at(-1)));
  const res = await request(alice, "GET", path + "/qr.png");
  assert.match(res.headers.get("content-disposition"), /attachment.*png/);
  assert.equal(res.headers.get("content-type"), "image/png");
  const { data, width, height } = PNG.sync.read(Buffer.from(await res.arrayBuffer()));
  assert.ok(jsQR(new Uint8ClampedArray(data), width, height)?.data === url);
  const fields = { name: draft.name, eventDate: draft.eventDate, coverTheme: draft.coverTheme, access: "Active" };
  assert.deepEqual(await guest(url), fields);
  await request(alice, "PATCH", path, { showVenueToGuests: true });
  assert.deepEqual(await guest(url), { ...fields, venue: draft.venue });
  await guest(url.slice(0, -1) + (url.endsWith("A") ? "B" : "A"), 404);
  await request(null, "GET", "/guest/bad", {}, 404);
  await request(alice, "DELETE", path);
  await guest(url, 404);
});

test("rotation, disabling, archiving and expiry revoke guest access", async () => {
  const { path, url } = await published();
  const link = path + "/guest-link";
  const rotated = await request(alice, "POST", link);
  await guest(url, 404);
  await guest(rotated.url);
  await request(alice, "DELETE", link);
  await guest(rotated.url, 404);
  await request(alice, "GET", path + "/qr.png", {}, 409);
  const fresh = await request(alice, "POST", link);
  await guest(rotated.url, 404);
  await request(alice, "POST", path + "/archive");
  await guest(fresh.url, 404);
  await request(alice, "POST", link, {}, 409);
  await request(alice, "POST", path + "/publish");
  await guest(fresh.url, 404);
  const last = await request(alice, "POST", link);
  await request(alice, "PATCH", path, { guestLinkExpiresAt: new Date(Date.now() + 2000).toISOString() });
  await guest(last.url);
  await wait(2100);
  await guest(last.url, 404);
  await request(alice, "GET", link, {}, 409);
  await request(alice, "POST", link, {}, 409);
  const updated = await request(alice, "PATCH", path, { guestLinkExpiresAt: null });
  assert.equal(updated.guestAccessEnabled, false);
  await guest(last.url, 404);
  const replacement = await request(alice, "POST", link);
  await guest(replacement.url);
  await guest(last.url, 404);
});

test("session, event and guest link survive restarting both MongoDB and the API", async () => {
  const { path, url } = await published();
  await stop();
  docker("restart", container);
  await start();
  assert.equal((await request(alice, "GET", path)).name, draft.name);
  assert.ok((await request(alice, "GET", path + "/guest-link")).url === url);
  await guest(url);
  await request(bob, "GET", path, {}, 404);
});

test("database outage fails closed for guests, management and writes, then recovers", async () => {
  const { path, url } = await published();
  docker("pause", container);
  try {
    await request(alice, "GET", path, {}, 503);
    await request(alice, "DELETE", path, {}, 503);
    await guest(url, 503);
  } finally {
    docker("unpause", container);
  }
  for (let i = 0; i < 30 && !(await pingDatabase()); i++) await wait(500);
  await guest(url);
  await request(alice, "GET", path);
});
