import { eventRequest } from "@/lib/event-api";
import { useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { CloudUpload, X } from "lucide-react";
import { size, transfer, type Limits, type Photo, type Progress } from "@/lib/photos";

type Row = Progress & { id: number; file: File };
function LocalPreview({ file }: { file: File }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src && <img loading="lazy" decoding="async" src={src} alt=""/>;
}

export function UploadQueue({ path, url, limits, refresh }: { path: string; url: string; limits: Limits; refresh: () => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [offline, setOffline] = useState(false);
  const [warning, setWarning] = useState("");
  const counter = useRef(0);
  const active = useRef(new Map<number, XMLHttpRequest>());
  function update(id: number, progress: Progress) {
    setRows(current => current.map(row => row.id === id ? { ...row, ...progress } : row));
  }
  useEffect(() => {
    const requests = active.current;
    return () => { for (const xhr of requests.values()) xhr.abort(); };
  }, []);
  useEffect(() => {
    for (const row of rows) {
      if (active.current.size >= limits.concurrency) break;
      if (row.phase !== "Waiting" || active.current.has(row.id)) continue;
      update(row.id, { phase: "Uploading", loaded: 0 });
      active.current.set(row.id, transfer(url, row.file, next => update(row.id, next), () => {
        active.current.delete(row.id);
        refresh();
      }));
    }
  }, [rows, limits.concurrency, url, refresh]);

  // One bounded event request for the whole selection. Terminal rows leave the poll set.
  const tracking = rows.filter(row => row.photoId && !["Ready", "Failed", "Removed"].includes(row.phase))
    .map(row => row.photoId).join(",");
  useEffect(() => {
    if (!tracking) return;
    const controller = new AbortController();
    const signal = controller.signal;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      const ids = tracking.split(",");
      try {
        for (let i = 0; i < ids.length; i += 100) {
          const batch = ids.slice(i, i + 100);
          const data = await eventRequest<{ items: Pick<Photo, "id" | "processingStatus">[] }>(
            path + "/processing-status?ids=" + batch.join(","), "GET", undefined, signal);
          if (signal.aborted) return;
          const result = new Map(data.items.map(item => [item.id, item]));
          setRows(current => current.map(row => {
            if (!row.photoId || !batch.includes(row.photoId)) return row;
            const photo = result.get(row.photoId);
            const phase = photo?.processingStatus ?? "Removed";
            return { ...row, phase, message: phase === "Failed" ? "Retry in the gallery." : "" };
          }));
        }
        setOffline(false);
      } catch { if (!signal.aborted) setOffline(true); }
      if (!signal.aborted) timer = setTimeout(poll, document.hidden ? 12000 : 2000);
    }
    timer = setTimeout(poll, 800);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [tracking, path]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"], "image/webp": [".webp"] },
    maxSize: limits.maxBytes, maxFiles: limits.batch,
    onDrop(files, invalid) {
      if (files.length + invalid.length > limits.batch) return setWarning("Select up to " + limits.batch + " photos at once.");
      setWarning(invalid.length ? invalid.length + " files rejected. Check format and size." : "");
      const added: Row[] = files.map(file => ({ file, id: ++counter.current, phase: "Waiting", loaded: 0 }));
      setRows(current => [...current, ...added]);
    },
  });

  const count = (phase: Row["phase"]) => rows.filter(r => r.phase === phase).length;
  const transferring = count("Waiting") + count("Uploading") + count("Saving");
  const pending = count("Uploaded") + count("Pending") + count("Queued");
  const uploaded = rows.filter(row => row.photoId).length;
  const bytes = rows.reduce((sum, r) => sum + r.file.size, 0);
  const percent = Math.floor(100 * rows.reduce((sum, r) => sum + r.loaded, 0) / (bytes || 1));
  const cancel = (row: Row) => {
    const xhr = active.current.get(row.id);
    if (xhr) xhr.abort();
    else update(row.id, { phase: "Cancelled", loaded: 0 });
  };
  return <>
    <div {...getRootProps({ className: "drop-area" + (isDragActive ? " hovering" : "") })}>
      <input {...getInputProps({ "aria-label": "Choose photos" })}/>
      <CloudUpload size={30}/>
      <div><h2>{isDragActive ? "Drop to upload" : "Drag and drop photos here"}</h2>
        <p>JPEG, PNG or WebP · Up to {size(limits.maxBytes)} each · {limits.batch} per batch</p></div>
      <span className="primary">{rows.length ? "Add more photos" : "Choose photos"}</span>
    </div>
    {warning && <p role="alert">{warning}</p>}
    {!!rows.length && <section className="photo-queue">
      <div className="photo-bar"><h2>{transferring ? "Uploading photos" : tracking ? "Preparing photos" : "Queue complete"}</h2>
        <b>{percent}% transferred</b></div>
      <progress value={percent} max={100}/>
      <p role="status">{rows.length} selected · {uploaded} uploaded · {pending} pending · {count("Retrying")} retrying · {count("Ready")} ready · {count("Processing")} processing · {count("Duplicate")} duplicates · {count("Failed")} failed · {count("Cancelled")} cancelled</p>
      {offline && tracking && <p role="alert">Status unavailable. Reconnecting…</p>}
      <div className="queue-rows">{rows.map(row => <div key={row.id}>
        <LocalPreview file={row.file}/>
        <div><b>{row.file.name}</b><small>{row.phase === "Waiting" ? "Waiting for upload" : row.phase === "Queued" ? "Queued for processing" : row.phase} {row.message || ""}</small>
          <progress value={row.loaded} max={row.file.size || 1}/></div>
        {["Waiting", "Uploading"].includes(row.phase) &&
          <button aria-label={"Cancel " + row.file.name} onClick={() => cancel(row)}><X size={18}/></button>}
        {!row.photoId && ["Failed", "Cancelled"].includes(row.phase) && <button onClick={() =>
          update(row.id, { phase: "Waiting", loaded: 0, message: "" })}>Retry</button>}
      </div>)}</div>
      <div className="photo-buttons">
        {!!count("Waiting") && <button onClick={() => rows.filter(r => r.phase === "Waiting").forEach(cancel)}>Cancel pending</button>}
        {rows.some(r => r.phase === "Failed" && !r.photoId) && <button onClick={() => setRows(rows.map(r => !r.photoId && r.phase === "Failed" ?
          { ...r, phase: "Waiting", message: "", loaded: 0 } : r))}>Retry failed</button>}
        <button onClick={() => setRows(rows.filter(r => !["Ready", "Duplicate", "Cancelled", "Removed"].includes(r.phase) && !(r.photoId && r.phase === "Failed")))}>Clear completed</button>
      </div>
    </section>}
  </>;
}
