import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Flag, X } from "lucide-react";
import { guestBase, type Match } from "@/lib/guest-api";

function Picture({ item, preview = false }: { item: Match; preview?: boolean }) {
  const [error, setError] = useState(false);
  if (error) return <span role="alert">Image unavailable. Refresh to try again.</span>;
  return <img src={guestBase + "gallery/" + item.id + (preview ? "/preview" : "/thumbnail")}
    crossOrigin="use-credentials" loading={preview ? "eager" : "lazy"} alt={item.title} onError={() => setError(true)}/>;
}

export function Gallery({ items, remove, busy, home, context }: { context: string; items: Match[]; busy: boolean; home: () => void;
  remove: (item: Match, report: boolean) => void }) {
  const [selected, setSelected] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const index = items.findIndex(item => item.id === selected);
  const item = items[index];
  useEffect(() => {
    if (selected && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [selected]);
  const transfer = useRef<AbortController | null>(null);
  const [pending, setPending] = useState<string>();
  const [notice, setNotice] = useState<{ id: string; message: string; retry?: boolean }>();
  useEffect(() => () => transfer.current?.abort(), [context]);

  async function download(photo: Match) {
    if (transfer.current || busy) return;
    const controller = new AbortController();
    transfer.current = controller;
    setPending(photo.id);
    setNotice(undefined);
    try {
      const response = await fetch(guestBase + "photos/" + photo.id + "/download", {
        credentials: "include", cache: "no-store", redirect: "error",
        headers: { "X-EventLens-Context": context },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
      });
      if (!response.ok) {
        await response.body?.cancel();
        const message = response.status === 401 ? "Session or invitation expired or revoked. Reopen your invitation." :
          response.status === 403 ? "Participation is no longer active." :
          response.status === 429 ? "Download limit reached. Wait a minute and retry." :
          response.status >= 500 ? "Download service unavailable. Please retry." : "This demo photo is unavailable.";
        setNotice({ id: photo.id, message, retry: response.status === 429 || response.status >= 500 });
        return;
      }
      const length = Number(response.headers.get("content-length"));
      const name = response.headers.get("content-disposition")?.match(/filename="(EventLens-Demo-Photo-\d{3}\.webp)"/)?.[1];
      if (!name || response.headers.get("content-type") !== "image/webp" || !length || length > 512 * 1024) {
        await response.body?.cancel();
        throw Error("Invalid attachment");
      }
      const file = await response.blob();
      if (controller.signal.aborted) return;
      if (file.size !== length) throw Error("Incomplete download");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = name;
      document.body.append(link);
      try { link.click(); }
      finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }
      setNotice({ id: photo.id, message: "Download requested. Check your browser’s downloads." });
    } catch {
      if (!controller.signal.aborted) setNotice({ id: photo.id, message: "Download interrupted. Check your connection.", retry: true });
    } finally {
      transfer.current = null;
      setPending(undefined);
    }
  }

  function downloadAction(photo: Match) {
    const feedback = notice?.id === photo.id ? notice : undefined;
    const label = pending === photo.id ? "Preparing…" : feedback?.retry ? "Retry download" : "Download";
    return <div className="gp-download">
      <button type="button" className="link" disabled={busy || !!pending} onClick={() => download(photo)}
        aria-label={label + " demo photo " + photo.title}>
        <Download size={16} aria-hidden="true"/>{label}
      </button>
      <small role="status">{feedback?.message}</small>
    </div>;
  }
  const move = (n: number) => setSelected(items[(index + n + items.length) % items.length]?.id);
  return <>
    <button className="link" onClick={home}><ArrowLeft size={17}/>Back to event</button>
    <h1>My demo gallery</h1>
    <p>{items.length} simulated {items.length === 1 ? "match" : "matches"} · Synthetic illustrations only</p>
    {!items.length && <p role="status">No matches remain in this gallery.</p>}
    <div className="gp-grid">{items.map(row => <article key={row.id}>
      <button className="gp-image" aria-label={"Preview " + row.title} onClick={() => setSelected(row.id)}><Picture item={row}/></button>
      <strong>{row.title}</strong>
      {downloadAction(row)}
      <div className="gp-line">
        <button className="link" disabled={busy} aria-label={"Report " + row.title} onClick={() => remove(row, true)}><Flag size={14}/>Report</button>
        <button className="link" disabled={busy} aria-label={"Remove " + row.title} onClick={() => remove(row, false)}>Remove</button>
      </div>
    </article>)}</div>
    {item && <dialog ref={dialog} className="gp-view" aria-label="Demo photo preview"
      onClose={() => setSelected(undefined)} onKeyDown={e => {
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      }}>
      <div className="gp-line"><strong>{item.title} · {index + 1} / {items.length}</strong>
        <button aria-label="Close preview" onClick={() => dialog.current?.close()}><X/></button></div>
      <Picture key={item.id} item={item} preview/>
      {downloadAction(item)}
      <div className="gp-line">
        <button aria-label="Previous photo" disabled={items.length < 2} onClick={() => move(-1)}><ChevronLeft/></button>
        <button onClick={() => { dialog.current?.close(); remove(item, true); }}><Flag size={16}/> Report incorrect match</button>
        <button aria-label="Next photo" disabled={items.length < 2} onClick={() => move(1)}><ChevronRight/></button>
      </div>
    </dialog>}
  </>;
}
