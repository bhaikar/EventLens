import type { EventData } from "./events";

export const categories = [
  "College Event", "Hackathon", "Wedding", "Birthday", "Conference", "Corporate", "Festival", "Concert", "Other",
] as const;
export type EventFields = {
  name: string;
  venue: string;
  description: string;
  eventDate: string;
  category: typeof categories[number];
  coverTheme: EventData["cover"];
  guestLinkExpiresAt: string | null;
  showVenueToGuests: boolean;
};
export type ManagedEvent = EventFields & {
  id: string;
  status: "Draft" | "Published" | "Archived";
  guestAccessEnabled: boolean;
};
export type Directory = {
  items: ManagedEvent[];
  stats: { total: number; published: number; upcoming: number; archived: number };
  page: number;
  pages: number;
  total: number;
};
export type PublicEvent = Pick<EventFields, "name" | "eventDate" | "coverTheme"> & {
  venue?: string; access: "Active";
};

export function formatDay(day: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" })
    .format(new Date(day + "T00:00:00Z"));
}

export const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");

export type DownloadSettings = { allowIndividualDownloads: boolean; allowBulkDownloads: boolean };
export async function eventRequest<T>(suffix: string, method = "GET", fields?: Partial<DownloadSettings> | Partial<EventFields> | { ids: string[] }, signal?: AbortSignal): Promise<T> {
  const read = method === "GET";
  let response: Response;
  try {
    response = await fetch(apiBase + "/api/v1/events" + suffix, {
      method, credentials: "include", cache: "no-store", redirect: "error",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
      ...(read ? {} : {
        headers: { "Content-Type": "application/json", "X-EventLens-Request": "1" },
        body: JSON.stringify(fields ?? {}),
      }),
    });
  } catch {
    throw new Error("Can’t reach EventLens. Check your connection and try again.");
  }
  if (response.status === 401) window.location.replace("/login?expired=1");
  if (response.ok && suffix.endsWith("/qr.png")) return await response.blob() as T;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok) throw new Error(result?.error || "Service unavailable. Please try again.");
  return result.data as T;
}
