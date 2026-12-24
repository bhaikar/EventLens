import { useEffect, useState } from "react";
import { eventRequest, type ManagedEvent } from "@/lib/event-api";

export function CreateDemo() {
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    eventRequest<{ enabled: boolean }>("/demo/config").then(data => setEnabled(data.enabled)).catch(() => setEnabled(false));
  }, []);
  async function create() {
    if (busy) return;
    setBusy(true);
    try {
      const event = await eventRequest<ManagedEvent>("/demo", "POST");
      window.location.assign("/dashboard/events/" + event.id);
    } catch { setBusy(false); setError("Couldn’t create a demo. Try again."); }
  }
  return enabled && <>
    <button className="secondary" disabled={busy} onClick={create}>Create demo event</button>
    {error && <span role="alert">{error}</span>}
  </>;
}
const labels = {
  sessions: "Sessions created", active: "Active sessions", accepted: "Accepted", declined: "Declined",
  withdrawn: "Withdrawn", completed: "Completed requests", failed: "Failed requests", reports: "Incorrect matches",
};
export function GuestAnalytics({ eventId }: { eventId: string }) {
  const [data, setData] = useState<Record<string, number>>();
  const [version, setVersion] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    eventRequest<Record<string, number>>("/" + eventId + "/guest-analytics").then(stats => {
      if (live) { setData(stats); setError(false); }
    }).catch(() => { if (live) setError(true); });
    const refresh = () => setVersion(v => v + 1);
    window.addEventListener("focus", refresh);
    return () => { live = false; window.removeEventListener("focus", refresh); };
  }, [eventId, version]);
  return <section className="ev-panel" style={{ marginBlock: 18 }}>
    <div className="ev-line"><h2>Guest activity</h2><button className="secondary" onClick={() => setVersion(v => v + 1)}>Refresh counts</button></div>
    <p>Current participation and demo activity for retained sessions. One person may have multiple sessions. Expired and deleted records are excluded.</p>
    {error ? <p role="alert">Couldn’t load guest activity. Refresh to try again.</p> :
      <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))", gap: 15, marginTop: 18 }}>
        {Object.entries(labels).map(([key, label]) => <div key={key}>
          <dt style={{ color: "#525974", fontSize: 14 }}>{label}</dt><dd style={{ fontSize: 22, fontWeight: 800 }}>{data?.[key] ?? "–"}</dd>
        </div>)}
      </dl>}
  </section>;
}
