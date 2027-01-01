import { testLabel } from "./ciLabel.mjs";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import mongoose from "mongoose";
import argon2 from "argon2";
import { createApp } from "../src/app.ts";
import { pingDatabase } from "../src/config/database.ts";
import { User } from "../src/models/User.ts";

const origin = "http://127.0.0.1:3000";
const config = { secret: randomBytes(48).toString("hex"), secure: false, maxAge: 3600000 };
const password = randomBytes(22).toString("base64url");
const email = "riley@example.test";
const credentials = { email, password };
const account = { ...credentials, fullName: "Riley Example" };
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", timeout: 120000 }).trim();
let container, server, url;

before(async () => {
  // The integration runner never reads a developer database URI or mounts a volume.
  container = docker("run", ...testLabel, "--rm", "-d", "--tmpfs", "/data/db", "--tmpfs", "/data/configdb",
    "-p", "127.0.0.1::27017", "mongo:8.0");
  const port = docker("port", container, "27017/tcp").split(":").at(-1);
  server = createApp(origin, pingDatabase, config).listen(0, "127.0.0.1");
  await once(server, "listening");
  await mongoose.connect("mongodb://127.0.0.1:" + port + "/eventlens_test", {
    serverSelectionTimeoutMS: 60000, heartbeatFrequencyMS: 1000, socketTimeoutMS: 5000,
  });
  url = "http://127.0.0.1:" + server.address().port + "/api/v1/auth/";
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  if (container) docker("stop", container);
});

async function request(path, data, cookie, extra = {}) {
  const response = await fetch(url + path, {
    method: path === "me" ? "GET" : path === "profile" ? "PATCH" : "POST",
    headers: { Origin: origin, "Content-Type": "application/json", "X-EventLens-Request": "1",
      ...(cookie ? { Cookie: cookie } : {}), ...extra },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const body = await response.json();
  assert.ok(!JSON.stringify(body).includes(password) && !JSON.stringify(body).includes("passwordHash"));
  const set = response.headers.get("set-cookie") ?? "";
  return { status: response.status, body, set, cookie: set.split(";")[0] };
}

test("CSRF checks apply before login and registration, with a bounded JSON body", async () => {
  assert.equal((await request("register", account, null, { Origin: "https://other.example" })).status, 403);
  assert.equal((await request("login", credentials, null, { "X-EventLens-Request": "" })).status, 403);
  assert.equal((await request("login", { email: "x".repeat(9000) })).status, 413);
});

test("rejects invalid registration data and privilege fields", async () => {
  for (const fields of [{ email: "invalid" }, { fullName: " " }, { password: "x" }, { role: "admin" }, { isActive: true }]) {
    assert.equal((await request("register", { ...account, ...fields })).status, 400);
  }
});

test("registration normalises email, hashes with Argon2id and rejects duplicates", async () => {
  const result = await request("register", { ...account, email: "  " + email.toUpperCase() + "  " });
  assert.equal(result.status, 201);
  assert.equal(result.body.data.email, email);
  assert.equal(result.body.data.role, "organiser");
  assert.ok(!result.cookie);
  const stored = await User.findOne({ email }).select("+passwordHash");
  assert.ok(stored.passwordHash.startsWith("$argon2id$"));
  assert.ok(await argon2.verify(stored.passwordHash, password));
  assert.equal((await request("register", account)).status, 409);
  assert.equal(await User.countDocuments(), 1);
});

test("anonymous and invalid sessions cannot read or edit profiles", async () => {
  assert.equal((await request("me")).status, 401);
  assert.equal((await request("me", undefined, "eventlens.sid=invalid")).status, 401);
  assert.equal((await request("profile", { fullName: "Unauthorised" })).status, 401);
});

test("wrong passwords and unknown emails return identical failures", async () => {
  const wrong = await request("login", { email, password: password + "x" });
  const unknown = await request("login", { ...credentials, email: "unknown@example.test" });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.deepEqual(wrong.body, unknown.body);
});

test("login, restoration, session rotation, name updates, CSRF and logout", async () => {
  const first = await request("login", credentials);
  assert.equal(first.status, 200);
  assert.ok(first.set.includes("HttpOnly") && first.set.includes("SameSite=Lax"));
  assert.ok(first.body.data.lastLoginAt);
  assert.equal((await request("me", undefined, first.cookie)).status, 200);
  const { cookie } = await request("login", credentials, first.cookie);
  assert.ok(cookie && cookie !== first.cookie);
  assert.equal((await request("me", undefined, first.cookie)).status, 401);
  assert.equal((await request("profile", { fullName: "Alex" }, cookie, { Origin: "null" })).status, 403);
  assert.equal((await request("logout", {}, cookie, { "X-EventLens-Request": "" })).status, 403);
  for (const field of ["role", "email", "isActive", "passwordHash", "_id"]) {
    assert.equal((await request("profile", { fullName: "Alex", [field]: "invalid" }, cookie)).status, 400);
  }
  const edited = await request("profile", { fullName: "  Alex Example  " }, cookie);
  assert.equal(edited.status, 200);
  assert.equal((await request("me", undefined, cookie)).body.data.fullName, "Alex Example");
  const logout = await request("logout", {}, cookie);
  assert.ok(logout.status === 200 && logout.set.includes("1970"));
  assert.equal((await request("me", undefined, cookie)).status, 401);
});

test("inactive organisers lose access immediately", async () => {
  const { cookie } = await request("login", credentials);
  await User.updateOne({ email }, { isActive: false });
  assert.equal((await request("me", undefined, cookie)).status, 401);
  assert.equal((await request("login", credentials)).status, 401);
  await User.updateOne({ email }, { isActive: true });
});

test("expired MongoDB session is rejected before TTL cleanup", async () => {
  const { cookie } = await request("login", credentials);
  await mongoose.connection.collection("sessions").updateMany({}, { $set: { expires: new Date(0) } });
  assert.equal((await request("me", undefined, cookie)).status, 401);
});

test("database outage denies access and sessions recover after connectivity returns", async () => {
  const { cookie } = await request("login", credentials);
  docker("pause", container);
  try {
    assert.equal((await request("me", undefined, cookie)).status, 503);
    assert.equal((await request("profile", { fullName: "Offline" }, cookie)).status, 503);
  } finally {
    docker("unpause", container);
  }
  for (let i = 0; i < 30 && !(await pingDatabase()); i++) await wait(500);
  const restored = await request("me", undefined, cookie);
  assert.equal(restored.status, 200);
  assert.equal(restored.body.data.fullName, "Alex Example");
});

test("repeated failed logins are limited", async () => {
  let status;
  for (let i = 0; i <= 10; i++) {
    status = (await request("login", { email, password: password + "x" })).status;
    if (status === 429) break;
    assert.equal(status, 401);
  }
  assert.equal(status, 429);
});
