import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decodeEvents,
  examples,
  localDay,
  selectEvents,
  validate,
} from "../src/lib/events.ts";

const today = "2026-12-22";
const events = examples(new Date(2026, 11, 22));
test("example dates use the local calendar and cross the year boundary", () => {
  assert.equal(localDay(new Date(2026, 11, 22, 0, 5)), today);
  assert.equal(events[1].date, "2027-01-11");
});
test("today belongs to Upcoming and the previous day belongs to Past", () => {
  const date = events[0].date;
  assert.deepEqual(
    selectEvents(events, "Upcoming", "", date),
    events.slice(0, 2),
  );
  assert.deepEqual(selectEvents(events, "Past", "", date), events.slice(2));
});
test("search uses names and venues and respects the filter", () => {
  assert.deepEqual(selectEvents(events, "All events", "  SUMMit ", today), [
    events[0],
  ]);
  assert.deepEqual(selectEvents(events, "Past", "studio", today), [events[2]]);
  assert.deepEqual(selectEvents(events, "Upcoming", "studio", today), []);
});
test("invalid input is rejected", () => {
  for (const field of [
    { name: " " },
    { venue: "" },
    { date: "2026-02-29" },
    { cover: "unknown" },
  ]) {
    assert.ok(validate({ ...events[0], ...field }));
  }
  assert.equal(validate({ ...events[0], date: "2028-02-29" }), "");
});
test("storage preserves an empty list and rejects corrupted records and duplicate IDs", () => {
  assert.deepEqual(decodeEvents("[]"), []);
  assert.deepEqual(decodeEvents(JSON.stringify(events)), events);
  for (const raw of [
    "{",
    "[{}]",
    "null",
    JSON.stringify([events[0], events[0]]),
  ]) {
    assert.throws(() => decodeEvents(raw));
  }
});
