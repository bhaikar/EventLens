import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.ts";
import { readConfig } from "../src/config/env.ts";
import { pingDatabase } from "../src/config/database.ts";
import pkg from "../package.json" with { type: "json" };

const origin = "http://127.0.0.1:3000";
const uri = "mongodb://127.0.0.1:27017/eventlens";

async function serve(t, ping = pingDatabase) {
  const server = createApp(origin, ping).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return (path, options) =>
    fetch(`http://127.0.0.1:${server.address().port}/api${path}`, options);
}

test("local and SRV configuration with default and custom ports", () => {
  assert.deepEqual(readConfig({ MONGODB_URI: uri }), { origin, port: 5000, uri });
  const srv = "mongodb+srv://cluster.example.org/eventlens";
  assert.equal(readConfig({ MONGODB_URI: srv, PORT: "5100" }).port, 5100);
});

test("invalid configuration fails early without echoing a URI", () => {
  for (const PORT of ["", "0", "-2", "12.1", "65536", "abc"]) {
    assert.throws(() => readConfig({ PORT, MONGODB_URI: uri }), /PORT/);
  }
  assert.throws(() => readConfig({}), /MONGODB_URI/);
  assert.throws(() => readConfig({ MONGODB_URI: uri, FRONTEND_ORIGIN: "*" }), /FRONTEND_ORIGIN/);
  assert.throws(() => readConfig({ MONGODB_URI: "http://redact.invalid" }),
    (error) => error.message.includes("MONGODB_URI") && !error.message.includes("redact"));
});

test("liveness is independent of database readiness", async (t) => {
  const get = await serve(t);
  const live = await get("/health");
  assert.equal(live.status, 200);
  assert.deepEqual(await live.json(), { ok: true, data: { status: "running" } });
  const db = await get("/health/db");
  assert.equal(db.status, 503);
  assert.deepEqual(await db.json(), { ok: false, error: "Database unavailable" });
});

test("database health checks each request and reflects outages and recovery", async (t) => {
  let available = true;
  const get = await serve(t, async () => available);
  const db = await get("/health/db");
  assert.equal(db.status, 200);
  assert.equal(db.headers.get("cache-control"), "no-store");
  assert.deepEqual(await db.json(), { ok: true, data: { status: "connected" } });
  available = false;
  assert.equal((await get("/health/db")).status, 503);
  available = true;
  assert.equal((await get("/health/db")).status, 200);
});

test("API metadata uses the package version and CORS allows only the dashboard", async (t) => {
  const get = await serve(t);
  const res = await get("/v1", { headers: { Origin: origin } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), origin);
  assert.deepEqual(await res.json(), {
    ok: true, data: { name: "EventLens AI", version: pkg.version, status: "running" },
  });
  const other = await get("/v1", { headers: { Origin: "https://other.example" } });
  assert.equal(other.headers.get("access-control-allow-origin"), null);
});

test("unknown endpoints and unexpected exceptions return safe JSON", async (t) => {
  const get = await serve(t, async () => { throw new Error("private detail"); });
  const missing = await get("/unknown");
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { ok: false, error: "Route not found" });
  const failed = await get("/health/db");
  assert.equal(failed.status, 500);
  assert.deepEqual(await failed.json(), { ok: false, error: "Internal server error" });
});
