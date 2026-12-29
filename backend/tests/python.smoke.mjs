import { mock } from "node:test";
import { Event } from "../src/models/Event.ts";
import { GuestSession } from "../src/models/GuestSession.ts";
import { digest } from "../src/services/guestSession.service.ts";
import { discover } from "../src/workers/discovery.worker.ts";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { selectProvider } from "../src/providers/MockDiscoveryProvider.ts";
import { requestFor } from "../src/providers/simulation.ts";

const local = selectProvider({});
const remote = selectProvider({ ...process.env, AI_PROVIDER: "fastapi_mock" });
if (process.argv.includes("--offline")) {
  await assert.rejects(remote.start(requestFor("Leo", randomUUID())), /unavailable/);
  console.log("Python offline, no fallback");
} else {
  assert.equal(await remote.available(), true);
  for (const profile of ["Mira", "Leo", "Noor"]) {
    const input = requestFor(profile, randomUUID());
    assert.deepEqual(await remote.start(input), await local.start(input));
  }
  console.log("Live FastAPI and local fixtures agree");
}

// Exercise the real worker and HTTP client with only the persistence boundary stubbed.
const key = randomUUID();
const event = { guestNonce: randomUUID(), status: "Published", guestAccessEnabled: true, syntheticDemo: true };
const offline = process.argv.includes("--offline");
const writes = [];
try {
  mock.method(Event, "findById", () => ({ select: () => event }));
  mock.method(GuestSession, "findOneAndUpdate", async () => ({
    invitationVersion: digest(event.guestNonce), consent: {},
    discovery: { persona: "Leo", provider: "fastapi_mock", createdAt: new Date(), attempts: 1 },
  }));
  mock.method(GuestSession, "exists", async () => true);
  mock.method(GuestSession, "updateOne", async (_, update) => {
    writes.push(update.$set);
    return { modifiedCount: 1 };
  });
  if (offline) {
    await assert.rejects(discover(key, remote), /Retry discovery/);
    assert.deepEqual(writes, [{ "discovery.status": "Queued" }]);
  } else {
    await discover(key, remote);
    assert.equal(writes.length, 1);
    assert.equal(writes[0]["discovery.status"], "Completed");
    assert.deepEqual(writes[0]["discovery.matches"].map(m => m.fixture), ["mint", "azure", "dawn"]);
  }
  console.log("Worker outcome verified with stubbed persistence");
} finally {
  mock.restoreAll();
}
