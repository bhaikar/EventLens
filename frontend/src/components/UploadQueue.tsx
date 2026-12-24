import { useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { CloudUpload, X } from "lucide-react";
import { size, transfer, type Limits, type Progress } from "@/lib/photos";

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

export function UploadQueue({ url, limits, refresh }: { url: string; limits: Limits; refresh: () => void }) {
  const [rows, setRows] = useState<Row[]>([]);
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
      if (row.phase !== "Queued" || active.current.has(row.id)) continue;
      update(row.id, { phase: "Uploading", loaded: 0 });
      active.current.set(row.id, transfer(url, row.file, next => update(row.id, next), () => {
        active.current.delete(row.id);
        refresh();
      }));
    }
  }, [rows, limits.concurrency, url, refresh]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"], "image/webp": [".webp"] },
    maxSize: limits.maxBytes, maxFiles: limits.batch,
    onDrop(files, invalid) {
      if (files.length + invalid.length > limits.batch) return setWarning("Select up to " + limits.batch + " photos at once.");
      setWarning(invalid.length ? invalid.length + " files rejected. Check format and size." : "");
      const added: Row[] = files.map(file => ({ file, id: ++counter.current, phase: "Queued", loaded: 0 }));
      setRows(current => [...current, ...added]);
    },
  });

  const count = (phase: Row["phase"]) => rows.filter(r => r.phase === phase).length;
  const busy = count("Queued") + count("Uploading") + count("Processing");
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
      <div className="photo-bar"><h2>{busy ? "Uploading photos" : "Queue complete"}</h2>
        <b>{percent}% transferred</b></div>
      <progress value={percent} max={100}/>
      <p role="status">{count("Ready")} uploaded · {count("Processing")} processing · {count("Duplicate")} duplicates · {count("Failed")} failed · {count("Cancelled")} cancelled</p>
      <div className="queue-rows">{rows.map(row => <div key={row.id}>
        <LocalPreview file={row.file}/>
        <div><b>{row.file.name}</b><small>{row.phase} {row.message || ""}</small>
          <progress value={row.loaded} max={row.file.size || 1}/></div>
        {["Queued", "Uploading"].includes(row.phase) &&
          <button aria-label={"Cancel " + row.file.name} onClick={() => cancel(row)}><X size={18}/></button>}
        {["Failed", "Cancelled"].includes(row.phase) && <button onClick={() =>
          update(row.id, { phase: "Queued", loaded: 0, message: "" })}>Retry</button>}
      </div>)}</div>
      <div className="photo-buttons">
        {!!count("Queued") && <button onClick={() => rows.filter(r => r.phase === "Queued").forEach(cancel)}>Cancel pending</button>}
        {!!count("Failed") && <button onClick={() => setRows(rows.map(r => r.phase === "Failed" ?
          { ...r, phase: "Queued", message: "", loaded: 0 } : r))}>Retry failed</button>}
        <button onClick={() => setRows(rows.filter(r => !["Ready", "Duplicate", "Cancelled"].includes(r.phase)))}>Clear completed</button>
      </div>
    </section>}
  </>;
}
