"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Images, LockKeyhole, Trash2, X } from "lucide-react";
import { eventRequest, type ManagedEvent } from "@/lib/event-api";
import { photoUrl, size, type Album, type Photo } from "@/lib/photos";
import { UploadQueue } from "./UploadQueue";

function PrivateImage({ src, name, lazy = false }: { src: string; name: string; lazy?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="photo-failure">Image unavailable. Check storage and try again.</span>;
  return <img crossOrigin="use-credentials" alt={name} loading={lazy ? "lazy" : "eager"}
    decoding="async" src={src} onError={() => setFailed(true)}/>;
}

function Viewer({ photos, start, url, close }: {
  photos: Photo[]; start: number; url: string; close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(start);
  const item = photos[index];
  const move = (step: number) => setIndex(current => (current + step + photos.length) % photos.length);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="photo-viewer" onCancel={close} onKeyDown={e => {
    if (e.key === "ArrowLeft") move(-1);
    if (e.key === "ArrowRight") move(1);
  }}>
    <div className="photo-bar"><b>{item.originalFileName}</b>
      <button aria-label="Close preview" onClick={close}><X/></button></div>
    <PrivateImage key={item.id} name={item.originalFileName} src={url + "/" + item.id + "/preview"}/>
    <div className="photo-bar">
      <button aria-label="Previous photo" disabled={photos.length < 2} onClick={() => move(-1)}><ChevronLeft/></button>
      <a href={url + "/" + item.id + "/download"} className="secondary"><Download size={17}/>Download original</a>
      <button aria-label="Next photo" disabled={photos.length < 2} onClick={() => move(1)}><ChevronRight/></button>
    </div>
  </dialog>;
}

export function PhotoGallery({ eventId }: { eventId: string }) {
  const id = /^[a-f0-9]{24}$/i.test(eventId) ? eventId : "invalid";
  const url = photoUrl(id);
  const path = "/" + id + "/photos";
  const [name, setName] = useState("");
  const [album, setAlbum] = useState<Album>();
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("newest");
  const [filter, setFilter] = useState("");
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [viewer, setViewer] = useState<{ photos: Photo[]; start: number }>();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const refresh = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setRevision(current => current + 1), 300);
  }, []);
  useEffect(() => {
    eventRequest<ManagedEvent>("/" + id).then(event => setName(event.name)).catch(e => setError(e.message));
    return () => clearTimeout(timer.current);
  }, [id]);
  useEffect(() => {
    let live = true;
    const signal = new AbortController();
    let poll: ReturnType<typeof setTimeout>;
    const query = new URLSearchParams({ page: String(page), sort, ...(filter && { status: filter }) });
    async function load() {
      try {
        const result = await eventRequest<Album>(path + "?" + query, "GET", undefined, signal.signal);
        if (!live) return;
        setError("");
        if (page > Math.max(result.pages, 1)) { setPage(Math.max(result.pages, 1)); return; }
        setAlbum(result);
        setSelected(old => old.filter(key => result.items.some(row => row.id === key)));
        const { pending, queued, processing, retrying } = result.stats;
        if (pending + queued + processing + retrying === 0) return;
      } catch (e) {
        if (!live) return;
        setError((e as Error).message);
      }
      poll = setTimeout(load, document.hidden ? 12000 : 2500);
    }
    void load();
    return () => { live = false; clearTimeout(poll); signal.abort(); };
  }, [page, path, sort, filter, revision]);

  async function change(ids: string[], retry = false) {
    if (busy || (!retry && !window.confirm("Permanently delete " + ids.length + " photo(s) and their previews?"))) return;
    setBusy(true);
    setMessage("");
    try {
      const one = path + "/" + ids[0];
      const result = await eventRequest<{ pending?: number }>(retry ? one + "/retry" : ids.length === 1 ? one : path,
        retry ? "POST" : "DELETE", ids.length > 1 ? { ids } : undefined);
      setMessage(retry ? "Retry requested." : result.pending ? "Removed from gallery. Storage cleanup pending." : "Photos deleted.");
      setSelected([]);
      refresh();
    } catch (failure) { setError((failure as Error).message); }
    finally { setBusy(false); }
  }
  function go(next: number) { setPage(next); setSelected([]); setAlbum(current => current && { ...current, items: [] }); }
  const stats = album?.stats;
  const ready = album?.items.filter(photo => photo.processingStatus === "Ready") ?? [];
  return <div className="album">
    <a className="ev-back" href={"/dashboard/events/" + id}><ArrowLeft size={15}/> {name || "Back to event"}</a>
    <div className="photo-bar"><h1>Event photos</h1><span className="private-label"><LockKeyhole size={15}/>Only you</span></div>
    {stats && album && <>
      <div className="album-stats">
        <div>Total photos<b>{stats.total}</b></div><div>Ready<b>{stats.ready}</b></div>
        <div>Pending<b>{stats.pending + stats.queued}</b></div>
        <div>In progress<b>{stats.processing + stats.retrying}</b></div><div>Failed<b>{stats.failed}</b></div>
        <div>Storage<b>{size(stats.originals + stats.thumbnails + stats.previews)}</b></div>
      </div>
      <p className="album-detail">{stats.queued} queued · {stats.processing} processing · {stats.retrying} retrying · Originals {size(stats.originals)} · Derivatives {size(stats.thumbnails + stats.previews)}</p>
      <UploadQueue path={path} limits={album.limits} url={url} refresh={refresh}/>
    </>}
    {error && <div className="ev-error" role="alert">{error}<button className="secondary" onClick={refresh}>Retry</button></div>}
    {message && <p role="status">{message}</p>}
    {!album && !error && <div className="ev-grid" aria-label="Loading photographs"><i/><i/><i/></div>}
    {album && <>
      <div className="photo-bar album-tools">
        <h2>Gallery <span>{album.total}</span></h2>
        <button onClick={refresh}>Refresh</button>
        <select aria-label="Processing status" value={filter} onChange={e => { setFilter(e.target.value); go(1); }}>
          <option value="">All statuses</option>{["Ready", "Pending", "Queued", "Processing", "Retrying", "Failed"].map(s => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Sort by upload date" value={sort} onChange={e => { setSort(e.target.value); go(1); }}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
        </select>
      </div>
      {album.items.length > 0 ? <>
        <div className="photo-bar selection">
          <label><input type="checkbox" checked={selected.length === album.items.length}
            onChange={e => setSelected(e.target.checked ? album.items.map(row => row.id) : [])}/> Select page</label>
          {!!selected.length && <button disabled={busy} onClick={() => change(selected)}>Delete selected ({selected.length})</button>}
        </div>
        <div className="photo-grid">{album.items.map(item => {
          const media = url + "/" + item.id;
          return <article key={item.id}>
            {item.processingStatus === "Ready" ?
              <button className="photo-art" aria-label={"Preview " + item.originalFileName}
                onClick={() => setViewer({ photos: ready, start: ready.indexOf(item) })}>
                <PrivateImage key={revision} lazy name={item.originalFileName} src={media + "/thumbnail"}/>
              </button> : <div className="photo-art">{item.processingStatus}
                {item.processingStatus === "Failed" && <button disabled={busy} onClick={() => change([item.id], true)}>Retry processing</button>}
              </div>}
            <input type="checkbox" aria-label={"Select " + item.originalFileName} checked={selected.includes(item.id)}
              onChange={e => setSelected(e.target.checked ? [...selected, item.id] : selected.filter(key => key !== item.id))}/>
            <div className="photo-bar">
              <div><b title={item.originalFileName}>{item.originalFileName}</b><small>{item.width} × {item.height} · {size(item.fileSize)}</small></div>
              {item.uploadStatus === "Completed" && <a aria-label={"Download " + item.originalFileName} href={media + "/download"}><Download size={17}/></a>}
              <button aria-label={"Delete " + item.originalFileName} disabled={busy} onClick={() => change([item.id])}><Trash2 size={17}/></button>
            </div>
          </article>;
        })}</div>
      </> : album.total ? <p>Loading…</p> : <section className="ev-blank"><Images size={32}/><h2>{filter ? "No matching photos" : "Your gallery is empty"}</h2>
          <p>{filter ? "Try a different processing status." : "Choose photos above to start your private gallery."}</p></section>}
      {album.pages > 1 && <div className="ev-pager">
        <button className="secondary" disabled={page === 1} onClick={() => go(page - 1)}>Previous</button>
        {page} / {album.pages}
        <button className="secondary" disabled={page === album.pages} onClick={() => go(page + 1)}>Next</button>
      </div>}
    </>}
    {viewer && <Viewer {...viewer} url={url} close={() => setViewer(undefined)}/>}
  </div>;
}
