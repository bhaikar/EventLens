import { Worker } from "bullmq";
import { z } from "zod";
import { connection, log, type QueueConfig } from "../config/redis.ts";
import { GuestSession, permitted } from "../models/GuestSession.ts";
import { currentEvent } from "../services/guestSession.service.ts";
import { discoveryName } from "../queues/discovery.queue.ts";
import { MockDiscoveryProvider, type PhotoDiscoveryProvider } from "../providers/MockDiscoveryProvider.ts";

const input = z.strictObject({ key: z.uuid() });
const pending = (key: string) => ({
  ...permitted(), "discovery.key": key, "discovery.provider": "mock",
  "discovery.expiresAt": { $gt: new Date() },
  "discovery.status": { $in: ["Pending", "Queued", "Processing"] as const },
});

export async function discover(key: string, provider: PhotoDiscoveryProvider) {
  const guest = await GuestSession.findOneAndUpdate(pending(key),
    { "discovery.status": "Processing", "discovery.startedAt": new Date() }, { returnDocument: "after" });
  if (!guest?.discovery) return;
  const available = async () => (await currentEvent(guest))?.syntheticDemo === true;
  const cancel = () => GuestSession.updateOne(pending(key), { $unset: { discovery: 1 } });
  if (!await available()) { await cancel(); return; }
  try {
    const matches = await provider.start(guest.discovery.persona);
    if (!await available()) { await cancel(); return; }
    // Only the still-consenting session with this request may publish. The bounded
    // match array is replaced once, even on repeated delivery after a crash.
    await GuestSession.updateOne(pending(key), { $set: { "discovery.matches": matches,
      "discovery.status": "Completed", "discovery.completedAt": new Date() }, $inc: { completed: 1 } });
  } catch {
    await GuestSession.updateOne(pending(key), { $set: { "discovery.status": "Failed",
      "discovery.errorReason": "Could not prepare the demonstration." }, $inc: { failed: 1 } });
  }
}

export function discoveryWorker(config: QueueConfig, provider: PhotoDiscoveryProvider = new MockDiscoveryProvider()) {
  const worker = new Worker(discoveryName(config), async job => {
    const parsed = input.safeParse(job.data);
    if (!parsed.success || job.name !== "DEMO_DISCOVERY") return;
    try { await discover(parsed.data.key, provider); }
    catch { throw Error("Discovery temporarily unavailable."); }
  }, { connection: connection(config, true), concurrency: 2, stalledInterval: 15000 });
  worker.on("error", () => log("discovery_connection_error"));
  return worker;
}
