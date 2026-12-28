import { Queue } from "bullmq";
import { connection, log, type QueueConfig } from "../config/redis.ts";
import { GuestSession, permitted } from "../models/GuestSession.ts";
import { MockDiscoveryProvider, type PhotoDiscoveryProvider } from "../providers/MockDiscoveryProvider.ts";

export const discoveryAttempts = 3;
export const discoveryName = (c: QueueConfig) => c.PHOTO_QUEUE_NAME + "-discovery";
export function discoveryQueue(config: QueueConfig, provider: PhotoDiscoveryProvider = new MockDiscoveryProvider()) {
  const queue = new Queue(discoveryName(config), { connection: connection(config),
    defaultJobOptions: { attempts: discoveryAttempts, backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: true, removeOnFail: true, stackTraceLimit: 0 } });
  queue.on("error", () => log("discovery_queue_unavailable"));
  async function dispatch(key: string) {
    try {
      await queue.add("DEMO_DISCOVERY", { key }, { jobId: key });
      await GuestSession.updateOne({ ...permitted(), "discovery.key": key, "discovery.status": "Pending" },
        { "discovery.status": "Queued" });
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
