import { guestBase } from "@/lib/guest-api";

const maxArchiveBytes = 5 * 1024 * 1024 + 16384;
export class ZipError extends Error {}

export function saveAttachment(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  document.body.append(link);
  try { link.click(); }
  finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
}

export async function requestZip(matchIds: string[], context: string, cancel: AbortSignal) {
  const response = await fetch(guestBase + "photos/download-zip", {
    method: "POST", credentials: "include", cache: "no-store", redirect: "error",
    headers: { "Content-Type": "application/json", "X-EventLens-Request": "1", "X-EventLens-Context": context },
    body: JSON.stringify({ matchIds }),
    signal: AbortSignal.any([cancel, AbortSignal.timeout(35000)]),
  });
  if (!response.ok) {
    await response.body?.cancel();
    const messages: Record<number, string> = {
      400: "Invalid selection. Clear your selection and try again.",
      401: "Session or invitation expired or revoked. Reopen your invitation.",
      403: "Participation is unavailable. Review your participation.",
      404: "A selected photo is unavailable. Refresh the gallery.",
      413: "Selection too large. Choose fewer photos.",
      429: "Download limit reached. Wait a moment and retry.",
    };
    throw new ZipError(messages[response.status] ?? "Download unavailable. Please retry.");
  }
  if (!response.body || response.headers.get("content-type") !== "application/zip") {
    await response.body?.cancel();
    throw new ZipError("Invalid archive response. Please retry.");
  }
  const reader = response.body.getReader();
  const parts: BlobPart[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxArchiveBytes) {
        await reader.cancel();
        throw new ZipError("Archive too large. Choose fewer photos.");
      }
      parts.push(new Uint8Array(value));
    }
  } finally {
    reader.releaseLock();
  }
  const file = new Blob(parts, { type: "application/zip" });
  // Our small, single-disk archives have no ZIP comment or ZIP64 extensions.
  const end = new DataView(await file.slice(-22).arrayBuffer());
  if (end.byteLength !== 22 || end.getUint32(0, true) !== 0x06054b50 ||
      end.getUint16(10, true) !== matchIds.length || end.getUint16(20, true) !== 0 ||
      end.getUint32(12, true) + end.getUint32(16, true) !== bytes - 22) {
    throw new ZipError("Incomplete archive. Please retry.");
  }
  return file;
}
