import { Aperture, CalendarDays, MapPin } from "lucide-react";
import { Cover } from "@/components/Cover";
import { apiBase, formatDay, type PublicEvent } from "@/lib/event-api";
import { GuestRefresh } from "./GuestRefresh";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Guest invitation · EventLens", robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

async function loadGuest(token: string): Promise<PublicEvent | null | "offline"> {
  if (!/^[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/.test(token)) return null;
  try {
    const response = await fetch(apiBase + "/api/v1/guest/" + token, {
      cache: "no-store", credentials: "omit", redirect: "error", signal: AbortSignal.timeout(10000),
    });
    if (response.status === 404) return null;
    if (!response.ok) return "offline";
    return (await response.json()).data;
  } catch { return "offline"; }
}

export default async function Page({ params }: { params: Promise<{ guestToken: string }> }) {
  const guest = await loadGuest((await params).guestToken);
  return <main className="invitation">
    <div className="brand"><Aperture size={29} color="#3943d6"/>EventLens</div>
    <section>
      {guest && guest !== "offline" ? <>
        <Cover theme={guest.coverTheme}/>
        <div>
          <span className="ev-pill Published">Guest access · {guest.access}</span>
          <h1>{guest.name}</h1>
          <p><CalendarDays size={19}/>{formatDay(guest.eventDate)}</p>
          {guest.venue && <p><MapPin size={19}/>{guest.venue}</p>}
        </div>
      </> : <div>
        <h1>{guest ? "Temporarily unavailable" : "Link unavailable"}</h1>
        <p>{guest ? "We couldn’t check guest access. Please try again." : "This invitation is invalid or no longer active. Ask the organiser for a new link."}</p>
      </div>}
    </section>
    <GuestRefresh offline={guest === "offline"}/>
  </main>;
}
