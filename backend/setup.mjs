import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const template = readFileSync(new URL(".env.example", import.meta.url), "utf8");
const app = new URL(".env", import.meta.url);
const local = new URL(".env.seaweed", import.meta.url);
const existing = existsSync(app) ? parseEnv(readFileSync(app, "utf8")) : {};
const weed = existsSync(local) ? parseEnv(readFileSync(local, "utf8")) : {};
const usingLocal = (existing.STORAGE_PROVIDER ?? "seaweedfs") === "seaweedfs";
const access = weed.AWS_ACCESS_KEY_ID || (usingLocal && existing.S3_ACCESS_KEY_ID) || randomBytes(16).toString("hex");
const secret = weed.AWS_SECRET_ACCESS_KEY || (usingLocal && existing.S3_SECRET_ACCESS_KEY) || randomBytes(32).toString("hex");
const bucket = weed.S3_BUCKET || (usingLocal && existing.S3_BUCKET_NAME) || "eventlens-photos";
if (usingLocal && ((existing.S3_ACCESS_KEY_ID && existing.S3_ACCESS_KEY_ID !== access) ||
    (existing.S3_SECRET_ACCESS_KEY && existing.S3_SECRET_ACCESS_KEY !== secret) ||
    (existing.S3_BUCKET_NAME && existing.S3_BUCKET_NAME !== bucket))) {
  throw new Error("Local storage settings disagree. Preserve the original credentials.");
}
if (!/^[\w-]{16,}$/.test(access) || !/^[\w-]{32,}$/.test(secret) ||
    secret.startsWith("replace-") || !/^[a-z0-9.-]+$/.test(bucket)) {
  throw new Error("Invalid local storage settings.");
}
if (!existsSync(local)) {
  const admin = randomBytes(32).toString("hex");
  writeFileSync(local, `AWS_ACCESS_KEY_ID=${access}\nAWS_SECRET_ACCESS_KEY=${secret}\nS3_BUCKET=${bucket}\nWEED_ADMIN_PASSWORD=${admin}\n`,
    { flag: "wx", mode: 0o600 });
}
const redisFile = new URL(".env.redis", import.meta.url);
const redis = existsSync(redisFile) ? parseEnv(readFileSync(redisFile, "utf8")) : {};
const password = existing.REDIS_PASSWORD || redis.REDIS_PASSWORD || randomBytes(32).toString("hex");
if (!/^[a-f0-9]{64}$/i.test(password) || (existsSync(redisFile) && redis.REDIS_PASSWORD !== password)) {
  throw new Error("Check the local Redis password files. No credentials were replaced.");
}
if (!existsSync(redisFile)) writeFileSync(redisFile, "REDIS_PASSWORD=" + password + "\n", { flag: "wx", mode: 0o600 });
const defaults = template.replace("replace-with-random-redis-password", password).replace("replace-with-random-secret", randomBytes(48).toString("hex"))
  .replace("replace-with-local-key", access).replace("replace-with-local-secret", secret);
if (!existsSync(app)) writeFileSync(app, defaults, { flag: "wx", mode: 0o600 });
else {
  const missing = defaults.split(/\r?\n/).filter(line => (/^(GUEST_|REDIS_|PHOTO_QUEUE_|WORKER_|GLOBAL_CONCURRENCY|MAX_JOB_|JOB_BACKOFF_|MAX_PENDING_|QUEUE_RETENTION_|SHUTDOWN_)/.test(line) || (usingLocal && /^(STORAGE_|S3_|MAX_UPLOAD_|EVENT_QUOTA_)/.test(line)))
    && !(line.split("=")[0] in existing));
  if (missing.length) appendFileSync(app, "\n" + missing.join("\n") + "\n");
}
console.info("Local storage configured. Existing application values preserved.");
