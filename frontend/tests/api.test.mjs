import { test } from "node:test";
import assert from "node:assert/strict";
import { checkHealth } from "../src/lib/api.ts";

test("a failed database ping leaves backend health intact", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("/health/db")
      ? Response.json({ ok: false, error: "Database unavailable" }, { status: 503 })
      : Response.json({ ok: true, data: { status: "running" } }),
  );
  assert.deepEqual(await checkHealth(new AbortController().signal), {
    backend: true, database: false,
  });
});

test("network failures and unexpected response bodies are disconnected", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/health")) throw new TypeError("offline");
    return Response.json({ ok: true, data: { status: "unknown" } });
  });
  assert.deepEqual(await checkHealth(new AbortController().signal), {
    backend: false, database: false,
  });
});
