import { apiBase } from "./event-api";

export const guestBase = apiBase + "/api/v1/guest-";
export type Match = { id: string; title: string };
export type GuestSession = {
  expiresAt: string; context: string; consent: "Pending" | "Accepted" | "Declined" | "Withdrawn";
  notice: { version: string }; demo: boolean;
  discovery: null | { id: string; persona: string; count: number;
    status: "Pending" | "Queued" | "Processing" | "Completed" | "Failed" | "Cancelled" };
};
export type Visit = { downloads: { allowIndividualDownloads: boolean; allowBulkDownloads: boolean }; demo: boolean; minutes: number; invitationExpiresAt: string | null; session: GuestSession | null };
export class GuestError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export async function guestRequest<T>(path: string, method = "GET", body = {}, context?: string) {
  const response = await fetch(guestBase + path, {
    method, credentials: "include", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(9000),
    headers: { "Content-Type": "application/json", "X-EventLens-Request": "1",
      ...(context && { "X-EventLens-Context": context }) },
    body: method === "GET" ? undefined : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok || !result.ok) throw new GuestError(response.status, result.error || "Service unavailable");
  return result.data as T;
}
