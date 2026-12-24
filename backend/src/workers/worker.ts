import { discoveryWorker } from "./discovery.worker.ts";
import { guestConfig } from "../config/guest.ts";
import { Redis } from "ioredis";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import mongoose from "mongoose";
import { redisConfig, log, connection } from "../config/redis.ts";
import { storageConfig } from "../config/storage.ts";
import { objectStorage } from "../services/storage.service.ts";
import { clearAbandoned } from "../services/temporary.ts";
import { photoWorker } from "./photo.worker.ts";

async function main() {
  const c = redisConfig(process.env);
  const storage = objectStorage(storageConfig(process.env));
  await clearAbandoned();
  await mongoose.connect(process.env.MONGODB_URI!, { dbName: process.env.NODE_ENV === "test" ? "eventlens_photo_test" : "eventlens",
    serverSelectionTimeoutMS: 5000, heartbeatFrequencyMS: 1500 });
  const worker = photoWorker(c, storage);
  const discovery = guestConfig().enabled ? discoveryWorker(c) : undefined;
  const client = new Redis(connection(c));
  client.on("error", () => log("heartbeat_connection_error"));
  let stopping = false;
  let checking = false;
  async function beat() {
    if (checking || stopping || !worker.isRunning() || (discovery && !discovery.isRunning()) || mongoose.connection.readyState !== 1) return;
    checking = true;
    try {
      await client.ping();
      await writeFile(join(tmpdir(), "eventlens-heartbeat-" + process.pid), String(Date.now()));
      const cpu = process.cpuUsage();
      log("heartbeat", { pid: process.pid, rss: process.memoryUsage.rss(), cpuUs: cpu.user + cpu.system });
    } catch { log("heartbeat_deferred"); }
    finally { checking = false; }
  }
  const timer = setInterval(beat, 5000);
  async function shutdown() {
    if (stopping) return;
    stopping = true;
    clearInterval(timer);
    setTimeout(() => process.exit(1), c.SHUTDOWN_TIMEOUT_MS).unref();
    await Promise.all([worker.close(), discovery?.close()]);
    client.disconnect();
    storage.close();
    await mongoose.disconnect();
    log("worker_stopped");
    process.exit(0);
  }
  const stop = () => void shutdown().catch(() => process.exit(1));
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  process.on("message", message => {
    if (message === "shutdown") stop();
    if (message === "stats") process.send?.({ cpu: process.cpuUsage(), rss: process.memoryUsage.rss() });
  });
  await Promise.all([worker.waitUntilReady(), discovery?.waitUntilReady()]);
  if (discovery) log("discovery_started");
  await beat();
  log("worker_started", { pid: process.pid });
}
main().catch(() => { log("worker_start_failed"); process.exit(1); });
