import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { selectProvider } from "../src/providers/MockDiscoveryProvider.ts";
import { requestFor, expected } from "../src/providers/simulation.ts";
import { createAiClient } from "../src/services/ai.service.ts";

const config = { AI_PROVIDER: "fastapi_mock", AI_SERVICE_AUTH_TOKEN: randomBytes(32).toString("hex") };
const request = requestFor("Leo", randomUUID());
const reply = { ...request, provider: "fastapi_mock", status: "completed", matchedFixtureIds: expected(request) };

test("default is independent, bad modes fail closed", async () => {
  const local = selectProvider({ AI_SERVICE_URL: "invalid" });
  assert.equal(local.name, "local_mock");
  assert.equal(await local.available(), true);
  assert.deepEqual(await local.start(request), ["mint", "azure", "dawn"]);
  for (const env of [{ AI_PROVIDER: "invalid" }, { AI_INFERENCE_ENABLED: "true" },
    { AI_PROVIDER: "fastapi_mock" }, { ...config, AI_SERVICE_URL: "https://invalid.example" }]) {
    await assert.rejects(selectProvider(env).start(request), /configuration/);
  }
});

test("both providers return equivalent deterministic results including no matches", async t => {
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.endsWith("/ready")) return Response.json({ status: "ready" });
    const input = JSON.parse(init.body);
    return Response.json({ ...reply, ...input, matchedFixtureIds: expected(input) });
  });
  const remote = selectProvider(config);
  assert.equal(remote.name, "fastapi_mock");
  assert.equal(await remote.available(), true);
  for (const name of ["Mira", "Leo", "Noor"]) {
    const input = requestFor(name, randomUUID());
    const ids = await selectProvider({}).start(input);
    assert.deepEqual(await remote.start(input), ids);
    assert.deepEqual(await remote.start(input), ids);
  }
});

test("reject mismatched correlation, wrong scenes, duplicates, extra fields and non-JSON", async t => {
  const client = createAiClient(config);
  const stub = t.mock.method(globalThis, "fetch", async () => new Response("broken"));
  assert.equal((await client.simulate(request)).error, "invalid_response");
  for (const change of [{ requestId: "demo-" + randomUUID() }, { eventId: "other" }, { fixtureId: "demo-noor" },
    { status: "error" }, { extra: true }, { matchedFixtureIds: ["ember"] },
    { matchedFixtureIds: ["mint", "mint", "dawn"] }, { matchedFixtureIds: ["private.jpg"] }]) {
    stub.mock.mockImplementation(async () => Response.json({ ...reply, ...change }));
    assert.equal((await client.simulate(request)).error, "invalid_response");
  }
  stub.mock.mockImplementation(async () => new Response(null, { status: 401 }));
  await assert.rejects(selectProvider(config).start(request), /unauthorized/);
  stub.mock.mockImplementation(async () => { throw Error("connection refused"); });
  await assert.rejects(selectProvider(config).start(request), /unavailable/);
});
