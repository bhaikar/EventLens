"use client";

import { useEffect, useState } from "react";
import { Archive, CalendarDays, CheckCircle2, Ellipsis, LayoutGrid, List, MapPin, Pencil, Plus, Search, Timer } from "lucide-react";
import { categories, eventRequest, formatDay, type Directory, type ManagedEvent } from "@/lib/event-api";
import { localDay } from "@/lib/events";
import { Cover } from "./Cover";
import { EventForm } from "./EventForm";
import { CreateDemo } from "./GuestAnalytics";
import { Management } from "./Management";

const initialFilters = { search: "", category: "", status: "", period: "", sort: "newest", page: "1" };
const metrics = [
  ["total", "Total events", CalendarDays], ["published", "Published", CheckCircle2],
  ["upcoming", "Upcoming", Timer], ["archived", "Archived", Archive],
] as const;

export function EventWorkspace({ name, eventId }: { name: string; eventId?: string }) {
  const [filters, setFilters] = useState(initialFilters);
  const [list, setList] = useState(false);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<Directory | ManagedEvent>();
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<{ event?: ManagedEvent }>();
  const [busy, setBusy] = useState(false);
  const today = now ? localDay(new Date(now)) : "";

  function refresh() { setRevision(value => value + 1); }

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 10000);
    function focus() { setNow(Date.now()); refresh(); }
    window.addEventListener("focus", focus);
    window.addEventListener("pageshow", focus);
    if (window.location.search === "?deleted") {
      setNotice("Event deleted.");
      window.history.replaceState(null, "", window.location.pathname);
    }
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", focus);
      window.removeEventListener("pageshow", focus);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!today) return;
    let live = true;
    setError("");
    const params = new URLSearchParams({ today });
    for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
    const suffix = eventId ? "/" + (/^[0-9a-f]{24}$/i.test(eventId) ? eventId : "invalid") : "?" + params;
    const timer = setTimeout(async () => {
      try {
        const result = await eventRequest<Directory | ManagedEvent>(suffix);
        if (!live) return;
        if ("items" in result && result.page > Math.max(result.pages, 1)) {
          setFilters({ ...filters, page: String(Math.max(result.pages, 1)) });
        } else setData(result);
      } catch (failure) {
        if (live) { setError((failure as Error).message); setData(undefined); }
      }
    }, filters.search ? 250 : 0);
    return () => { live = false; clearTimeout(timer); };
  }, [eventId, filters, revision, today]);

  function filter(key: keyof typeof filters, value: string) {
    setFilters(current => ({ ...current, page: "1", [key]: value }));
  }

  async function action(event: ManagedEvent, label: string, suffix: string, method = "POST") {
    const warning = label === "Delete" ? "This permanently deletes the event, its photos and its guest link."
      : ["Archive", "Regenerate link", "Disable access"].includes(label) ? "The current link and QR code will stop working."
      : label === "Publish" ? "Guest access stays off until you generate a link." : "Anyone with the link can see the guest page.";
    if (busy || !window.confirm(label + " “" + event.name + "”? " + warning)) return;
    setBusy(true);
    try {
      await eventRequest("/" + event.id + suffix, method);
      if (label === "Delete" && eventId) return window.location.replace("/dashboard?deleted");
      setNotice(label === "Delete" ? "Event deleted." : "Event updated.");
      refresh();
    } catch (failure) {
      setError((failure as Error).message);
    } finally { setBusy(false); }
  }

  function controls(event: ManagedEvent) {
    const expired = !!event.guestLinkExpiresAt && Date.parse(event.guestLinkExpiresAt) <= now;
    const access = expired ? "Expired" : event.guestAccessEnabled ? "On" : "Off";
    const edit = <button className="secondary" onClick={() => setForm({ event })}><Pencil size={15}/>Edit</button>;
    const lifecycle = <>
      {event.status !== "Published" && <button disabled={busy} className="primary"
        onClick={() => action(event, "Publish", "/publish")}>Publish</button>}
      {event.status !== "Archived" && <button disabled={busy} className="secondary"
        onClick={() => action(event, "Archive", "/archive")}>Archive</button>}
    </>;
    const remove = <button disabled={busy} className="danger" onClick={() => action(event, "Delete", "", "DELETE")}>Delete</button>;
    return { edit, lifecycle, remove, access };
  }

  const directory = data && "items" in data ? data : undefined;
  const create = <button className="primary" onClick={() => setForm({})}><Plus size={19}/>Create event</button>;
  return <div className="events-space">
    {notice && <div role="status" className="ev-toast"><CheckCircle2 size={18}/>{notice}</div>}
    {form && <EventForm event={form.event} close={() => setForm(undefined)} saved={() => {
      setForm(undefined);
      if (!form.event) setFilters(initialFilters);
      setNotice(form.event ? "Changes saved." : "Draft saved.");
      refresh();
    }}/>}
    {eventId ? <a className="ev-back" href="/dashboard">← All events</a> : <>
      <div className="ev-heading ev-line">
        <div><p>Welcome back, {name}</p><h1>Your events</h1></div><div className="ev-buttons"><CreateDemo/>{create}</div>
      </div>
      <div className="metrics">{metrics.map(([key, label, Icon]) =>
        <div key={key}><span><Icon size={22}/></span><div>{label}<strong>{directory?.stats[key] ?? "–"}</strong></div></div>
      )}</div>
      <div className="ev-tools">
        <label><Search size={18}/><input type="search" aria-label="Search events" placeholder="Search by name or venue"
          maxLength={100} value={filters.search} onChange={e => filter("search", e.target.value)}/></label>
        <select aria-label="Filter by category" value={filters.category} onChange={e => filter("category", e.target.value)}>
          <option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by status" value={filters.status} onChange={e => filter("status", e.target.value)}>
          <option value="">All statuses</option><option>Draft</option><option>Published</option><option>Archived</option>
        </select>
        <select aria-label="Filter by date" value={filters.period} onChange={e => filter("period", e.target.value)}>
          <option value="">All dates</option><option>Upcoming</option><option>Today</option><option>Past</option>
        </select>
        <select aria-label="Sort events" value={filters.sort} onChange={e => filter("sort", e.target.value)}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
          <option value="date">Earliest date</option><option value="date-desc">Latest date</option><option value="name">Name A–Z</option>
        </select>
        <div><button aria-label="Grid view" aria-pressed={!list} onClick={() => setList(false)}><LayoutGrid size={18}/></button>
          <button aria-label="List view" aria-pressed={list} onClick={() => setList(true)}><List size={19}/></button></div>
      </div>
    </>}
    {error && <div className="ev-error" role="alert">{error}<button className="secondary" onClick={refresh}>Retry</button></div>}
    {!data && !error && <div className="ev-grid" aria-label="Loading events" aria-busy="true"><i/><i/><i/></div>}
    {data && "id" in data && <Management event={data} {...controls(data)} busy={busy}
      notify={setNotice} action={(label, method) => action(data, label, "/guest-link", method)}/>}
    {directory && <>
      {!directory.items.length && <section className="ev-blank">
        <div><Cover theme="Sunset"/><Cover theme="Bloom"/><Cover theme="Wave"/></div>
        {directory.stats.total ? <><h2>No matching events</h2>
          <button className="secondary" onClick={() => setFilters(initialFilters)}>Clear filters</button></>
          : <><h2>Plan your first event</h2><p>Start with a private draft. Share a guest QR code when you’re ready.</p>
            <button className="secondary" onClick={() => setForm({})}>Start a draft</button></>}
      </section>}
      <div className={list ? "ev-list" : "ev-grid"}>{directory.items.map(event => {
        const { edit, lifecycle, remove, access } = controls(event);
        return <article key={event.id} className="ev-card">
          <div className="ev-art"><Cover theme={event.coverTheme}/><span className={"ev-pill " + event.status}>{event.status}</span></div>
          <div className="ev-info">
            <div className="ev-line"><strong>{event.category}</strong><span>Guest access · {access}</span></div>
            <h2>{event.name}</h2>
            <p><CalendarDays size={16}/>{formatDay(event.eventDate)}</p><p><MapPin size={16}/>{event.venue}</p>
          </div>
          <div className="ev-buttons">
            <a className="primary" href={"/dashboard/events/" + event.id}>Manage</a>{edit}
            <details onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
              <summary aria-label={"Actions for " + event.name}><Ellipsis size={19}/></summary>
              <div onClick={e => e.currentTarget.closest("details")?.removeAttribute("open")}>{lifecycle}{remove}</div>
            </details>
          </div>
        </article>;
      })}</div>
      {directory.pages > 1 && <div className="ev-pager">
        <button className="secondary" disabled={directory.page <= 1} onClick={() => filter("page", String(directory.page - 1))}>Previous</button>
        {directory.page} / {directory.pages}
        <button className="secondary" disabled={directory.page >= directory.pages} onClick={() => filter("page", String(directory.page + 1))}>Next</button>
      </div>}
    </>}
  </div>;
}
