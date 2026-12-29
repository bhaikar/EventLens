import { enqueueDiscovery } from "../src/queues/discovery.queue.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { discover } from "../src/workers/discovery.worker.ts";
import { GuestSession } from "../src/models/GuestSession.ts";
import { Event } from "../src/models/Event.ts";
import { digest } from "../src/services/guestSession.service.ts";
import { selectProvider } from "../src/providers/MockDiscoveryProvider.ts";

// Exercise the worker without a database. Real query semantics are checked in guest.integration.mjs.
function setup(t) {
  const key = randomUUID();
  const state = { valid: true, attempts: 0, status: "Pending", completed: 0 };
  const event = { guestNonce: randomUUID(), status: "Published", guestAccessEnabled: true, syntheticDemo: true };
  const invitationVersion = digest(event.guestNonce);
  t.mock.method(Event, "findById", () => ({ select: () => state.deleted ? null : event }));
  t.mock.method(GuestSession, "findOneAndUpdate", async filter => {
    assert.equal(filter["consent.status"], "Accepted");
    assert.ok(filter.expiresAt.$gt instanceof Date);
    if (!state.valid || !filter["discovery.status"].$in.includes(state.status)) return null;
    state.status = "Processing";
    return { invitationVersion, consent: {}, discovery: { persona: "Leo", provider: "local_mock",
      createdAt: new Date(), attempts: ++state.attempts } };
  });
  const valid = filter => state.valid && filter["discovery.attempts"] === state.attempts &&
    filter["discovery.status"] === state.status && filter["discovery.key"] === key;
  t.mock.method(GuestSession, "exists", valid);
  t.mock.method(GuestSession, "updateOne", async (filter, update) => {
    if (!valid(filter)) return { modifiedCount: 0 };
    state.status = update.$set?.["discovery.status"] ?? "removed";
    state.completed += update.$inc?.completed ?? 0;
    return { modifiedCount: 1 };
  });
  const provider = selectProvider({});
  return { state, event, provider, run: () => discover(key, provider) };
}

test("duplicate delivery and restart publish once", async t => {
  const { state, run } = setup(t);
  state.status = "Processing";
  await run();
  await run();
  assert.equal(state.completed, 1);
});

test("transient failure retries twice and ends failed", async t => {
  const { state, provider, run } = setup(t);
  provider.start = async () => { throw Error("offline"); };
  await assert.rejects(run(), /Retry/);
  await assert.rejects(run(), /Retry/);
  await run();
  await run();
  assert.equal(state.status, "Failed");
  assert.equal(state.attempts, 3);
});

for (const [name, invalidate] of Object.entries({
  withdrawal: s => { s.valid = false; },
  cancellation: s => { s.status = "Cancelled"; },
  deletion: s => { s.deleted = true; },
  superseded: s => { s.attempts++; },
  rotation: (_, e) => { e.guestNonce = randomUUID(); },
  revocation: (_, e) => { e.guestAccessEnabled = false; },
  archive: (_, e) => { e.status = "Archived"; },
})) {
  test(name + " during processing prevents publication", async t => {
    const { state, event, provider, run } = setup(t);
    const original = provider.start.bind(provider);
    provider.start = input => { invalidate(state, event); return original(input); };
    await run();
    assert.equal(state.completed, 0);
  });
}

test("dispatch checks the invitation and session before sending only the request key", async t => {
  const key = randomUUID();
  const event = { guestNonce: randomUUID(), guestAccessEnabled: true, status: "Published", syntheticDemo: true };
  const guest = { invitationVersion: digest(event.guestNonce) };
  const queue = { add: t.mock.fn() };
  const write = t.mock.method(GuestSession, "updateOne", async () => ({}));
  t.mock.method(GuestSession, "findOne", async filter => {
    assert.equal(filter["discovery.key"], key);
    assert.equal(filter["consent.status"], "Accepted");
    assert.ok(filter["discovery.expiresAt"].$gt instanceof Date);
    assert.ok(filter.expiresAt.$gt instanceof Date);
    return guest;
  });
  t.mock.method(Event, "findById", () => ({ select: () => event }));
  const eligible = t.mock.method(GuestSession, "exists", async () => false);

  await enqueueDiscovery(queue, key);
  assert.equal(queue.add.mock.callCount(), 0);
  eligible.mock.mockImplementation(async () => true);
  await enqueueDiscovery(queue, key);
  assert.deepEqual(queue.add.mock.calls[0].arguments, ["DEMO_DISCOVERY", { key }, { jobId: key }]);

  event.guestNonce = randomUUID();
  await enqueueDiscovery(queue, key);
  assert.equal(queue.add.mock.callCount(), 1);
  assert.deepEqual(write.mock.calls.at(-1).arguments[1], { $unset: { discovery: 1 } });
});

test("the worker refuses a mismatched provider even when local fixtures are available", async t => {
  const { state, provider, run } = setup(t);
  provider.name = "fastapi_mock";
  const start = t.mock.method(provider, "start");
  await run();
  assert.equal(start.mock.callCount(), 0);
  assert.equal(state.status, "Failed");
  assert.equal(state.completed, 0);
});
