import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { createAiClient } from "../src/services/ai.service.ts";

const data = { requestId: "demo-request-1", eventId: "demo-event-1", fixtureId: "demo-fixture-1" };

test("client keeps health public and protects synthetic validation", async (t) => {
  const token = randomBytes(32).toString("hex");
  const client = createAiClient({ AI_SERVICE_AUTH_TOKEN: token });
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith("/health")) return Response.json({ status: "ok" });
    if (options.headers.authorization !== "Bearer " + token) return new Response(null, { status: 401 });
    return Response.json({ ...JSON.parse(options.body), provider: "mock", status: "validated" });
  });
  assert.deepEqual(await client.health(), { ok: true, data: { status: "ok" } });
  assert.equal(mock.mock.calls[0].arguments[1].headers, undefined);
  assert.equal((await client.validate(data)).data.status, "validated");
  assert.equal((await client.validate({ ...data, photo: true })).error, "invalid_request");
  assert.equal((await createAiClient({}).validate(data)).error, "configuration");
  assert.equal((await createAiClient({ AI_INFERENCE_ENABLED: "true" }).health()).error, "configuration");
  assert.equal(mock.mock.callCount(), 2);
});

test("client aborts stalled requests", async (t) => {
  t.mock.method(globalThis, "fetch", (_, { signal }) => new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, 1000);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  }));
  assert.equal((await createAiClient({ AI_REQUEST_TIMEOUT_MS: "100" }).health()).error, "timeout");
});

test("offline, rejected and malformed responses have safe errors", async (t) => {
  const client = createAiClient({});
  const mock = t.mock.method(globalThis, "fetch", async () => { throw Error("private"); });
  assert.deepEqual(await client.health(), { ok: false, error: "unavailable" });
  for (const [status, error] of [[401, "unauthorized"], [503, "unavailable"], [200, "invalid_response"]]) {
    mock.mock.mockImplementation(async () => Response.json({ detail: "private" }, { status }));
    assert.deepEqual(await client.health(), { ok: false, error });
  }
});
