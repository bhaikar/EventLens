import { DownloadAnalytics } from "./DownloadAnalytics";
import { GuestAnalytics } from "./GuestAnalytics";
import { useEffect, useState, type ReactNode } from "react";
import { CalendarDays, Copy, Download, ExternalLink, Link2, MapPin, QrCode, RefreshCw } from "lucide-react";
import { eventRequest, formatDay, type ManagedEvent } from "@/lib/event-api";
import { Cover } from "./Cover";

type Controls = {
  event: ManagedEvent;
  action: (label: string, method?: string) => void;
  edit: ReactNode;
  lifecycle: ReactNode;
  remove: ReactNode;
  access: string;
  busy: boolean;
  notify: (message: string) => void;
};

function GuestTools({ event, access, busy, action, notify }: Controls) {
  const [link, setLink] = useState("");
  const [png, setPng] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const active = access === "On";
  useEffect(() => {
    setLink("");
    setPng("");
    setError("");
    if (!active) return;
    let live = true;
    let image = "";
    const path = "/" + event.id;
    Promise.all([eventRequest<{ url: string }>(path + "/guest-link"), eventRequest<Blob>(path + "/qr.png")])
      .then(([result, blob]) => {
        if (!live) return;
        image = URL.createObjectURL(blob);
        setLink(result.url);
        setPng(image);
      }).catch(() => { if (live) setError("Unable to load sharing details."); });
    return () => { live = false; if (image) URL.revokeObjectURL(image); };
  }, [event, active, retry]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      notify("Guest link copied.");
    } catch { setError("Select the guest link and copy it manually."); }
  }

  const local = link && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(link).hostname);
  return <div className="ev-sharing">
    <section className="ev-panel" id="guest">
      <div className="ev-line"><h2>Guest access</h2><strong>{access}</strong></div>
      <p>{event.status !== "Published" ? "Publish this event to create a guest link."
        : access === "Expired" ? "Edit the expiry before sharing this event again."
        : "Guests can see the cover, name and date" + (event.showVenueToGuests ? " and venue." : ". The venue is private.")}</p>
      <p>{event.guestLinkExpiresAt ? "Expires " + new Date(event.guestLinkExpiresAt).toLocaleString() : "No expiry set"}</p>
      {event.status === "Published" && access !== "Expired" && !active &&
        <button className="primary" disabled={busy} onClick={() => action("Enable guest access")}>
          <Link2 size={17}/>Generate guest link</button>}
      {active && link && <>
        <input readOnly aria-label="Guest link" value={link} onFocus={e => e.target.select()}/>
        {local && <p className="ev-local">Localhost only. This link and QR code work on this computer only.</p>}
        <div className="ev-buttons">
          <button className="primary" onClick={copy}><Copy size={16}/>Copy link</button>
          <a href={link} target="_blank" rel="noreferrer" className="secondary"><ExternalLink size={16}/>Preview</a>
        </div>
      </>}
      {error && <p role="alert">{error} <button onClick={() => setRetry(retry + 1)}>Retry</button></p>}
      {event.guestAccessEnabled && <div className="ev-buttons">
        {active && <button disabled={busy} onClick={() => action("Regenerate link")}><RefreshCw size={15}/>Regenerate link</button>}
        <button disabled={busy} onClick={() => action("Disable access", "DELETE")}>Disable access</button>
      </div>}
    </section>
    <section className="ev-panel ev-qr" id="qr">
      <h2>QR code</h2>
      {active && png ? <>
        <img src={png} width={194} height={194} alt="Guest access QR code"/>
        <a className="secondary" href={png} download="eventlens-guest.png"><Download size={16}/>Download PNG</a>
      </> : <><QrCode size={72}/><p>{active ? error || "Generating QR code…" : "Enable guest access to get your QR code."}</p></>}
    </section>
  </div>;
}

export function Management(props: Controls) {
  const { event, edit, lifecycle, remove } = props;
  return <>
    <section className="ev-panel ev-overview" id="overview">
      <Cover theme={event.coverTheme}/>
      <div>
        <div className="ev-line"><strong>Overview · {event.category}</strong><span className={"ev-pill " + event.status}>{event.status}</span></div>
        <h1>{event.name}</h1>
        <p><CalendarDays size={17}/>{formatDay(event.eventDate)}</p>
        <p><MapPin size={17}/>{event.venue}</p>
        {event.description && <p className="ev-description">{event.description}</p>}
        <div className="ev-buttons">{edit}{lifecycle}</div>
      </div>
    </section>
    <section className="ev-panel ev-line" style={{ marginTop: 20, flexWrap: "wrap" }}>
      <div><h2>Photos</h2><p>Only you can view and manage these photos.</p></div>
      <a className="primary" href={"/dashboard/events/" + event.id + "/photos"}>Manage photos</a>
    </section>
    <GuestTools {...props}/>
    <GuestAnalytics eventId={event.id}/>
    <DownloadAnalytics eventId={event.id}/>
    <section className="ev-panel ev-line" id="settings">
      <div><h2>Settings</h2><p>Deleting this event permanently removes its photos, details and guest link.</p></div>
      {remove}
    </section>
  </>;
}
