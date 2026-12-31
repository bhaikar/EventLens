import { History } from "./History";
import { requestZip, saveAttachment, ZipError } from "./zip";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Flag, X } from "lucide-react";
import { guestBase, type Visit, type Match } from "@/lib/guest-api";

function Picture({ item, preview = false }: { item: Match; preview?: boolean }) {
  const [error, setError] = useState(false);
  if (error) return <span role="alert">Image unavailable. Refresh to try again.</span>;
  return <img src={guestBase + "gallery/" + item.id + (preview ? "/preview" : "/thumbnail")}
    crossOrigin="use-credentials" loading={preview ? "eager" : "lazy"} alt={item.title} onError={() => setError(true)}/>;
}

export function Gallery({ downloads, items, remove, busy, home, context, maxZipPhotos }: { downloads: Visit["downloads"]; maxZipPhotos: number; context: string; items: Match[]; busy: boolean; home: () => void;
  remove: (item: Match, report: boolean) => void }) {
  const { allowBulkDownloads: allowZip, allowIndividualDownloads: allowSingle } = downloads;
  const [revision, refreshHistory] = useState(0);
  const [repeating, setRepeating] = useState<"zip" | "individual" | null>(null);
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

  const [selecting, setSelecting] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [zipNotice, setZipNotice] = useState("");
  const [zipError, setZipError] = useState(false);
  const picked = items.filter(row => chosen.includes(row.id)).map(row => row.id);
  const preparing = pending === "zip";
  const locked = busy || !!pending;
  useEffect(() => {
    setChosen(previous => previous.filter(id => items.some(row => row.id === id)));
  }, [items]);

  function choose(ids: string[]) {
    setChosen(ids);
    setZipNotice("");
    setZipError(false);
  }

  async function downloadSelected(ids = picked) {
    if (transfer.current || busy || !allowZip || !ids.length || ids.length > maxZipPhotos) return;
    const controller = new AbortController();
    transfer.current = controller;
    setPending("zip");
    setZipError(false);
    setZipNotice("Preparing your download…");
    try {
      const file = await requestZip(ids, context, controller.signal);
      if (controller.signal.aborted) throw new Error();
      saveAttachment(file, "EventLens-Demo-Photos.zip");
      setZipNotice("Download starting. Check your browser’s downloads.");
    } catch (error) {
      setZipError(!controller.signal.aborted);
      setZipNotice(controller.signal.aborted ? "Download cancelled." :
        error instanceof ZipError ? error.message : "Download interrupted. Please retry.");
    } finally {
      transfer.current = null;
      setPending(undefined);
      refreshHistory(n => n + 1);
    }
  }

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
          response.status === 403 ? "Downloads or participation are disabled." :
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
      saveAttachment(file, name);
      setNotice({ id: photo.id, message: "Download requested. Check your browser’s downloads." });
    } catch {
      if (!controller.signal.aborted) setNotice({ id: photo.id, message: "Download interrupted. Check your connection.", retry: true });
    } finally {
      transfer.current = null;
      setPending(undefined);
      refreshHistory(n => n + 1);
    }
  }

  function downloadAction(photo: Match) {
    if (!allowSingle) return <small>Individual downloads disabled by organiser</small>;
    const feedback = notice?.id === photo.id ? notice : undefined;
    const label = pending === photo.id ? "Preparing…" : feedback?.retry ? "Retry download" : "Download";
    return <div className="gp-download">
      <button type="button" className="link" disabled={busy || !!pending} onClick={() => { setRepeating(null); void download(photo); }}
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
    {!allowZip && <p>ZIP downloads disabled by organiser</p>}
    {allowZip && items.length > 0 && !selecting && <button className="secondary gp-select" disabled={locked}
      onClick={() => setSelecting(true)}>Select photos</button>}
    {allowZip && selecting && <section className="gp-selection" aria-label="Download selected demo photos">
      <div className="gp-line">
        <strong aria-live="polite">{picked.length} {picked.length === 1 ? "photo" : "photos"} selected</strong>
        <button className="link" disabled={preparing} onClick={() => { choose([]); setSelecting(false); }}>Exit selection</button>
      </div>
      <div className="gp-choices">
        <button className="link" disabled={locked || !items.length || picked.length === Math.min(items.length, maxZipPhotos)}
          onClick={() => choose(items.slice(0, maxZipPhotos).map(row => row.id))}>Select all{items.length > maxZipPhotos ? " (first " + maxZipPhotos + ")" : ""}</button>
        <button className="link" disabled={locked || !picked.length} onClick={() => choose([])}>Clear selection</button>
        {preparing ? <button className="secondary" onClick={() => transfer.current?.abort()}>Cancel download</button> :
          <button className="primary" disabled={locked || !picked.length} onClick={() => { setRepeating(null); void downloadSelected(); }}>
            <Download size={17} aria-hidden="true"/>{zipError ? "Retry ZIP download" : "Download selected (ZIP)"}
          </button>}
      </div>
      {items.length > maxZipPhotos && <small>Choose up to {maxZipPhotos} photos per archive.</small>}
      <div role={zipError ? "alert" : "status"}>{zipNotice}</div>
    </section>}
    {!items.length && <p role="status">No matches remain in this gallery.</p>}
    <div className="gp-grid">{items.map(row => <article key={row.id} className={picked.includes(row.id) ? "gp-picked" : undefined}>
      {allowZip && selecting && <label className="gp-check">
        <input type="checkbox" aria-label={"Select " + row.title} checked={picked.includes(row.id)}
          disabled={locked || (!picked.includes(row.id) && picked.length >= maxZipPhotos)}
          onChange={e => choose(e.target.checked ? [...picked, row.id] : picked.filter(id => id !== row.id))}/>
        {picked.includes(row.id) ? "Selected" : "Select"}
      </label>}
      <button className="gp-image" disabled={preparing} aria-label={"Preview " + row.title} onClick={() => setSelected(row.id)}><Picture item={row}/></button>
      <strong>{row.title}</strong>
      {downloadAction(row)}
      <div className="gp-line">
        <button className="link" disabled={locked} aria-label={"Report " + row.title} onClick={() => remove(row, true)}><Flag size={14}/>Report</button>
        <button className="link" disabled={locked} aria-label={"Remove " + row.title} onClick={() => remove(row, false)}>Remove</button>
      </div>
    </article>)}</div>
    <History key={[allowZip, allowSingle, items.length].join("-")} context={context} locked={locked}
      revision={revision} allowZip={allowZip} allowSingle={allowSingle}
      feedback={repeating ? pending ? "Preparing download…" : repeating === "zip" ? zipNotice : notice?.message ?? "" : ""}
      repeat={(zip, ids) => {
        setRepeating(zip ? "zip" : "individual");
        if (zip) void downloadSelected(ids);
        else {
          const photo = items.find(row => row.id === ids[0]);
          if (photo) void download(photo);
          else setNotice({ id: ids[0], message: "Photo unavailable. Refresh the gallery." });
        }
      }}/>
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
