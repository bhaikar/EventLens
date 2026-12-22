import { useEffect, useRef, useState, type FormEvent } from "react";
import { Trash2, X } from "lucide-react";
import {
  covers,
  validate,
  type EventData,
  type EventRecord,
} from "@/lib/events";
import { Cover } from "./Cover";

type Props = {
  initial: EventRecord | null;
  close: () => void;
  commit: (item: EventRecord | null) => void;
};

export function Editor({ initial, commit, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [cover, setCover] = useState<EventData["cover"]>(
    initial?.cover ?? "Wave",
  );
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (field: string) => String(form.get(field) ?? "").trim();
    const data = {
      name: value("name"),
      venue: value("venue"),
      date: value("date"),
      cover,
    };
    const problem = validate(data);
    if (problem) return setError(problem);
    try {
      commit({ ...data, id: initial?.id ?? crypto.randomUUID() });
    } catch {
      setError("Could not save. Check browser storage and try again.");
    }
  }

  return (
    <dialog ref={dialog} onCancel={close} aria-labelledby="editor-title">
      <div className="flex items-center justify-between mb-5">
        <h2 id="editor-title">
          {deleting ? "Delete event?" : initial ? "Edit event" : "New event"}
        </h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <X size={20} />
        </button>
      </div>
      {deleting && (
        <div>
          <p className="break-words">
            This will permanently remove <strong>{initial?.name}</strong> from
            this browser.
          </p>
          <div className="actions">
            <button
              className="secondary"
              onClick={() => {
                setDeleting(false);
                setError("");
              }}
            >
              Keep event
            </button>
            <button
              className="danger"
              onClick={() => {
                try {
                  commit(null);
                } catch {
                  setError(
                    "Could not delete the event. Check browser storage.",
                  );
                }
              }}
            >
              Confirm delete
            </button>
          </div>
        </div>
      )}
      <form hidden={deleting} onSubmit={submit}>
        <label>
          Event name
          <input
            name="name"
            placeholder="e.g. Campus Tech Fest"
            required
            maxLength={80}
            defaultValue={initial?.name}
          />
        </label>
        <label>
          Date
          <input
            type="date"
            name="date"
            required
            min="1000-01-01"
            max="9999-12-31"
            defaultValue={initial?.date}
          />
        </label>
        <label>
          Venue
          <input
            name="venue"
            placeholder="e.g. Main Auditorium"
            required
            maxLength={100}
            defaultValue={initial?.venue}
          />
        </label>
        <fieldset>
          <legend>Cover design</legend>
          <div className="grid grid-cols-3 gap-3 mt-2">
            {covers.map((theme) => (
              <button
                type="button"
                key={theme}
                aria-label={theme}
                aria-pressed={theme === cover}
                onClick={() => setCover(theme)}
              >
                <Cover theme={theme} />
              </button>
            ))}
          </div>
        </fieldset>
        <div className="actions">
          {initial && (
            <button
              type="button"
              className="remove mr-auto"
              aria-label="Delete event"
              title="Delete event"
              onClick={() => {
                setError("");
                setDeleting(true);
              }}
            >
              <Trash2 size={19} />
            </button>
          )}
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button type="submit" className="primary">
            {initial ? "Save changes" : "Create event"}
          </button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
