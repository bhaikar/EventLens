import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { sessionConfig } from "../src/config/session.ts";

test("session settings reject missing or weak secrets and unsafe lifetimes", () => {
  assert.throws(() => sessionConfig({}), /SESSION_SECRET/);
  assert.throws(() => sessionConfig({ SESSION_SECRET: "x".repeat(64) }), /SESSION_SECRET/);
  const env = { SESSION_SECRET: randomBytes(48).toString("hex") };
  assert.throws(() => sessionConfig({ ...env, SESSION_MAX_AGE: "0" }), /SESSION_MAX_AGE/);
  assert.equal(sessionConfig(env).secure, false);
  assert.equal(sessionConfig({ ...env, NODE_ENV: "production" }).secure, true);
});
