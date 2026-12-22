import { decodeEvents, examples, type EventRecord } from "./events";

const key = "eventlens.events.v1";

export function loadEvents() {
  const saved = localStorage.getItem(key);
  if (saved !== null) return decodeEvents(saved);
  const events = examples();
  saveEvents(events);
  return events;
}

export function saveEvents(events: EventRecord[]) {
  localStorage.setItem(key, JSON.stringify(events));
}
