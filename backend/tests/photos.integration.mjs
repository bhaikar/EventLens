import { testLabel } from "./ciLabel.mjs";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { execFileSync, fork } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Redis } from "ioredis";
import { photoQueue, jobId } from "../src/queues/photo.queue.ts";
import { photoWorker, processPhoto } from "../src/workers/photo.worker.ts";
import { clearAbandoned } from "../src/services/temporary.ts";
import { redisConfig, connection } from "../src/config/redis.ts";
import { stat, mkdtemp, mkdir, readdir, rm } from "node:fs/promises";
import mongoose from "mongoose";
import sharp from "sharp";
import { createApp } from "../src/app.ts";
import { pingDatabase } from "../src/config/database.ts";
import { Photo } from "../src/models/Photo.ts";
import { storageConfig } from "../src/config/storage.ts";
import { objectStorage } from "../src/services/storage.service.ts";
import { photoService } from "../src/services/photo.service.ts";

const origin = "http://127.0.0.1:3000";
const random = () => randomBytes(32).toString("hex");
const config = { secret: random(), secure: false, maxAge: 3600000 };
const keys = { AWS_ACCESS_KEY_ID: random().slice(0, 24), AWS_SECRET_ACCESS_KEY: random(), S3_BUCKET: "eventlens-photos" };
const password = random();
const docker = (...args) => execFileSync("docker", args, {
  encoding: "utf8", timeout: 120000, env: { ...process.env, ...keys, REDIS_PASSWORD: password },
}).trim();
const port = (id, number) => docker("port", id, number + "/tcp").split(":").at(-1);
let mongo, weed, base, service, server, endpoint, alice, bob, a, b;

let redis, jobs, worker, env, settings;
const consume = () => { worker = photoWorker(settings, service.storage); };
async function start(run = true) {
  endpoint = "http://127.0.0.1:" + port(weed, 8333);
  env = {
    REDIS_HOST: "127.0.0.1", REDIS_PORT: port(redis, 6379), REDIS_PASSWORD: password,
    JOB_BACKOFF_DELAY_MS: "250", NODE_ENV: "test", MONGODB_URI: "mongodb://127.0.0.1:" + port(mongo, 27017),
    STORAGE_PROVIDER: "seaweedfs", S3_ENDPOINT: endpoint, S3_REGION: "us-east-1",
    S3_ACCESS_KEY_ID: keys.AWS_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY: keys.AWS_SECRET_ACCESS_KEY,
    S3_BUCKET_NAME: keys.S3_BUCKET, S3_FORCE_PATH_STYLE: "true", MAX_UPLOAD_SIZE_MB: "1", EVENT_QUOTA_MB: "3",
  };
  settings = redisConfig(env);
  jobs = photoQueue(settings);
  service = photoService(objectStorage(storageConfig(env), 5000), jobs);
  server = createApp(origin, pingDatabase, config, origin, service).listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api/v1";
  await mongoose.connect("mongodb://127.0.0.1:" + port(mongo, 27017) + "/eventlens_photo_test", {
    serverSelectionTimeoutMS: 60000, heartbeatFrequencyMS: 1000, socketTimeoutMS: 5000,
  });
  // A bucket HEAD can succeed before the volume is writable immediately after restart.
  const probe = fileURLToPath(new URL("../package.json", import.meta.url));
  const length = (await stat(probe)).size;
  for (let i = 0; i < 30; i++) {
    try {
      await service.storage.ready();
      await service.storage.put("test-readiness", probe, length, "application/json");
      await service.storage.remove("test-readiness");
    } catch { await wait(500); continue; }
    await jobs.queue.waitUntilReady();
    await jobs.reconcile();
    if (run) consume();
    return;
  }
  throw Error("Test bucket unavailable");
}

async function stop() {
  server?.close();
  await worker?.close();
  worker = undefined;
  await jobs?.close();
  service?.storage.close();
  await mongoose.disconnect();
}

function raw(cookie, method, path, body, csrf = "1") {
  const multi = body instanceof FormData;
  return fetch(base + path, {
    method, headers: { Origin: origin, "X-EventLens-Request": csrf, ...(cookie && { Cookie: cookie }),
      ...(!multi && { "Content-Type": "application/json" }) },
    body: method === "GET" ? undefined : multi ? body : JSON.stringify(body ?? {}),
  });
}

async function request(cookie, method, path, body, status = 200, csrf) {
  const res = await raw(cookie, method, path, body, csrf);
  assert.equal(res.status, status, method + " " + path.split("/")[1] + " returned " + res.status);
  assert.match(res.headers.get("cache-control"), /no-store/);
  if (path === "/auth/login") return res.headers.get("set-cookie").split(";")[0];
  if (res.headers.get("content-type").startsWith("image/")) {
    assert.match(res.headers.get("cache-control"), /private/);
    return Buffer.from(await res.arrayBuffer());
  }
  return (await res.json()).data;
}

async function account(fullName) {
  const login = { email: fullName + "@example.test", password: random() };
  await request(null, "POST", "/auth/register", { ...login, fullName }, 201);
  return request(null, "POST", "/auth/login", login);
}

async function create(cookie = alice) {
  const event = await request(cookie, "POST", "/events", {
    name: "Fictional Studio", venue: "Hall A", category: "Other", eventDate: "2030-06-01",
  }, 201);
  return "/events/" + event.id + "/photos";
}
const image = (background, width = 128, height = 72) => sharp({ create: { width, height, channels: 3, background } });
function form(bytes, name = "test.png", type = "image/png") {
  const data = new FormData();
  data.append("photo", new Blob([bytes], { type }), name);
  return data;
}
async function until(check, timeout = 25000) {
  const end = Date.now() + timeout;
  do {
    const found = await check();
    if (found) return found;
    await wait(80);
  } while (Date.now() < end);
  throw Error("Timed out waiting for expected state");
}
const state = (id, processingStatus) => until(() => Photo.findOne({ _id: id, processingStatus }));
async function send(path, bytes, status = 202, name, type, expected = "Ready") {
  const photo = await request(alice, "POST", path, form(bytes, name, type), status);
  if (status !== 202) return;
  assert.equal(photo.uploadStatus, "Completed");
  assert.equal(photo.processingStatus, "Pending");
  await state(photo.photoId, expected);
  return get(path + "/" + photo.id);
}
const get = path => request(alice, "GET", path);

before(async () => {
  // Fresh disposable containers only. No Compose env file or existing volume.
  redis = docker("run", ...testLabel, "--rm", "-d", "-p", "127.0.0.1::6379", "-e", "REDIS_PASSWORD",
    "redis:8.12.2-alpine", "sh", "-ec",
    'printf "requirepass %s\\n" "$REDIS_PASSWORD" | redis-server - --maxmemory-policy noeviction --appendonly yes');
  weed = docker("run", ...testLabel, "--rm", "-d", "-p", "127.0.0.1::8333", ...Object.keys(keys).flatMap(k => ["-e", k]),
    "chrislusf/seaweedfs:4.59", "mini", "-dir=/data", "-ip.bind=0.0.0.0", "-admin.ui=false", "-webdav=false");
  mongo = docker("run", ...testLabel, "--rm", "-d", "--tmpfs", "/data/db", "--tmpfs", "/data/configdb",
    "-p", "127.0.0.1::27017", "mongo:8.0", "--dbpath", "/tmp");
  await start();
  alice = await account("Alice");
  bob = await account("Bob");
  a = await create();
  b = await create(bob);
});

after(async () => {
  try { await stop(); }
  finally {
    if (redis) docker("stop", redis);
    if (weed) docker("stop", weed);
    if (mongo) docker("stop", mongo);
  }
});

test("preserves original, applies orientation, strips EXIF, denies unsigned reads", async () => {
  const bytes = await image("red", 2000, 1000).jpeg().withExif({
    IFD0: { Artist: "Fictional" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "1/1 1/1 1/1" },
  }).withMetadata({ orientation: 6 }).toBuffer();
  const photo = await send(a, bytes, 202, "portrait.jpeg", "image/jpeg");
  assert.deepEqual([photo.width, photo.height], [1000, 2000]);
  assert.equal(photo.processingStatus, "Ready");
  assert.ok(!("storageKey" in photo || "ownerId" in photo || "checksum" in photo));
  const path = a + "/" + photo.id;
  assert.ok((await get(path + "/download")).equals(bytes));
  for (const [kind, size] of [["thumbnail", 400], ["preview", 1600]]) {
    const meta = await sharp(await get(path + "/" + kind)).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ["webp", size / 2, size]);
    assert.ok(!meta.exif && !meta.xmp && !meta.icc);
  }
  const row = await Photo.findById(photo.id);
  const bucket = endpoint + "/" + keys.S3_BUCKET;
  for (const suffix of ["", "/" + row.storageKey, "/" + row.previewKey, "/" + row.thumbnailKey]) {
    assert.equal((await fetch(bucket + suffix)).status, 403);
  }
  const temporary = await service.storage.signedDownload(row.storageKey);
  assert.ok(Buffer.from(await (await fetch(temporary)).arrayBuffer()).equals(bytes));
});

test("concurrent duplicates, independent same-name uploads, pagination and bulk deletion", async () => {
  const bytes = await image("blue").png().toBuffer();
  const path = await create();
  const results = await Promise.all([1, 2].map(async () => (await raw(alice, "POST", path, form(bytes))).status));
  assert.deepEqual(results.sort(), [202, 409]);
  await until(() => Photo.exists({ eventId: path.split("/")[2], processingStatus: "Ready" }));
  await send(a, bytes);
  const second = await send(path, await image("yellow").png().toBuffer());
  const page = await get(path + "?limit=1&page=2&status=Ready&sort=oldest");
  assert.equal(page.items[0].id, second.id);
  assert.equal(page.pages, 2);
  assert.equal(page.stats.ready, 2);
  assert.ok(page.stats.originals && page.stats.previews && page.stats.thumbnails);
  assert.equal((await sharp(await get(path + "/" + second.id + "/preview")).metadata()).width, 128);
  const rows = await Photo.find({ eventId: path.split("/")[2] });
  await request(alice, "DELETE", path, { ids: rows.map(p => p.id) });
  for (const p of rows) {
    for (const key of [p.storageKey, p.thumbnailKey, p.previewKey]) assert.equal(await service.storage.exists(key), false);
  }
  assert.equal((await get(path)).total, 0);
});

test("neither owner nor anonymous QR visitors can access another gallery", async () => {
  const bytes = await image("lime").webp().toBuffer();
  for (const [owner, visitor, path, other] of [[alice, bob, a, b], [bob, alice, b, a]]) {
    const photo = await request(owner, "POST", path, form(bytes, "demo.webp", "image/webp"), 202);
    const id = "/" + photo.id;
    const parent = path.slice(0, -7);
    await request(owner, "POST", parent + "/publish");
    const { url } = await request(owner, "POST", parent + "/guest-link");
    const guest = new URL(url).pathname.replace("/e/", "/guest/");
    assert.deepEqual(Object.keys(await request(null, "GET", guest)).sort(), ["access", "coverTheme", "eventDate", "name"]);
    await request(null, "GET", guest + "/photos", {}, 404);
    const admission = await raw(null, "POST", "/guest-sessions", { token: new URL(url).pathname.slice(3) });
    assert.equal(admission.status, 201);
    const guestCookie = admission.headers.get("set-cookie").split(";")[0];
    await request(guestCookie, "GET", "/guest-gallery", {}, 403);
    for (const [cookie, code] of [[visitor, 404], [null, 401], [guestCookie, 401]]) {
      for (const suffix of ["", "/processing-status", id, id + "/thumbnail", id + "/preview", id + "/download"]) {
        await request(cookie, "GET", path + suffix, {}, code);
      }
      await request(cookie, "POST", path, form(bytes), code);
      await request(cookie, "POST", path + id + "/retry", {}, code);
      await request(cookie, "DELETE", path + id, {}, code);
      await request(cookie, "DELETE", path, { ids: [photo.id] }, code);
    }
    await request(visitor, "GET", other + id, {}, 404);
    await request(visitor, "DELETE", other, { ids: [photo.id] }, 404);
    assert.equal((await request(owner, "GET", path + id)).id, photo.id);
  }
});

test("CSRF, forged types, executable data, corruption, dimensions and stream limits", async () => {
  const good = await image("blue").png().toBuffer();
  await request(alice, "POST", a, form(good), 403, "");
  const extra = form(good);
  extra.append("ownerId", "invalid");
  await request(alice, "POST", a, extra, 400);
  await send(a, Buffer.from("MZ executable"), 415);
  await send(a, good, 415, "fake.jpg", "image/jpeg");
  await send(a, good, 415, "fake.exe", "image/png");
  await send(a, good.subarray(0, 48), 422);
  await send(a, await image("navy", 12001, 1).png().toBuffer(), 422);
  await send(a, Buffer.alloc(1048577), 413);
});

test("interrupted requests release upload slots without records", async () => {
  const path = await create();
  for (let i = 0; i < 3; i++) {
    const req = http.request(base + path, { method: "POST", headers: {
      Cookie: alice, Origin: origin, "X-EventLens-Request": "1",
      "Content-Type": "multipart/form-data; boundary=test", "Content-Length": 999999,
    } });
    req.on("error", () => {});
    req.write('--test\r\nContent-Disposition: form-data; name="photo"; filename="one.png"\r\nContent-Type: image/png\r\n\r\n');
    req.write(Buffer.alloc(20000));
    await wait(250);
    req.destroy();
  }
  await wait(500);
  assert.equal((await get(path)).total, 0);
  await send(path, await image("cyan").png().toBuffer());
});

test("failed derivative upload cleans up partial objects and can be retried", async () => {
  const path = await create();
  const put = service.storage.put;
  service.storage.put = (key, ...args) => {
    if (key.includes("/previews/")) throw Error("injected failure");
    return put(key, ...args);
  };
  try { await send(path, await image("violet").png().toBuffer(), 202, undefined, undefined, "Failed"); }
  finally { service.storage.put = put; }
  await service.recover();
  const result = await get(path + "?status=Failed");
  assert.equal(result.stats.failed, 1);
  const row = await Photo.findById(result.items[0].id);
  assert.equal(await service.storage.exists(row.thumbnailKey), false);
  assert.equal(await service.storage.exists(row.storageKey), true);
  assert.equal(row.processingAttempts, 4);
  assert.doesNotMatch(row.lastProcessingError, /injected/);
  await request(alice, "POST", path + "/" + row.id + "/retry", {}, 202);
  const ready = await state(row.id, "Ready");
  assert.equal(ready.processingVersion, 2);
});

test("restarts MongoDB, SeaweedFS and the API and verifies the same original", async () => {
  const bytes = await image("purple").png().toBuffer();
  const photo = await send(a, bytes);
  await stop();
  docker("restart", mongo, weed);
  await start();
  assert.ok((await get(a + "/" + photo.id + "/download")).equals(bytes));
});

test("storage outage keeps deletion pending and recovery permits reupload and event cascade", async () => {
  const path = await create();
  const photo = await send(path, await image("green").png().toBuffer());
  const record = await Photo.findById(photo.id);
  const next = await image("black").png().toBuffer();
  docker("pause", weed);
  try {
    await request(alice, "GET", path + "/" + photo.id + "/thumbnail", {}, 503);
    await request(alice, "DELETE", path + "/" + photo.id, {}, 202);
    await send(path, next, 503);
    assert.equal((await Photo.findById(photo.id)).deletePending, true);
  } finally { docker("unpause", weed); }
  await service.recover();
  assert.equal(await service.storage.exists(record.storageKey), false);
  const replacement = await send(path, next);
  await request(alice, "DELETE", path.slice(0, -7));
  await service.recover();
  assert.equal(await Photo.findById(replacement.id), null);
  assert.ok(await Photo.exists({ eventId: b.split("/")[2] }));
});

test("database outage denies media and recovers", async () => {
  const path = a + "/" + (await get(a)).items[0].id + "/preview";
  docker("pause", mongo);
  try { await request(alice, "GET", path, {}, 503); }
  finally { docker("unpause", mongo); }
  for (let i = 0; i < 30 && !(await pingDatabase()); i++) await wait(500);
  await get(path);
});

test("cleanup survives derivative removal outage and a stale upload reservation", async () => {
  const path = await create();
  const { put, remove } = service.storage;
  service.storage.put = (key, ...args) => {
    if (key.includes("/previews/")) throw Error("simulated failure");
    return put(key, ...args);
  };
  service.storage.remove = async () => { throw Error("storage temporarily unavailable"); };
  try { await send(path, await image("pink").png().toBuffer(), 202, undefined, undefined, "Failed"); }
  finally { Object.assign(service.storage, { put, remove }); }
  const row = await Photo.findOne({ eventId: path.split("/")[2] });
  assert.equal(row.derivativesPending, true);
  await service.recover();
  assert.equal(await service.storage.exists(row.thumbnailKey), false);
  assert.equal(await service.storage.exists(row.storageKey), true);
  await Photo.collection.updateOne({ _id: row._id }, { $set: {
    uploadStatus: "Uploading", processingStatus: "Pending", updatedAt: new Date(0),
  } });
  await service.recover();
  assert.equal(await Photo.findById(row.id), null);
  assert.equal(await service.storage.exists(row.storageKey), false);
});

test("event quota counts original bytes", async () => {
  const path = await create();
  for (let i = 0; i < 5; i++) {
    const pixels = randomBytes(500 * 500 * 3);
    const bytes = await sharp(pixels, { raw: { width: 500, height: 500, channels: 3 } }).png().toBuffer();
    await send(path, bytes, i < 4 ? 202 : 413);
  }
  assert.equal((await get(path)).stats.total, 4);
});

const enqueue = async (path, colour) =>
  request(alice, "POST", path, form(await image(colour).png().toBuffer()), 202);
const task = (path, photo) => ({ photoId: photo.id, eventId: path.split("/")[2], processingVersion: 1 });

test("bounded owner status, backpressure, lost jobs and duplicate deliveries", async () => {
  await worker.close();
  const path = await create();
  const { MAX_PENDING_PHOTOS } = settings;
  try {
    settings.MAX_PENDING_PHOTOS = 2;
    const photo = await enqueue(path, "tan");
    await state(photo.id, "Queued");
    await send(path, await image("orange").png().toBuffer(), 429);
    const data = task(path, photo);
    const job = await jobs.queue.getJob(jobId(data));
    assert.deepEqual(job.data, data);
    assert.deepEqual(job.opts.removeOnComplete, { age: 86400, count: 1000 });
    assert.equal(job.opts.removeOnFail.count, 1000);
    const status = await get(path + "/processing-status?ids=" + photo.id);
    assert.deepEqual([status.total, status.queued, status.items[0].id], [1, 1, photo.id]);
    await request(alice, "GET", path + "/processing-status?ids=" + Array(101).fill(photo.id).join(","), {}, 400);
    await request(alice, "GET", path + "/" + photo.id + "/preview", {}, 409);
    await job.remove();
    await jobs.reconcile();
    assert.ok(await jobs.queue.getJob(jobId(data)));
    const duplicate = () => processPhoto({ name: "PROCESS_PHOTO", data, attemptsMade: 0 }, service.storage, settings);
    await Promise.all([duplicate(), duplicate()]);
    await duplicate();
    const row = await state(photo.id, "Ready");
    assert.equal(row.processingAttempts, 1);
    assert.equal((await get(path)).stats.previews, row.previewBytes);
    await assert.rejects(processPhoto({ name: "PROCESS_PHOTO", data: { ...data, extra: true } }, service.storage, settings),
      { name: "UnrecoverableError" });
    const next = await enqueue(path, "blue");
    await state(next.id, "Queued");
    await request(alice, "DELETE", path + "/" + next.id);
    await until(async () => !(await jobs.queue.getJob(jobId(task(path, next)))));
  } finally { settings.MAX_PENDING_PHOTOS = MAX_PENDING_PHOTOS; consume(); }
});

test("temporary write failure retries once and automatic retention prunes completed jobs", async () => {
  const path = await create();
  const put = service.storage.put;
  let fail = true;
  service.storage.put = (key, ...args) => {
    if (fail && key.includes("/previews/")) { fail = false; throw Error("simulated"); }
    return put(key, ...args);
  };
  try {
    const photo = await enqueue(path, "pink");
    const retrying = await state(photo.id, "Retrying");
    assert.ok(retrying.nextRetryAt);
    const row = await state(photo.id, "Ready");
    assert.equal(row.processingAttempts, 2);
    assert.equal(row.lastProcessingError, undefined);
    const id = jobId(task(path, photo));
    await until(async () => (await jobs.queue.getJob(id))?.isCompleted());
    await jobs.queue.add("PROCESS_PHOTO", task(path, photo), { removeOnComplete: { count: 1 } });
    await until(async () => !(await jobs.queue.getJob(id)));
    assert.equal((await Photo.findById(row.id)).processingAttempts, 2);
  } finally { service.storage.put = put; }
});

test("a lost MongoDB acknowledgement after the preview write cannot inflate totals", async () => {
  const path = await create();
  const update = Photo.updateOne;
  let injected = false;
  Photo.updateOne = function (filter, change, ...rest) {
    if (change.$set?.processingStatus === "Ready" && !injected) {
      injected = true;
      throw Error("simulated database failure");
    }
    return update.call(this, filter, change, ...rest);
  };
  try {
    const photo = await enqueue(path, "beige");
    const row = await state(photo.id, "Ready");
    assert.equal(row.processingAttempts, 2);
    const { stats } = await get(path);
    assert.deepEqual([stats.total, stats.thumbnails, stats.previews], [1, row.thumbnailBytes, row.previewBytes]);
  } finally { Photo.updateOne = update; }
});

test("a delayed retry can be cancelled and never restores a deleted photo", async () => {
  const path = await create();
  const put = service.storage.put;
  service.storage.put = (key, ...args) => {
    if (key.includes("/previews/")) throw Error("temporary outage");
    return put(key, ...args);
  };
  try {
    const photo = await enqueue(path, "salmon");
    await state(photo.id, "Retrying");
    await request(alice, "DELETE", path + "/" + photo.id);
    await wait(600);
    assert.equal(await Photo.findById(photo.id), null);
  } finally { service.storage.put = put; }
});

test("a corrupt private original fails permanently without repeated processing", async () => {
  const path = await create();
  await worker.close();
  const photo = await enqueue(path, "aqua");
  const row = await state(photo.id, "Queued");
  const file = fileURLToPath(new URL("../package.json", import.meta.url));
  await service.storage.put(row.storageKey, file, (await stat(file)).size, "image/png");
  consume();
  assert.equal((await state(photo.id, "Failed")).processingAttempts, 1);
  await request(alice, "DELETE", path + "/" + photo.id);
});

for (const cascade of [false, true]) test((cascade ? "event" : "photo") + " deletion while writing a derivative", async () => {
  const path = await create();
  const { put } = service.storage;
  const blocked = Promise.withResolvers(), release = Promise.withResolvers();
  service.storage.put = async (key, ...args) => {
    if (key.includes("/previews/")) { blocked.resolve(); await release.promise; }
    await put(key, ...args);
  };
  const photo = await enqueue(path, "gold");
  try {
    await blocked.promise;
    if (cascade) await request(alice, "DELETE", path.slice(0, -7));
    else await request(alice, "DELETE", path + "/" + photo.id, {}, 202);
    await request(alice, "GET", path + "/" + photo.id + "/download", {}, 404);
  } finally { service.storage.put = put; release.resolve(); }
  const row = await until(() => Photo.findOne({ _id: photo.id, claim: { $exists: false } }));
  await service.recover();
  assert.equal(await Photo.findById(photo.id), null);
  for (const key of [row.storageKey, row.previewKey, row.thumbnailKey]) assert.equal(await service.storage.exists(key), false);
});

test("reclaims only abandoned temporary directories", async () => {
  const root = await mkdtemp(join(tmpdir(), "photo-cleanup-"));
  const live = "eventlens-job-" + process.pid + "-abc123";
  try {
    for (const folder of [live, "unrelated", "eventlens-job-99999999-abc123"]) await mkdir(join(root, folder));
    await clearAbandoned(root);
    assert.deepEqual((await readdir(root)).sort(), [live, "unrelated"]);
  } finally { await rm(root, { recursive: true }); }
});

test("Redis outage accepts originals, then Redis and producer restart recover both pending and queued work", async () => {
  const path = await create();
  await worker.close();
  const first = await enqueue(path, "maroon");
  await state(first.id, "Queued");
  docker("pause", redis);
  let next;
  try {
    const start = performance.now();
    next = await enqueue(path, "green");
    assert.ok(performance.now() - start < 5000);
    await wait(2400);
    assert.equal((await Photo.findById(next.id)).dispatchPending, true);
  } finally { docker("unpause", redis); }
  await stop();
  docker("restart", redis);
  await start();
  await state(first.id, "Ready");
  await state(next.id, "Ready");
});

async function launch() {
  const child = fork(new URL("../src/workers/worker.ts", import.meta.url), [], {
    execArgv: [], env: { ...process.env, ...env }, silent: true,
  });
  const info = { child, ready: 0, stalled: 0, exit: once(child, "exit"), stopped: false };
  child.stderr.resume();
  child.stdout.setEncoding("utf8");
  let buffer = "";
  child.stdout.on("data", chunk => {
    buffer += chunk;
    while (buffer.includes("\n")) {
      const pos = buffer.indexOf("\n");
      const line = buffer.slice(0, pos);
      buffer = buffer.slice(pos + 1);
      if (!line.startsWith("{")) continue;
      const { event } = JSON.parse(line);
      if (event === "worker_started") info.started = true;
      if (event === "worker_stopped") info.stopped = true;
      if (event === "ready") info.ready++;
      if (event === "stalled") info.stalled++;
    }
  });
  try {
    await until(() => {
      if (child.exitCode !== null) throw Error("Independent worker failed to start");
      return info.started;
    });
    return info;
  } catch (error) { child.kill(); throw error; }
}

async function shutdown(info) {
  if (info.child.connected) info.child.send("shutdown");
  const [code] = await info.exit;
  assert.equal(code, 0);
  assert.ok(info.stopped);
}

test("a killed worker loses its lock, then a replacement handles the stalled job", async () => {
  await worker.close();
  const path = await create();
  const photo = await enqueue(path, "orchid");
  await state(photo.id, "Queued");
  docker("pause", weed);
  let lost;
  try {
    lost = await launch();
    await state(photo.id, "Processing");
  } finally {
    lost?.child.kill("SIGKILL");
    if (lost) await lost.exit;
    docker("unpause", weed);
  }
  const replacement = await launch();
  try {
    const recovered = await until(async () => {
      await wait(1200);
      await jobs.reconcile();
      return Photo.findOne({ _id: photo.id, processingStatus: "Ready" });
    }, 105000);
    assert.equal(recovered.processingAttempts, 2);
    assert.ok(replacement.stalled > 0);
  } finally { await shutdown(replacement); }
});

test("two independent workers drain the queue once each and finish gracefully", async () => {
  const path = await create();
  const pool = [];
  await jobs.queue.pause();
  try {
    for (let i = 0; i < 8; i++) await enqueue(path, "rgb(10,20," + i * 15 + ")");
    pool.push(await launch());
    pool.push(await launch());
    await jobs.queue.resume();
    await until(() => pool.reduce((sum, info) => sum + info.ready, 0) >= 8);
    assert.ok(pool.every(info => info.ready > 0));
    const rows = await Photo.find({ eventId: path.split("/")[2] });
    assert.equal(rows.length, 8);
    assert.ok(rows.every(r => r.processingStatus === "Ready" && r.processingAttempts === 1));
  } finally {
    await jobs.queue.resume();
    await Promise.all(pool.map(shutdown));
  }
});

function sampleWorker({ child }) {
  return new Promise((resolve, reject) => {
    child.once("message", ({ cpu, rss }) => resolve({ cpu: cpu.user + cpu.system, rss }));
    child.send("stats", error => { if (error) reject(error); });
  });
}

async function benchmark(pool, client, count, width, height, shared = false) {
  const owners = shared ? [alice, bob] : [pool.length === 1 ? alice : bob];
  const paths = await Promise.all(owners.map(create));
  const eventIds = paths.map(p => p.split("/")[2]);
  const files = [];
  for (let i = 0; i < count; i++) {
    const svg = '<svg width="' + width + '" height="' + height + '" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g"><stop stop-color="#3918ee"/><stop offset="1" stop-color="rgb(' + i * 2 + ',180,90)"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>';
    files.push(await sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer());
  }
  const stats = () => Promise.all(pool.map(sampleWorker));
  const initial = await stats();
  let peak = process.memoryUsage.rss(), workerPeak = 0, redisPeak = 0;
  let cursor = 0, receive = 0, ack = 0, latency = 0, probes = 0, stopped = false;
  const cpu = process.cpuUsage();
  const begin = performance.now();
  async function monitor() {
    do {
      peak = Math.max(peak, process.memoryUsage.rss());
      workerPeak = Math.max(workerPeak, ...(await stats()).map(s => s.rss));
      redisPeak = Math.max(redisPeak, Number((await client.info("memory")).match(/used_memory:(\d+)/)[1]));
      const t = performance.now();
      await request(owners[0], "GET", paths[0] + "/processing-status");
      latency += performance.now() - t;
      probes++;
      await wait(175);
    } while (!stopped);
  }
  async function upload() {
    while (cursor < files.length) {
      const idx = cursor++, owner = idx % owners.length;
      const t = performance.now();
      const res = await raw(owners[owner], "POST", paths[owner], form(files[idx], "sample.jpg", "image/jpeg"));
      await res.arrayBuffer();
      assert.equal(res.status, 202);
      receive += Number(res.headers.get("server-timing").match(/receive;dur=([0-9.]+)/)[1]);
      ack += performance.now() - t;
    }
  }
  const monitoring = monitor();
  try {
    await Promise.all([upload(), upload(), upload()]);
    const accepted = performance.now() - begin;
    await until(async () => (await Photo.countDocuments({ eventId: { $in: eventIds },
      processingStatus: { $in: ["Ready", "Failed"] } })) === count, 180000);
    const wall = performance.now() - begin;
    const used = process.cpuUsage(cpu);
    const final = await stats();
    const rows = await Photo.find({ eventId: { $in: eventIds } });
    const avg = field => Math.round(rows.reduce((sum, r) => sum + r[field], 0) / count);
    const ready = rows.filter(r => r.processingStatus === "Ready").length;
    const toMiB = bytes => +(bytes / 1048576).toFixed(1);
    console.log("BENCH", JSON.stringify({ workers: pool.length, owners: owners.length, count, width, height,
      ackAvgMs: Math.round(ack / count), batchMs: Math.round(accepted), receiveSumMs: Math.round(receive),
      waitAvgMs: avg("queueWaitMs"), processAvgMs: avg("processingDurationMs"), wallMs: Math.round(wall),
      ready, failed: count - ready, retries: rows.reduce((sum, r) => sum + r.processingAttempts - 1, 0),
      statusAvgMs: Math.round(latency / probes), apiMiB: toMiB(peak), workerMiB: toMiB(workerPeak), redisMiB: toMiB(redisPeak),
      apiCPUms: Math.round((used.user + used.system) / 1000),
      workersCPUms: Math.round(final.reduce((sum, s, i) => sum + s.cpu - initial[i].cpu, 0) / 1000),
      photosPerSec: +(1000 * ready / wall).toFixed(2) }));
    assert.equal(ready, count);
    assert.ok(rows.every(row => row.processingAttempts === 1));
  } finally { stopped = true; await monitoring; }
}

if (process.env.PHOTO_BENCH === "1") test("synthetic batches of 10, 50 and 100, large images and shared load", async () => {
  await worker.close();
  const client = new Redis(connection(settings));
  try {
    for (const workers of [1, 2]) {
      const pool = [];
      try {
        while (pool.length < workers) pool.push(await launch());
        for (const n of [10, 50, 100]) await benchmark(pool, client, n, 960, 640);
        await benchmark(pool, client, 2, 4000, 3000);
        await benchmark(pool, client, 2, 6000, 4000);
        await benchmark(pool, client, 20, 960, 640, true);
      } finally { await Promise.all(pool.map(shutdown)); }
    }
  } finally { client.disconnect(); }
});
