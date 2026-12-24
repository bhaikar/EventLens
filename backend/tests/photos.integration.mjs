import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { stat } from "node:fs/promises";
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
const docker = (...args) => execFileSync("docker", args, {
  encoding: "utf8", timeout: 120000, env: { ...process.env, ...keys },
}).trim();
const port = (id, number) => docker("port", id, number + "/tcp").split(":").at(-1);
let mongo, weed, base, service, server, endpoint, alice, bob, a, b;

async function start() {
  endpoint = "http://127.0.0.1:" + port(weed, 8333);
  service = photoService(objectStorage(storageConfig({
    STORAGE_PROVIDER: "seaweedfs", S3_ENDPOINT: endpoint, S3_REGION: "us-east-1",
    S3_ACCESS_KEY_ID: keys.AWS_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY: keys.AWS_SECRET_ACCESS_KEY,
    S3_BUCKET_NAME: keys.S3_BUCKET, S3_FORCE_PATH_STYLE: "true", MAX_UPLOAD_SIZE_MB: "1", EVENT_QUOTA_MB: "3",
  }), 5000));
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
      return;
    } catch { await wait(500); }
  }
  throw Error("Test bucket unavailable");
}

async function stop() {
  server?.close();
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
const send = (path, bytes, status = 201, name, type) => request(alice, "POST", path, form(bytes, name, type), status);
const get = path => request(alice, "GET", path);

before(async () => {
  // Fresh disposable containers only. No Compose env file or existing volume.
  weed = docker("run", "--rm", "-d", "-p", "127.0.0.1::8333", ...Object.keys(keys).flatMap(k => ["-e", k]),
    "chrislusf/seaweedfs:4.59", "mini", "-dir=/data", "-ip.bind=0.0.0.0", "-admin.ui=false", "-webdav=false");
  mongo = docker("run", "--rm", "-d", "--tmpfs", "/data/db", "--tmpfs", "/data/configdb",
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
    if (weed) docker("stop", weed);
    if (mongo) docker("stop", mongo);
  }
});

test("preserves original, applies orientation, strips EXIF, denies unsigned reads", async () => {
  const bytes = await image("red", 2000, 1000).jpeg().withExif({
    IFD0: { Artist: "Fictional" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "1/1 1/1 1/1" },
  }).withMetadata({ orientation: 6 }).toBuffer();
  const photo = await send(a, bytes, 201, "portrait.jpeg", "image/jpeg");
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
  assert.deepEqual(results.sort(), [201, 409]);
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
    const photo = await request(owner, "POST", path, form(bytes, "demo.webp", "image/webp"), 201);
    const id = "/" + photo.id;
    const parent = path.slice(0, -7);
    await request(owner, "POST", parent + "/publish");
    const { url } = await request(owner, "POST", parent + "/guest-link");
    const guest = new URL(url).pathname.replace("/e/", "/guest/");
    assert.deepEqual(Object.keys(await request(null, "GET", guest)).sort(), ["access", "coverTheme", "eventDate", "name"]);
    await request(null, "GET", guest + "/photos", {}, 404);
    for (const [cookie, code] of [[visitor, 404], [null, 401]]) {
      for (const suffix of ["", id, id + "/thumbnail", id + "/preview", id + "/download"]) {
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
  try { await send(path, await image("violet").png().toBuffer(), 503); }
  finally { service.storage.put = put; }
  const result = await get(path + "?status=Failed");
  assert.equal(result.stats.failed, 1);
  const row = await Photo.findById(result.items[0].id);
  assert.equal(await service.storage.exists(row.thumbnailKey), false);
  assert.equal(await service.storage.exists(row.storageKey), true);
  const ready = await request(alice, "POST", path + "/" + row.id + "/retry");
  assert.equal(ready.processingStatus, "Ready");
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
  try { await send(path, await image("pink").png().toBuffer(), 503); }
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
    await send(path, bytes, i < 4 ? 201 : 413);
  }
  assert.equal((await get(path)).stats.total, 4);
});

if (process.env.PHOTO_BENCH === "1") test("synthetic batches of 10, 50 and 100", async () => {
  for (const count of [10, 50, 100]) {
    const path = await create();
    const files = [];
    for (let i = 0; i < count; i++) {
      const svg = '<svg width="960" height="640" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g"><stop stop-color="#3918ee"/><stop offset="1" stop-color="rgb(' + i * 2 + ',180,90)"/></linearGradient></defs><rect width="960" height="640" fill="url(#g)"/></svg>';
      files.push(await sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer());
    }
    let peak = process.memoryUsage.rss(), done = 0, failed = 0, transfer = 0, processing = 0, cursor = 0;
    const sample = setInterval(() => { peak = Math.max(peak, process.memoryUsage.rss()); }, 50);
    const begin = performance.now();
    async function client() {
      while (cursor < files.length) {
        const res = await raw(alice, "POST", path, form(files[cursor++], "sample.jpg", "image/jpeg"));
        await res.arrayBuffer();
        if (!res.ok) { failed++; continue; }
        done++;
        const timings = res.headers.get("server-timing")?.match(/[0-9.]+/g) ?? [];
        transfer += Number(timings[0]);
        processing += Number(timings[1]);
      }
    }
    try { await Promise.all([client(), client(), client()]); }
    finally { clearInterval(sample); }
    const wallMs = Math.round(performance.now() - begin);
    const { stats } = await get(path);
    console.log("BENCH", JSON.stringify({ count, done, failed, wallMs, receiveMs: Math.round(transfer),
      processingMs: Math.round(processing), peakMiB: Math.round(peak / 1048576), ...stats }));
    assert.equal(stats.ready, count);
    assert.ok(transfer > 0 && processing > 0);
  }
});
