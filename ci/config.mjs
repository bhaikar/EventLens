import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { check, Failure, node } from "./process.mjs";

const read = file => readFileSync(file, "utf8");
const required = {
  frontend: "NEXT_PUBLIC_API_URL",
  backend: "PORT FRONTEND_URL PUBLIC_APP_URL MONGODB_URI SESSION_SECRET REDIS_HOST REDIS_PORT REDIS_PASSWORD STORAGE_PROVIDER S3_ENDPOINT S3_ACCESS_KEY_ID S3_SECRET_ACCESS_KEY S3_BUCKET_NAME WORKER_CONCURRENCY GLOBAL_CONCURRENCY DOWNLOAD_HISTORY_RETENTION_DAYS",
  "ai-service": "AI_SERVICE_AUTH_TOKEN AI_PROVIDER AI_INFERENCE_ENABLED AI_REQUEST_TIMEOUT_MS AI_MAX_REQUEST_BYTES",
};
export function template(dir, contents) {
  const env = parseEnv(contents);
  if (required[dir].split(" ").some(key => !Object.hasOwn(env, key))) throw new Failure("missing template key");
  for (const [key, value] of Object.entries(env)) {
    if (/PASSWORD|TOKEN|SECRET|ACCESS_KEY/.test(key) && !/^($|replace-|your-)/i.test(value)) {
      throw new Failure("unexpected credential in template");
    }
  }
  if (dir === "ai-service" && env.AI_INFERENCE_ENABLED !== "false") throw new Failure("unsafe inference setting");
}

export async function config() {
  if (process.versions.node.split(".")[0] !== "24") throw new Failure("requires Node 24");
  for (const dir of Object.keys(required)) template(dir, read(dir + "/.env.example"));
  for (const dir of ["frontend", "backend"]) {
    const pkg = JSON.parse(read(dir + "/package.json"));
    const lock = JSON.parse(read(dir + "/package-lock.json"));
    for (const field of ["dependencies", "devDependencies"]) {
      const root = lock.packages[""][field];
      if (Object.keys({ ...root, ...pkg[field] }).some(k => pkg[field][k] !== root[k])) throw new Failure("lockfile mismatch");
    }
  }
  const files = (await check("git", ["ls-files", "-z"])).split("\0");
  const privatePath = /(^|\/)(\.env($|\.)|\.npmrc$|\.netrc$|\.aws\/|\.ssh\/|credentials.*\.json$|storageState\.json$|secrets?\/|uploads\/|backups\/|private-photos\/)|\.(env|pem|key|pfx|p12|dump|bson)(\.gz)?$/i;
  if (files.some(p => privatePath.test(p) && !p.endsWith("/.env.example"))) throw new Failure("private file tracked");
  for (const file of files.filter(p => /^ci\/.*\.mjs$/.test(p))) await check(node, ["--check", file]);
  return { node: process.versions.node };
}
