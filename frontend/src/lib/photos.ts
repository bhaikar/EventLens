import { apiBase } from "./event-api";

export type Limits = { batch: number; maxBytes: number; concurrency: number; quotaBytes: number };
export type Photo = {
  id: string; originalFileName: string; fileSize: number; width: number; height: number;
  processingStatus: "Pending" | "Queued" | "Retrying" | "Processing" | "Ready" | "Failed"; uploadStatus: string;
};
export type Album = {
  items: Photo[]; total: number; pages: number; limits: Limits;
  stats: Record<"total" | "queued" | "pending" | "retrying" | "ready" | "processing" | "failed" | "originals" | "thumbnails" | "previews", number>;
};

export const photoUrl = (id: string) => apiBase + "/api/v1/events/" + id + "/photos";
export function size(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  return bytes < 1048576 ? (bytes / 1024).toFixed(1) + " KB" : (bytes / 1048576).toFixed(2) + " MB";
}

export type Phase = Photo["processingStatus"] | "Waiting" | "Saving" | "Uploaded" | "Uploading" | "Duplicate" | "Removed" | "Cancelled";
export type Progress = { phase: Phase; photoId?: string; loaded: number; message?: string };
export function transfer(url: string, file: File, progress: (value: Progress) => void, done: () => void) {
  const xhr = new XMLHttpRequest();
  const data = new FormData();
  data.append("photo", file);
  xhr.open("POST", url);
  xhr.withCredentials = true;
  xhr.timeout = 180000;
  xhr.responseType = "json";
  xhr.setRequestHeader("X-EventLens-Request", "1");
  xhr.upload.onprogress = event => {
    if (event.lengthComputable) progress({ phase: "Uploading", loaded: file.size * event.loaded / event.total });
  };
  xhr.upload.onload = () => progress({ phase: "Saving", loaded: file.size });
  xhr.onload = () => {
    if (xhr.status === 401) window.location.replace("/login?expired=1");
    const phase = xhr.status === 409 ? "Duplicate" : xhr.status === 202 && xhr.response?.data?.photoId ? "Uploaded" : "Failed";
    progress({ phase, photoId: xhr.response?.data?.photoId, loaded: file.size, message: xhr.response?.error });
  };
  xhr.onerror = xhr.ontimeout = () => progress({ phase: "Failed", loaded: 0, message: "Connection lost. Retry safely." });
  xhr.onabort = () => progress({ phase: "Cancelled", loaded: 0 });
  xhr.onloadend = done;
  xhr.send(data);
  return xhr;
}
