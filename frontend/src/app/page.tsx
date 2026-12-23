"use client";

import { useEffect, useState } from "react";
import {
  Aperture,
  CalendarDays,
  HardDrive,
  MapPin,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { Editor } from "@/components/Editor";
import { Cover } from "@/components/Cover";
import { Connectivity } from "@/components/Connectivity";
import {
  localDay,
  selectEvents,
  type EventRecord,
  type Filter,
} from "@/lib/events";
import { loadEvents, saveEvents } from "@/lib/storage";

const formatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const filters: Filter[] = ["All events", "Upcoming", "Past"];

export default function Dashboard() {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [today, setToday] = useState("");
  const [filter, setFilter] = useState<Filter>("All events");
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<EventRecord | "new" | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    try {
      setEvents(loadEvents());
      setToday(localDay());
      setState("ready");
    } catch {
      setState("error");
    }
    const timer = setInterval(() => setToday(localDay()), 60000);
    return () => clearInterval(timer);
  }, []);

  const visible = selectEvents(events, filter, search, today);
  function reset() {
    setFilter("All events");
    setSearch("");
  }
  function commit(record: EventRecord | null) {
    if (!editor) return;
    const next =
      editor === "new"
        ? [...events]
        : events.filter((row) => row.id !== editor.id);
    if (record) next.unshift(record);
    saveEvents(next);
    setEvents(next);
    setEditor(null);
    if (record) reset();
    setNotice(
      !record
        ? "Event deleted"
        : editor === "new"
          ? "Event created"
          : "Changes saved",
    );
  }
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <>
      <header>
        <div className="shell flex items-center justify-between">
          <div className="brand">
            <Aperture size={30} color="#3b43de" strokeWidth={2.4} />
            EventLens
          </div>
          <Connectivity />
          <div className="local">
            <HardDrive size={16} />
            Local workspace
          </div>
        </div>
      </header>

      <main className="shell">
        <div className="intro flex justify-between items-center gap-2">
          <h1>Your events</h1>
          <button
            className="primary"
            disabled={state !== "ready"}
            onClick={() => setEditor("new")}
          >
            <Plus size={19} />
            New event
          </button>
        </div>
        {state === "loading" && <p role="status">Loading events…</p>}
        {state === "error" && (
          <p role="alert">
            Couldn’t open your saved events. Check that browser storage is
            available and reload. Your data hasn’t been overwritten.
          </p>
        )}
        {state === "ready" && (
          <>
            <div className="toolbar">
              <div className="filters" role="group" aria-label="Filter events">
                {filters.map((item) => (
                  <button
                    key={item}
                    aria-pressed={filter === item}
                    onClick={() => setFilter(item)}
                  >
                    {item}{" "}
                    <span>{selectEvents(events, item, "", today).length}</span>
                  </button>
                ))}
              </div>
              <label className="search">
                <Search size={18} />
                <input
                  type="search"
                  placeholder="Search events or venues"
                  aria-label="Search events or venues"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </div>
            <section
              className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
              aria-label="Event list"
            >
              {visible.map((event) => (
                <button
                  type="button"
                  className="card"
                  key={event.id}
                  onClick={() => setEditor(event)}
                  aria-label={"Edit " + event.name}
                >
                  <div className="art">
                    <Cover theme={event.cover} />
                    <span className="status">
                      {event.date < today
                        ? "Past"
                        : event.date === today
                          ? "Today"
                          : "Upcoming"}
                    </span>
                  </div>
                  <div className="details">
                    <div className="flex justify-between gap-3 items-center mb-3">
                      <h2>{event.name}</h2>
                      <Pencil size={16} className="shrink-0 text-slate-500" />
                    </div>
                    <p>
                      <CalendarDays size={16} />
                      <time dateTime={event.date}>
                        {formatter.format(new Date(event.date))}
                      </time>
                    </p>
                    <p>
                      <MapPin size={16} />
                      {event.venue}
                    </p>
                  </div>
                </button>
              ))}
            </section>
            {!visible.length && (
              <div className="empty">
                <h2>
                  {events.length
                    ? "No matching events"
                    : "Create your first event"}
                </h2>
                {events.length ? (
                  <button className="secondary" onClick={reset}>
                    Clear filters
                  </button>
                ) : (
                  <p>Use New event to add a name, date and venue.</p>
                )}
              </div>
            )}
            <footer>
              {events.some((e) => e.id.startsWith("sample-")) &&
                "Includes editable sample events. "}
              Changes are saved only in this browser.
              <a className="demo-entry" href="/login">Organiser sign in</a>
            </footer>
          </>
        )}
      </main>
      {editor && (
        <Editor
          initial={editor === "new" ? null : editor}
          close={() => setEditor(null)}
          commit={commit}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </>
  );
}
