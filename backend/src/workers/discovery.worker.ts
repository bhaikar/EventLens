import { randomUUID } from "node:crypto";
import { Worker } from "bullmq";
import { z } from "zod";
import { connection, log, type QueueConfig } from "../config/redis.ts";
import { GuestSession, permitted } from "../models/GuestSession.ts";
import { currentEvent } from "../services/guestSession.service.ts";
import { discoveryAttempts, discoveryName } from "../queues/discovery.queue.ts";
import { ProviderFailure, selectProvider, type PhotoDiscoveryProvider } from "../providers/MockDiscoveryProvider.ts";
import { authorised, requestFor } from "../providers/simulation.ts";

const input = z.strictObject({ key: z.uuid() });
const pending = (key: string) => ({
  ...permitted(), "discovery.key": key,
  "discovery.expiresAt": { $gt: new Date() },
  "discovery.status": { $in: ["Pending", "Queued", "Processing"] as const },
});

export async function discover(key: string, provider: PhotoDiscoveryProvider, delivery = 1) {
  const started = Date.now();
  const guest = await GuestSession.findOneAndUpdate(pending(key), {
    $set: { "discovery.status": "Processing", "discovery.startedAt": new Date(started) },
    $inc: { "discovery.attempts": 1 },
  }, { returnDocument: "after" });
  const d = guest?.discovery;
  if (!guest || !d) return;

  // A later claim supersedes a stalled worker, even across Redis restarts.
  const claim = () => ({ ...pending(key), _id: guest._id, "consent._id": guest.consent._id,
    "discovery.attempts": d.attempts, "discovery.status": "Processing" as const });
  const active = async () => {
    if ((await currentEvent(guest))?.syntheticDemo !== true) {
      await GuestSession.updateOne(claim(), { $unset: { discovery: 1 } });
      return false;
    }
    return Boolean(await GuestSession.exists(claim()));
  };
  let providerMs = 0;
  const record = (outcome: string, reason = "") => log("discovery", {
    requestId: "demo-" + key, provider: provider.name, attempt: d.attempts, outcome, reason,
    queueMs: Math.max(0, started - +d.createdAt), providerMs, totalMs: Date.now() - +d.createdAt,
  });
  if (!await active()) return record("cancelled");
  let ids: readonly string[];
  try {
    if ((d.provider === "mock" ? "local_mock" : d.provider) !== provider.name ||
        d.attempts > discoveryAttempts) throw new ProviderFailure("configuration");
    const request = requestFor(d.persona, key);
    const before = Date.now();
    try { ids = await provider.start(request); }
    finally { providerMs = Date.now() - before; }
    if (!authorised(request, ids)) throw new ProviderFailure("invalid_response");
  } catch (error) {
    if (!await active()) return record("cancelled");
    const reason = error instanceof ProviderFailure ? error.message : "provider_error";
    const retry = ["timeout", "unavailable", "provider_error"].includes(reason) &&
      Math.max(delivery, d.attempts) < discoveryAttempts;
    const result = await GuestSession.updateOne(claim(), retry ?
      { $set: { "discovery.status": "Queued" } } :
      { $set: { "discovery.status": "Failed",
        "discovery.errorReason": "Simulated discovery is temporarily unavailable. Please retry." },
        $inc: { failed: 1 } });
    if (!result.modifiedCount) return record("cancelled");
    record(retry ? "retry" : "failed", reason);
    if (retry) throw Error("Retry discovery");
    return;
  }

  if (!await active()) return record("cancelled");
  const matches = ids.map(fixture => ({ key: randomUUID(), fixture, status: "Available" }));
  const result = await GuestSession.updateOne(claim(), { $set: { "discovery.matches": matches,
    "discovery.status": "Completed", "discovery.completedAt": new Date() }, $inc: { completed: 1 } });
  record(result.modifiedCount ? "completed" : "cancelled");
}

export function discoveryWorker(config: QueueConfig, provider: PhotoDiscoveryProvider = selectProvider()) {
  const worker = new Worker(discoveryName(config), async job => {
    const parsed = input.safeParse(job.data);
    if (!parsed.success || job.name !== "DEMO_DISCOVERY") return;
    try { await discover(parsed.data.key, provider, job.attemptsMade + 1); }
    catch { throw Error("Discovery temporarily unavailable."); }
  }, { connection: connection(config, true), concurrency: 1, stalledInterval: 15000 });
  worker.on("error", () => log("discovery_connection_error"));
  return worker;
}
