import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Flag, X } from "lucide-react";
import { guestBase, type Match } from "@/lib/guest-api";

function Picture({ item, preview = false }: { item: Match; preview?: boolean }) {
  const [error, setError] = useState(false);
  if (error) return <span role="alert">Image unavailable. Refresh to try again.</span>;
  return <img src={guestBase + "gallery/" + item.id + (preview ? "/preview" : "/thumbnail")}
    crossOrigin="use-credentials" loading={preview ? "eager" : "lazy"} alt={item.title} onError={() => setError(true)}/>;
}

export function Gallery({ items, remove, busy, home }: { items: Match[]; busy: boolean; home: () => void;
  remove: (item: Match, report: boolean) => void }) {
  const [selected, setSelected] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const index = items.findIndex(item => item.id === selected);
  const item = items[index];
  useEffect(() => {
    if (selected && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [selected]);
  const move = (n: number) => setSelected(items[(index + n + items.length) % items.length]?.id);
  return <>
    <button className="link" onClick={home}><ArrowLeft size={17}/>Back to event</button>
    <h1>My demo gallery</h1>
    <p>{items.length} simulated {items.length === 1 ? "match" : "matches"} · Synthetic illustrations only</p>
    {!items.length && <p role="status">No matches remain in this gallery.</p>}
    <div className="gp-grid">{items.map(row => <article key={row.id}>
      <button className="gp-image" aria-label={"Preview " + row.title} onClick={() => setSelected(row.id)}><Picture item={row}/></button>
      <strong>{row.title}</strong>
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
      <div className="gp-line">
        <button aria-label="Previous photo" disabled={items.length < 2} onClick={() => move(-1)}><ChevronLeft/></button>
        <button onClick={() => { dialog.current?.close(); remove(item, true); }}><Flag size={16}/> Report incorrect match</button>
        <button aria-label="Next photo" disabled={items.length < 2} onClick={() => move(1)}><ChevronRight/></button>
      </div>
    </dialog>}
  </>;
}
