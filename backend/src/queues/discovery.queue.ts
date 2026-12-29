import { currentEvent } from "../services/guestSession.service.ts";
import { Queue } from "bullmq";
import { connection, log, type QueueConfig } from "../config/redis.ts";
import { GuestSession, permitted } from "../models/GuestSession.ts";
import { MockDiscoveryProvider, type PhotoDiscoveryProvider } from "../providers/MockDiscoveryProvider.ts";

export const discoveryAttempts = 3;
export const discoveryName = (c: QueueConfig) => c.PHOTO_QUEUE_NAME + "-discovery";

// Called for both initial dispatch and recovery after a missing Redis job.
export async function enqueueDiscovery(queue: Pick<Queue, "add">, key: string) {
  const eligible = () => ({
    ...permitted(), "discovery.key": key, "discovery.expiresAt": { $gt: new Date() },
    "discovery.status": { $in: ["Pending", "Queued", "Processing"] as const },
  });
  const guest = await GuestSession.findOne(eligible());
  if (!guest) return;
  if ((await currentEvent(guest))?.syntheticDemo !== true) {
    await GuestSession.updateOne(eligible(), { $unset: { discovery: 1 } });
    return;
  }
  // The guest can cancel or withdraw while we read the event.
  if (!await GuestSession.exists(eligible())) return;
  await queue.add("DEMO_DISCOVERY", { key }, { jobId: key });
  await GuestSession.updateOne({ ...eligible(), "discovery.status": "Pending" },
    { "discovery.status": "Queued" });
}

export function discoveryQueue(config: QueueConfig, provider: PhotoDiscoveryProvider = new MockDiscoveryProvider()) {
  const queue = new Queue(discoveryName(config), { connection: connection(config),
    defaultJobOptions: { attempts: discoveryAttempts, backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: true, removeOnFail: true, stackTraceLimit: 0 } });
  queue.on("error", () => log("discovery_queue_unavailable"));
  async function dispatch(key: string) {
    try {
      await enqueueDiscovery(queue, key);
    } catch { log("discovery_deferred"); }
  }
  let running = false;
  async function reconcile() {
    if (running) return;
    running = true;
    try {
      const rows = GuestSession.find({ ...permitted(), "discovery.status": { $in: ["Pending", "Queued", "Processing"] },
        "discovery.expiresAt": { $gt: new Date() } }).select("discovery.key").cursor();
      for await (const row of rows) {
        const key = row.discovery!.key;
        if (!await queue.getJob(key)) await dispatch(key);
      }
    } finally { running = false; }
  }
  async function discard(key?: string) {
    if (!key) return;
    await Promise.allSettled([queue.remove(key), provider.cancel(key), provider.removeResults(key)]);
  }
  return { queue, dispatch, reconcile, discard, provider, close: () => queue.close() };
}
export type DiscoveryQueue = ReturnType<typeof discoveryQueue>;
