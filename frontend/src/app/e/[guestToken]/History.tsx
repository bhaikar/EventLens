import { useEffect, useState } from "react";
import { GuestError, guestRequest } from "@/lib/guest-api";

const labels = { started: "Preparing download", completed: "Transfer completed",
  interrupted: "Transfer interrupted", failed: "Transfer failed" };
type Entry = { id: string; type: "individual" | "zip"; status: keyof typeof labels; startedAt: string;
  count: number; bytes?: number; reason: string | null; repeatIds: string[] };
type Page = { items: Entry[]; next: string | null; retentionDays: number };

export function History({ context, locked, repeat, allowZip, allowSingle, revision, feedback }: {
  context: string; locked: boolean; allowZip: boolean; allowSingle: boolean; revision: number; feedback: string;
  repeat: (zip: boolean, ids: string[]) => void;
}) {
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<Page>();
  const [position, setPosition] = useState({ revision, value: "" });
  const cursor = position.revision === revision ? position.value : "";
  function setCursor(value: string) { setPosition({ revision, value }); }
  const [version, refresh] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const path = "downloads/history";
  function reload() { setCursor(""); refresh(n => n + 1); }
  useEffect(() => {
    let active = true;
    const query = new URLSearchParams();
    if (type) query.set("type", type);
    if (status) query.set("status", status);
    if (cursor) query.set("cursor", cursor);
    setBusy(true);
    setError("");
    if (!cursor) setPage(undefined);
    guestRequest<Page>(path + "?" + query, "GET", {}, context).then(data => {
      if (active) setPage(old => cursor && old ? { ...data, items: [...old.items, ...data.items] } : data);
    }).catch(err => {
      if (active) setError(err instanceof GuestError ? err.message : "History unavailable. Try refreshing.");
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [context, type, status, cursor, version, revision]);

  async function remove(id?: string) {
    if (!id && !window.confirm("Clear all download history, including hidden results? Saved files stay on your device.")) return;
    setDeleting(true);
    try {
      await guestRequest(path + (id ? "/" + id : ""), "DELETE", {}, context);
      reload();
    } catch (err) {
      setError(err instanceof GuestError ? err.message : "Could not remove history. Try again.");
    } finally { setDeleting(false); }
  }
  const disabled = busy || deleting || locked;
  return <section className="gp-selection" aria-label="Download history">
    <h2>Download history</h2>
    <p>Completed means sent by the server. Only your browser knows what you saved.
      Clearing entries leaves saved files alone and changes event totals.</p>
    {page && <small>Retained for up to {page.retentionDays} days. Access ends with this session.</small>}
    <div className="gp-choices">
      <select aria-label="Transfer type" value={type} onChange={e => { setType(e.target.value); reload(); }}>
        <option value="">All types</option><option value="individual">Individual</option><option value="zip">ZIP</option>
      </select>
      <select aria-label="Transfer status" value={status} onChange={e => { setStatus(e.target.value); reload(); }}>
        <option value="">All statuses</option>
        {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <button className="link" disabled={disabled} onClick={reload}>Refresh history</button>
      <button className="link caution" disabled={disabled} onClick={() => remove()}>Clear history</button>
    </div>
    {error && <p role="alert">{error}</p>}
    <div role="status">{busy ? "Loading history…" : feedback}</div>
    {!page?.items.length && !busy && !error && <p>No transfers to show.</p>}
    {page?.items.map(entry => {
      const zip = entry.type === "zip";
      return <article key={entry.id} style={{ borderTop: "1px solid #8884", paddingBlock: 12 }}>
        <strong>{zip ? "ZIP" : "Individual"} · {entry.count} {entry.count === 1 ? "photo" : "photos"}</strong>
        <div>{labels[entry.status]}{entry.bytes != null && " · " + entry.bytes.toLocaleString() + " bytes"}</div>
        <time dateTime={entry.startedAt}>{new Date(entry.startedAt).toLocaleString()}</time>
        <div className="gp-choices">
          <button className="link" disabled={disabled || !!entry.reason || !(zip ? allowZip : allowSingle)}
            onClick={() => { setCursor(""); repeat(zip, entry.repeatIds); }}>Download again</button>
          <button className="link caution" disabled={disabled} onClick={() => remove(entry.id)}>Remove entry</button>
        </div>
        {entry.reason && <small>{entry.reason}</small>}
      </article>;
    })}
    {page?.next && <button className="secondary" disabled={disabled} onClick={() => setCursor(page.next!)}>Load more</button>}
  </section>;
}
