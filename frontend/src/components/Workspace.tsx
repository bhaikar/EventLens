"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { Aperture, ArrowLeft, ArrowRight, ChevronDown, LogOut, UserRound } from "lucide-react";
import { accountRequest, AccountError, errorMessage, type Organiser } from "@/lib/auth";
import { Connectivity } from "./Connectivity";

function expired(error: unknown) {
  if (error instanceof AccountError && error.status === 401) {
    window.location.replace("/login?expired=1");
    return true;
  }
  return false;
}

export function Unavailable() {
  return <main className="account-unavailable">
    <Aperture color="#3943d6" size={36} />
    <h1>We can’t reach your account</h1>
    <p>Your session could not be checked. Try again when the service is back.</p>
    <button className="primary" onClick={() => window.location.reload()}>Try again</button>
  </main>;
}

export function Workspace({ initial, profile = false }: { initial: Organiser; profile?: boolean }) {
  const [user, setUser] = useState(initial);
  const [name, setName] = useState(initial.fullName);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    setReady(true);
    let live = true;
    async function restore() {
      try {
        const result = await accountRequest("me");
        if (!live) return;
        if (!("id" in result) || result.id !== initial.id) window.location.reload();
      } catch (error) {
        if (live && !expired(error)) setOffline(true);
      }
    }
    const timer = setInterval(restore, 30000);
    window.addEventListener("focus", restore);
    window.addEventListener("pageshow", restore);
    return () => {
      live = false;
      window.removeEventListener("focus", restore);
      window.removeEventListener("pageshow", restore);
      clearInterval(timer);
    };
  }, [initial.id]);

  async function logout() {
    setBusy(true);
    setError("");
    try {
      await accountRequest("logout");
      window.location.replace("/login?signedOut=1");
    } catch (failure) {
      if (!expired(failure)) setError(errorMessage(failure));
      setBusy(false);
    }
  }

  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setSaved(false);
    setError("");
    try {
      const updated = await accountRequest("profile", { fullName: name });
      if ("id" in updated) {
        setUser(updated);
        setName(updated.fullName);
        setSaved(true);
      }
    } catch (failure) {
      if (!expired(failure)) setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (offline) return <Unavailable />;
  const joined = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" })
    .format(new Date(user.createdAt));
  return (
    <div className="member">
      <header>
        <div className="shell flex items-center justify-between">
          <a className="brand" href="/dashboard"><Aperture size={30} color="#3943d6" />EventLens</a>
          <Connectivity />
          <details className="member-menu">
            <summary aria-label="Profile menu">
              <span>{user.fullName.charAt(0).toUpperCase()}</span><ChevronDown size={16} />
            </summary>
            <nav aria-label="Account">
              <a href={profile ? "/dashboard" : "/profile"}><UserRound size={17} />{profile ? "Dashboard" : "My profile"}</a>
              <button onClick={logout} disabled={!ready || busy}><LogOut size={17} />Sign out</button>
            </nav>
          </details>
        </div>
      </header>
      <main className="shell">
        {error && <p role="alert">{error}</p>}
        {!profile ? <>
          <section className="member-hero">
            <Image src="/festival.png" fill sizes="(max-width: 1200px) 90vw, 1120px" alt="" priority />
            <div>
              <p>Organiser dashboard</p>
              <h1>Welcome, {user.fullName}</h1>
              <a href="/profile">View profile <ArrowRight size={17} /></a>
            </div>
          </section>
          <section className="identity">
            <div><h2>Organiser account</h2><p>{user.email}</p></div>
            <div><span>Member since</span><p>{joined}</p></div>
            <button className="secondary" onClick={logout} disabled={!ready || busy}>
              <LogOut size={16} />{busy ? "Signing out…" : "Sign out"}
            </button>
          </section>
        </> : <section className="profile-card">
          <a href="/dashboard"><ArrowLeft size={16} />Dashboard</a>
          <h1>My profile</h1>
          <dl>
            <dt>Email address</dt><dd>{user.email}</dd>
            <dt>Account type</dt><dd>Organiser</dd>
            <dt>Member since</dt><dd>{joined}</dd>
          </dl>
          <form method="post" onSubmit={update} className="account-form">
            <div>
              <label htmlFor="fullName">Display name</label>
              <div className="entry"><UserRound size={18} />
                <input name="fullName" id="fullName" value={name} maxLength={80} required
                  onChange={(event) => { setName(event.target.value); setSaved(false); }} />
              </div>
            </div>
            {saved && <p className="feedback" role="status">Profile updated.</p>}
            <button className="primary" disabled={!ready || busy || !name.trim() || name.trim() === user.fullName}>
              {busy ? "Please wait…" : "Save changes"}
            </button>
          </form>
        </section>}
      </main>
    </div>
  );
}
