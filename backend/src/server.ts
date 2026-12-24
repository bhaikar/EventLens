import { guestConfig } from "./config/guest.ts";
import { discoveryQueue } from "./queues/discovery.queue.ts";
import { redisConfig, log } from "./config/redis.ts";
import { photoQueue } from "./queues/photo.queue.ts";
import { clearAbandoned } from "./services/temporary.ts";
import { createApp } from "./app.ts";
import { publicAppUrl, readConfig } from "./config/env.ts";
import { connectDatabase, disconnectDatabase, pingDatabase } from "./config/database.ts";

import { sessionConfig } from "./config/session.ts";

import { storageConfig } from "./config/storage.ts";
import { objectStorage } from "./services/storage.service.ts";
import { photoService } from "./services/photo.service.ts";

const config = readConfig(process.env);
const auth = sessionConfig(process.env);
const jobs = photoQueue(redisConfig(process.env));
const discovery = guestConfig().enabled ? discoveryQueue(jobs.config) : undefined;
const photos = photoService(objectStorage(storageConfig(process.env)), jobs);
void clearAbandoned().catch(() => log("temporary_cleanup_deferred"));
const app = createApp(config.origin, pingDatabase, auth, publicAppUrl(process.env.PUBLIC_APP_URL ?? config.origin), photos, discovery);
function dispatch() {
  void discovery?.reconcile().catch(() => log("discovery_reconciliation_deferred"));
  void jobs.reconcile().catch(() => log("reconciliation_deferred"));
}
const reconcile = setInterval(dispatch, 10000);
function cleanup() {
  void jobs.queue.getJobCounts("waiting", "active", "completed", "failed", "delayed")
    .then(counts => log("queue_counts", counts)).catch(() => log("queue_unavailable"));
  void photos.recover().catch(() => console.warn("Photo cleanup deferred until services recover."));
}
const maintenance = setInterval(cleanup, 30000);
// Enable only for a trusted, directly connected TLS terminator.
if (auth.secure && process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
let stopping = false;
let retry: NodeJS.Timeout | undefined;

// Mongoose retries a lost connection itself, but not a failed first connection.
async function startDatabase() {
  try {
    await connectDatabase(config.uri);
    dispatch();
    cleanup();
  } catch {
    if (stopping) return;
    console.warn("MongoDB unavailable. Retrying in 5 seconds.");
    retry = setTimeout(startDatabase, 5000);
  }
}

const server = app.listen(config.port, process.env.HOST ?? "127.0.0.1", (error) => {
  if (error) {
    console.error("Unable to start HTTP server. Check the listening address and port.");
    process.exitCode = 1;
    return;
  }
  console.info(`EventLens API listening on port ${config.port}`);
  void startDatabase();
});

function shutdown() {
  if (stopping) return;
  stopping = true;
  clearTimeout(retry);
  clearInterval(maintenance);
  clearInterval(reconcile);
  console.info("Stopping EventLens API");
  const deadline = setTimeout(() => process.exit(1), jobs.config.SHUTDOWN_TIMEOUT_MS);
  deadline.unref();
  server.close(async () => {
    try {
      await Promise.all([jobs.close(), discovery?.close()]);
      photos.storage.close();
      await disconnectDatabase();
      console.info("Shutdown complete");
    } catch {
      console.error("Database shutdown failed");
      process.exitCode = 1;
    }
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
