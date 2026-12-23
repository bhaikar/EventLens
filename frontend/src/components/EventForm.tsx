import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { covers, localDay, validate } from "@/lib/events";
import { categories, eventRequest, type EventFields, type ManagedEvent } from "@/lib/event-api";
import { Cover } from "./Cover";

function localTime(iso?: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  return localDay(date) + "T" + date.toTimeString().slice(0, 5);
}

export function EventForm({ event, close, saved }: {
  event?: ManagedEvent; close: () => void; saved: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState(event?.coverTheme ?? "Wave");
  const initialExpiry = localTime(event?.guestLinkExpiresAt);

  useEffect(() => { modal.current?.showModal(); }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function discard() {
    if (!busy && (!dirty || window.confirm("Discard your unsaved changes?"))) close();
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const field = (key: string) => String(form.get(key) ?? "").trim();
    const name = field("name"), venue = field("venue"), eventDate = field("eventDate");
    const message = validate({ name, venue, date: eventDate, cover: theme });
    if (message) return setError(message);
    const category = categories.find(value => value === field("category"));
    if (!category) return setError("Choose an event category.");
    const fields: Partial<EventFields> = {
      name, venue, eventDate, category, description: field("description"), coverTheme: theme,
      showVenueToGuests: form.has("showVenueToGuests"),
    };
    const expiry = field("expiry");
    if (expiry !== initialExpiry) {
      if (expiry && !(Date.parse(expiry) > Date.now())) return setError("Choose a future expiry time.");
      fields.guestLinkExpiresAt = expiry ? new Date(expiry).toISOString() : null;
    }
    setBusy(true);
    setError("");
    try {
      await eventRequest(event ? "/" + event.id : "", event ? "PATCH" : "POST", fields);
      saved();
    } catch (failure) {
      setError((failure as Error).message);
      setBusy(false);
    }
  }

  return <dialog ref={modal} className="event-form" aria-labelledby="form-title"
    onCancel={e => { e.preventDefault(); discard(); }}>
    <form onSubmit={submit} onChange={() => setDirty(true)}>
      <div className="ev-line">
        <h2 id="form-title">{event ? "Edit event" : "Create event"}</h2>
        <button type="button" aria-label="Close" onClick={discard}><X size={20}/></button>
      </div>
      <fieldset disabled={busy}>
        <label>Event name<input name="name" required maxLength={80} placeholder="Design summit" defaultValue={event?.name}/></label>
        <label>Description (optional)<textarea name="description" maxLength={2000} rows={2} defaultValue={event?.description}/></label>
        <div className="ev-pair">
          <label>Event date<input type="date" min="1000-01-01" max="9999-12-31" name="eventDate" required defaultValue={event?.eventDate}/></label>
          <label>Category<select name="category" defaultValue={event?.category ?? ""} required>
            <option value="" disabled>Choose a category</option>
            {categories.map(value => <option key={value}>{value}</option>)}
          </select></label>
        </div>
        <label>Venue<input name="venue" required maxLength={100} defaultValue={event?.venue}/></label>
        <fieldset><legend>Cover theme</legend>
          <div className="theme-options">{covers.map(value =>
            <button type="button" aria-pressed={value === theme} key={value} onClick={() => { setTheme(value); setDirty(true); }}>
              <Cover theme={value}/>{value}
            </button>)}</div>
        </fieldset>
        <label>Guest link expires (optional, local time)
          <input type="datetime-local" name="expiry" defaultValue={initialExpiry}/>
        </label>
        <label className="ev-check"><input name="showVenueToGuests" type="checkbox" defaultChecked={event?.showVenueToGuests}/>
          Show venue to guests</label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="ev-buttons">
        <button className="secondary" type="button" disabled={busy} onClick={discard}>Cancel</button>
        <button className="primary" disabled={busy}>{busy ? "Saving…" : event ? "Save changes" : "Save as draft"}</button>
      </div>
    </form>
  </dialog>;
}
