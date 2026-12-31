import { useEffect, useState } from "react";
import { eventRequest, type DownloadSettings } from "@/lib/event-api";

const metrics = {
  accepted: "Accepted requests", completed: "Completed", individual: "Individual requests",
  zip: "ZIP requests", requested: "Photos requested", delivered: "Photos sent",
  interrupted: "Interrupted", failed: "Failed", bytes: "Completed bytes", percent: "Completion",
};
type Summary = { totals: Record<keyof typeof metrics, number>; settings: DownloadSettings;
  daily: { date: string; accepted: number; completed: number; delivered: number }[];
  earliest: string; today: string; from: string; until: string };

export function DownloadAnalytics({ eventId }: { eventId: string }) {
  const [report, setReport] = useState<Summary>();
  const [range, setRange] = useState("week");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [version, refresh] = useState(0);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const base = "/" + eventId + "/download-";
  const query = range === "custom" ? "from=" + from + "&to=" + to : "range=" + range;
  useEffect(() => {
    let active = true;
    setBusy(true);
    setMessage("");
    eventRequest<Summary>(base + "analytics?" + query).then(data => {
      if (active) {
        setReport(data);
        setFrom(v => v || data.from.slice(0, 10));
        setTo(v => v || data.today.slice(0, 10));
      }
    }).catch(() => {
      if (active) setMessage("Could not refresh report. Check the UTC dates and try again.");
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [base, query, version]);

  async function change(key: keyof DownloadSettings) {
    if (!report || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const settings = await eventRequest<DownloadSettings>(base + "settings", "PATCH",
        { [key]: !report.settings[key] });
      setReport({ ...report, settings });
      setMessage("Permissions saved. Gallery viewing is unchanged.");
    } catch { setMessage("Could not save permissions. Refresh and retry."); }
    finally { setBusy(false); }
  }

  return <section className="ev-panel" style={{ marginBlock: 18 }}>
    <div className="ev-line"><h2>Guest downloads</h2>
      <button className="secondary" disabled={busy} onClick={() => refresh(n => n + 1)}>Refresh report</button>
    </div>
    <p role="status">{busy ? "Updating…" : message}</p>
    {report && <>
      <fieldset disabled={busy} style={{ display: "flex", flexWrap: "wrap", gap: 18, marginBlock: 16 }}>
        <legend>Allow guests to download</legend>
        {(["allowIndividualDownloads", "allowBulkDownloads"] as const).map(key =>
          <label key={key}><input type="checkbox" checked={report.settings[key]} onChange={() => change(key)}/>
            {key === "allowBulkDownloads" ? " ZIP archives" : " Individual photos"}</label>)}
      </fieldset>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        <select aria-label="UTC reporting window" value={range} disabled={busy} onChange={e => setRange(e.target.value)}>
          <option value="today">Today</option><option value="week">Last seven days</option><option value="custom">Custom dates</option>
        </select>
        {range === "custom" && <>
          <label>From <input type="date" required min={report.earliest.slice(0,10)} max={to} value={from}
            onChange={e => setFrom(e.target.value)}/></label>
          <label>Through <input type="date" required min={from} max={report.today.slice(0,10)} value={to}
            onChange={e => setTo(e.target.value)}/></label>
        </>}
      </div>
      <p>Report from {report.from.slice(0,16).replace("T"," ")} to {report.until.slice(0,16).replace("T"," ")} UTC.</p>
      <p>Cleared and expired history drops out of these totals. Completion means sent by the server.
        Small groups may reveal patterns. Keep these figures private.</p>
      <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 14, marginBlock: 18 }}>
        {(Object.keys(metrics) as (keyof typeof metrics)[]).map(key => <div key={key}>
          <dt style={{ color: "#525974", fontSize: 14 }}>{metrics[key]}</dt>
          <dd style={{ fontSize: 22, fontWeight: 800 }}>{report.totals[key].toLocaleString()}{key === "percent" && "%"}</dd>
        </div>)}
      </dl>
      <h3>Daily activity · UTC</h3>
      {!report.daily.length && <p>No retained transfers in this period.</p>}
      {report.daily.map(row => <p key={row.date}><strong>{row.date.slice(0,10)}</strong> · {row.completed} of {row.accepted} transfers completed · {row.delivered} photos sent</p>)}
    </>}
  </section>;
}
