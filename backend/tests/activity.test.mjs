import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { DownloadActivity } from "../src/models/DownloadActivity.ts";
import { GuestSession } from "../src/models/GuestSession.ts";
import { Event } from "../src/models/Event.ts";
import { permissions, reconcile, retentionDays, day, track } from "../src/services/activity.service.ts";
import { reportingWindow, summarise } from "../src/controllers/downloadAnalytics.controller.ts";

const guest = { eventId: new Types.ObjectId(), _id: new Types.ObjectId(), consent: { _id: new Types.ObjectId() } };
const response = () => Object.assign(new EventEmitter(), { statusCode: 200, locals: { transferBytes: 123 } });

for (const kind of ["zip", "individual"]) {
  for (const outcome of ["completed", "failed", "interrupted"]) {
    test(kind + " records one " + outcome + " outcome even on duplicate events", async t => {
      const ids = Array.from({ length: kind === "zip" ? 5 : 1 }, () => randomUUID());
      const res = response();
      let record;
      t.mock.method(DownloadActivity.prototype, "save", async function () { record = this.toObject(); });
      t.mock.method(GuestSession, "exists", async () => true);
      t.mock.method(Event, "exists", async () => true);
      const finish = t.mock.method(DownloadActivity, "updateOne", async () => ({}));
      await track(res, guest, kind, ids);
      assert.equal(record.status, "started");
      assert.equal(record.requestedPhotoCount, ids.length);
      assert.equal(record.deliveredPhotoCount, 0);
      assert.equal(record.expiresAt - record.startedAt, retentionDays * day);
      res.writableFinished = outcome !== "interrupted";
      if (outcome === "failed") res.statusCode = 503;
      if (res.writableFinished) res.emit("finish");
      res.emit("close");
      res.emit("finish");
      assert.equal(finish.mock.callCount(), 1);
      const [where, { $set }, options] = finish.mock.calls[0].arguments;
      assert.equal(where.transferId, record.transferId);
      assert.equal(where.status, "started");
      assert.ok(!options.upsert);
      assert.equal($set.status, outcome);
      assert.equal($set.deliveredPhotoCount, outcome === "completed" ? ids.length : 0);
      assert.equal($set.bytesTransferred, outcome === "completed" ? 123 : undefined);
    });
  }
}

test("clearing a started row before finish never recreates it", async t => {
  const res = response();
  const records = new Map();
  t.mock.method(DownloadActivity.prototype, "save", async function () { records.set(this.transferId, this); });
  t.mock.method(GuestSession, "exists", async () => true);
  t.mock.method(Event, "exists", async () => true);
  t.mock.method(DownloadActivity, "updateOne", async (filter, update, options) => {
    if (records.has(filter.transferId) || options.upsert) records.set(filter.transferId, update.$set);
  });
  await track(res, guest, "zip", [randomUUID()]);
  assert.equal(records.size, 1);
  records.clear();
  res.writableFinished = true;
  res.emit("finish");
  assert.equal(records.size, 0);
});

test("optional tracking failure leaves delivery alone", async t => {
  t.mock.method(DownloadActivity.prototype, "save", async () => { throw Error(); });
  const res = response();
  await track(res, guest, "individual", [randomUUID()]);
  assert.equal(res.listenerCount("finish"), 0);
  assert.equal(res.statusCode, 200);
});

test("reconciliation targets only stale live starts", async t => {
  const write = t.mock.method(DownloadActivity, "updateMany", async () => ({}));
  const now = new Date();
  await reconcile({ eventId: guest.eventId }, now);
  const [where, change] = write.mock.calls[0].arguments;
  assert.equal(where.status, "started");
  assert.equal(where.eventId, guest.eventId);
  assert.equal(now - where.startedAt.$lt, 300000);
  assert.equal(where.expiresAt.$gt, now);
  assert.equal(change.$set.status, "interrupted");
});

test("UTC boundaries, empty totals and backward compatible defaults", () => {
  const now = new Date("2030-02-01T00:00:01.000Z");
  assert.equal(reportingWindow({ range: "today" }, now).from.toISOString(), "2030-02-01T00:00:00.000Z");
  const previous = reportingWindow({ from: "2030-01-31", to: "2030-01-31" }, now);
  assert.equal(previous.until.toISOString(), "2030-02-01T00:00:00.000Z");
  assert.throws(() => reportingWindow({ from: "2029-01-01", to: "2030-01-31" }, now));
  assert.throws(() => reportingWindow({ from: "2030-02-01", to: "2030-01-31" }, now));
  assert.throws(() => reportingWindow({ from: "2030-02-01", to: "2030-02-02" }, now));
  assert.equal(summarise([]).percent, 0);
  assert.deepEqual(permissions({}), { allowIndividualDownloads: true, allowBulkDownloads: true });
});
