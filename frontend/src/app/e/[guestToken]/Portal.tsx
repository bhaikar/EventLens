"use client";

import { useEffect, useRef, useState } from "react";
import { Aperture, ArrowLeft, ArrowRight, CalendarDays, Check, Images, LockKeyhole, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { formatDay, type PublicEvent } from "@/lib/event-api";
import { GuestError, guestRequest, type Visit, type Match, type GuestSession } from "@/lib/guest-api";
import { Artwork } from "./Artwork";
import { Gallery } from "./Gallery";

type Screen = "welcome" | "privacy" | "consent" | "discover" | "results" | "gallery" | "help";
const steps = ["Welcome", "Participation", "Discovery", "Results", "Gallery"];
const waiting = { Pending: "Preparing discovery", Queued: "Waiting for processing", Processing: "Processing demonstration data" };
function stage(s: GuestSession | null): Screen {
  if (!s || !s.demo) return "welcome";
  if (s.consent !== "Accepted") return s.consent === "Pending" ? "consent" : "privacy";
  return s.discovery?.status === "Completed" ? "results" : "discover";
}

export function Portal({ event }: { event: PublicEvent }) {
  const [visit, setVisit] = useState<Visit>();
  const [screen, setScreen] = useState<Screen>("welcome");
  const [maxZipPhotos, setMaxZipPhotos] = useState(10);
  const [items, setItems] = useState<Match[]>();
  const [profile, setProfile] = useState("Mira");
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const action = useRef(false);
  const main = useRef<HTMLDivElement>(null);
  const session = visit?.session;
  const request = session?.discovery;
  const demo = visit?.demo;
  const progress = request && request.status in waiting ? waiting[request.status as keyof typeof waiting] : "";
  const token = () => window.location.pathname.split("/").pop();
  const step = screen === "gallery" ? 4 : screen === "results" ? 3 : screen === "discover" ? 2 : screen === "welcome" ? 0 : 1;

  useEffect(() => {
    if (visit && !hidden) {
      const hash = screen === "gallery" ? "#gallery" : "";
      if (window.location.hash !== hash) window.history.replaceState(null, "", window.location.pathname + hash);
    }
    main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [screen, !!visit]);

  useEffect(() => {
    if (busy || unavailable || issue) return;
    let live = true;
    let checking = false;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      if (checking || document.hidden || !live) return;
      checking = true;
      try {
        const fresh = await guestRequest<Visit>("sessions/check", "POST", { token: token() });
        if (!live || action.current) return;
        const s = fresh.session;
        if (session && s?.context !== session.context) {
          setItems(undefined);
          setNotice("This guest session ended or expired. Start again from the invitation.");
          setScreen("welcome");
        } else if (!visit || s?.consent !== session?.consent || s?.discovery?.status !== request?.status) {
          setItems(undefined);
          if (s?.discovery?.status === "Failed") setProfile(s.discovery.persona);
          setScreen(!visit && window.location.hash === "#gallery" && s?.discovery?.status === "Completed" ? "gallery" : stage(s));
        } else if (screen === "gallery" && s?.discovery?.status === "Completed" &&
          (items?.length !== s.discovery.count || request?.id !== s.discovery.id)) {
          const data = await guestRequest<{ items: Match[]; maxZipPhotos: number }>("gallery", "GET", {}, s.context);
          if (!live || action.current) return;
          setMaxZipPhotos(data.maxZipPhotos);
          setItems(data.items);
        }
        setVisit(fresh);
        setHidden(false);
      } catch (error) {
        if (!live || action.current) return;
        setItems(undefined);
        setVisit(undefined);
        setScreen("welcome");
        if (error instanceof GuestError && error.status === 404) setUnavailable(true);
        else setIssue("We couldn’t verify access. Check your connection and try again.");
      } finally {
        checking = false;
        if (live) timer = setTimeout(check, document.hidden ? 12000 : progress ? 1100 : session ? 5000 : 15000);
      }
    }
    const pause = () => { setHidden(true); setItems(undefined); clearTimeout(timer); };
    const resume = () => { clearTimeout(timer); if (document.hidden) pause(); else void check(); };
    void check();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", resume);
    return () => {
      live = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", resume);
    };
  }, [busy, unavailable, issue, screen, retry, session?.context, session?.consent, request?.status, request?.id, items?.length, progress, !!visit]);

  async function act(path: string, body = {}, method = "POST", message = "", next?: Screen) {
    if (action.current) return;
    action.current = true;
    setBusy(true);
    setNotice("");
    try {
      const result = await guestRequest<Visit | GuestSession>(path, method, body, session?.context);
      if (path.startsWith("gallery/")) {
        setItems(old => old?.filter(row => row.id !== path.split("/")[1]));
      } else if (path.startsWith("sessions/")) {
        setVisit(previous => previous && { ...previous, session: null });
        setItems(undefined);
        setScreen("welcome");
      } else {
        const updated = "session" in result ? result.session : result;
        setVisit(previous => "session" in result ? result : previous && { ...previous, session: updated });
        setScreen(next ?? stage(updated));
        setItems(undefined);
      }
      setNotice(message);
    } catch (error) {
      setItems(undefined);
      setVisit(undefined);
      setScreen("welcome");
      setIssue(error instanceof GuestError ? error.message : "Connection interrupted. Check your progress again.");
    } finally { setBusy(false); action.current = false; }
  }
  function home() { setNotice(""); setScreen("welcome"); }
  function remove(item: Match, report: boolean) {
    if (!window.confirm(report ? "Report this demo match as incorrect and hide it?" : "Remove this match from your demo gallery?")) return;
    void act("gallery/" + item.id + (report ? "/report" : ""), {}, report ? "POST" : "DELETE",
      report ? "Incorrect match reported and hidden." : "Match removed.");
  }
  const leave = () => act("sessions/me", {}, "DELETE", "Guest session ended.");
  const withdraw = () => {
    if (window.confirm("Withdraw participation and clear all your demo results now?")) {
      void act("consent/withdraw", {}, "POST", "Participation withdrawn. Your demo gallery has been cleared.", "privacy");
    }
  };
  const assistance = <button className="link" onClick={() => setScreen("help")}>Get help without participating</button>;
  const back = <button className="link" onClick={home}><ArrowLeft size={17}/>Back to event</button>;
  const privacy = <button className="link" onClick={() => setScreen("privacy")}><ShieldCheck size={17}/>Privacy centre</button>;
  const begin = () => session ? setScreen(stage(session)) : void act("sessions", { token: token() });
  const title = session?.consent === "Accepted" ? request?.status === "Completed" ? "View results" : "Resume discovery" :
    session?.consent === "Declined" || session?.consent === "Withdrawn" ? "Review participation" : "Find My Photos";

  return <main className="gp">
    <div className="gp-top gp-line">
      <div className="gp-brand"><Aperture size={27} color="#3943d6"/>EventLens</div>
      {demo && <span className="gp-tag"><Sparkles size={15}/>Simulated demo</span>}
    </div>
    <div className="gp-main" tabIndex={-1} ref={main}>
      {unavailable ? <div className="gp-sheet"><h1>Link unavailable</h1><p>This invitation expired or was revoked. Ask the organiser for a new link.</p></div>
        : issue ? <div className="gp-sheet"><h1>Access interrupted</h1><p role="alert">{issue}</p>
          <button className="primary" onClick={() => { setIssue(""); setRetry(n => n + 1); }}>Retry</button></div>
        : !visit || hidden ? <div className="gp-sheet" role="status">Checking your invitation…</div>
        : <>
        {notice && <div role="status" className="gp-toast">{notice}</div>}
        {demo && screen !== "help" && screen !== "privacy" && <div className="gp-progress" aria-label={"Step " + (step + 1) + " of 5"}>
          {steps.map((name, i) => <span key={name} aria-current={i === step ? "step" : undefined} className={i <= step ? "done" : ""}>
            <i/>{i === step ? (i + 1) + " / 5 · " : ""}{name}</span>)}
        </div>}
        {screen === "welcome" && <div className="gp-welcome">
          <section className="gp-cover">
            <Artwork theme={event.coverTheme} demo={!!demo}/>
            <div><small>You're invited</small><h1>{event.name}</h1>
              <p><CalendarDays size={18}/>{formatDay(event.eventDate)}</p>
              {event.venue && <p><MapPin size={18}/>{event.venue}</p>}</div>
          </section>
          <section className="gp-intro">
            <h2>{demo ? "Your festival, in focus." : "Welcome to the event"}</h2>
            <p>{demo ? "Explore a personal collection of synthetic images with a fictional guest profile." : "Your invitation includes the event details shown here. Personal discovery is only available for local demonstration events."}</p>
            {demo ? <button disabled={busy} className="primary" onClick={begin}>{busy ? "Opening…" : title}<ArrowRight size={19}/></button>
              : <button className="primary" onClick={() => setScreen("help")}>Find My Photos<ArrowRight size={19}/></button>}
            <h3>How it works</h3>
            {demo ? <ul className="gp-explain">
              <li><ShieldCheck/>Choose whether to take part.</li>
              <li><Sparkles/>Select a fictional guest for preset matches.</li>
              <li><Images/>Browse your private demo gallery.</li>
            </ul> : <p>Ask the event team for help locating a photo. This invitation alone cannot open the organiser’s collection.</p>}
            <div className="gp-note"><LockKeyhole size={18}/><div>No camera, selfie or face analysis.<br/>
              {visit.invitationExpiresAt ? "Invitation expires " + new Date(visit.invitationExpiresAt).toLocaleString() : "No invitation expiry set. The organiser can revoke access."}</div></div>
          </section>
        </div>}
        {(screen === "consent" || screen === "privacy") && <section className="gp-sheet">
          {back}<h1>{screen === "privacy" ? "Privacy centre" : "Your participation"}</h1>
          <p><strong>{session?.consent ?? "No guest session"}</strong> · {demo ? "Simulated discovery only" : "Event information only"}</p>
          <h3>What we use</h3>
          <p>We use a temporary guest cookie and store a random session reference, your event, choices, times, demo results and report counts. We also keep temporary download history for repeats and event totals. Withdrawal clears this history. Organisers see totals only. No name, email, camera or selfie is needed.</p>
          <p>Preset matches use synthetic images. Participation gives no permission for facial recognition or future biometric processing.</p>
          <h3>Your controls</h3>
          <p>Access lasts up to {visit.minutes} minutes or until the invitation closes. Expired records are automatically removed. Withdraw to clear results, or delete your session data immediately. Ending a session clears results and retains the session record until expiry.</p>
          {session && <p>Session ends {new Date(session.expiresAt).toLocaleString()} · Notice {session.notice.version}</p>}
          {demo && session && session.consent !== "Accepted" && <div className="gp-actions">
            <button className="primary" disabled={busy} onClick={() => act("consent", { version: session.notice.version, status: "Accepted" })}>Accept demo participation</button>
            {session.consent !== "Declined" && <button className="secondary" disabled={busy}
              onClick={() => act("consent", { version: session.notice.version, status: "Declined" }, "POST", "You declined. Discovery is off.", "privacy")}>Decline</button>}
          </div>}
          {session?.consent === "Accepted" && <div className="gp-actions">
            <button className="primary" onClick={() => setScreen(stage(session))}>Continue demo</button>
            <button className="secondary" disabled={busy} onClick={withdraw}>Withdraw participation</button>
          </div>}
          {session && <button className="link caution" disabled={busy} onClick={() => {
            if (window.confirm("Delete this guest session and its demo data permanently?")) void act("sessions/data", {}, "DELETE", "Your demo data was deleted.");
          }}>Delete my demo data</button>}
        </section>}
        {screen === "discover" && session && <section className="gp-sheet">
          {back}
          {progress && request ? <div role="status"><div className="gp-spinner"/><h1>{progress}</h1><p>We’ll check your simulated results automatically. You can return to this invitation later.</p>
            <button className="secondary" disabled={busy} onClick={() => act("discovery/" + request.id, {}, "DELETE")}>Cancel discovery</button></div> : <>
            <h1>Choose a demo guest</h1>
            {request?.status === "Failed" && <p role="alert">Simulated discovery is temporarily unavailable. Please retry.</p>}
            {request?.status === "Cancelled" && <p role="status">Discovery cancelled. You can start again.</p>}
            <p>Pick a fictional profile to see its predefined results. No images are compared.</p>
            <fieldset className="gp-people"><legend>Fictional profiles</legend>
              {["Mira", "Leo", "Noor"].map((name, i) => <label key={name}><input type="radio" name="profile" value={name}
                checked={profile === name} onChange={() => setProfile(name)}/>{name}<small>{["Festival collection", "Short collection", "No matches"][i]}</small></label>)}
            </fieldset>
            <button className="primary" disabled={busy} onClick={() => act("discovery", { persona: profile })}>
              {busy ? "Preparing discovery…" : request?.status === "Failed" ? "Retry discovery" : "Start simulated discovery"}<ArrowRight size={18}/></button>
          </>}
        </section>}
        {screen === "results" && request && <section className="gp-sheet">
          {back}<div className="gp-check"><Check/></div><strong>Discovery completed</strong>
          <h1>{request.count ? request.count + (request.count === 1 ? " demo match" : " demo matches") : "No matches found"}</h1>
          <p>{request.count ? "Your synthetic collection for " + request.persona + " is ready." : "This profile has no remaining matches. You can ask the organiser for help."}</p>
          {<button className="primary" onClick={() => setScreen("gallery")}>{request.count ? "Open demo gallery" : "View download history"}<Images size={18}/></button>}
        </section>}
        {screen === "gallery" && <section className="gp-sheet wide">
          {items && session ? <Gallery downloads={visit.downloads} key={session.context} maxZipPhotos={maxZipPhotos} context={session.context} items={items} home={home} busy={busy} remove={remove}/> : <p role="status">Preparing your gallery…</p>}
        </section>}
        {screen === "help" && <section className="gp-sheet">{back}<h1>Ask the event team</h1>
          <p>Visit the welcome desk or contact the organiser through your original invitation. Mention the time, location and activity so they can help you manually.</p>
          <p>No selfie or participation in the demo is required. Keep private invitation links to yourself.</p>
        </section>}
        <div className="gp-foot">
          {screen !== "privacy" && screen !== "consent" && privacy}
          {screen !== "help" && assistance}
          {screen === "gallery" && <button className="link" disabled={busy} onClick={withdraw}>Withdraw participation</button>}
          {session && <button className="link caution" disabled={busy} onClick={leave}>End guest session</button>}
        </div>
      </>}
    </div>
  </main>;
}
