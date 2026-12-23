"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { Aperture, ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, UserRound } from "lucide-react";
import { accountRequest, errorMessage } from "@/lib/auth";

function PasswordField({ confirm = false, registering }: { confirm?: boolean; registering: boolean }) {
  const [visible, setVisible] = useState(false);
  const name = confirm ? "confirm" : "password";
  const label = confirm ? "Confirm password" : "Password";
  return (
    <div>
      <label htmlFor={name}>{label}</label>
      <div className="entry">
        <LockKeyhole size={18} />
        <input id={name} type={visible ? "text" : "password"} name={name}
          placeholder={confirm ? "Repeat your password" : registering ? "Create a password" : "Enter your password"}
          autoComplete={registering ? "new-password" : "current-password"} required
          aria-describedby={registering && !confirm ? "password-help" : undefined} />
        <button type="button" aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {registering && !confirm && <small id="password-help">Use 15 to 128 characters. A passphrase works well.</small>}
    </div>
  );
}

export function AuthForm({ registering = false, notice = "" }: { registering?: boolean; notice?: string }) {
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const field = (key: string) => String(form.get(key) ?? "");
    const password = field("password");
    if (registering && password !== field("confirm")) return setError("Passwords must match.");
    const credentials = { email: field("email").trim(), password };
    setPending(true);
    setError("");
    try {
      if (registering) {
        await accountRequest("register", { ...credentials, fullName: field("fullName") });
        window.location.replace("/login?registered=1");
      } else {
        await accountRequest("login", credentials);
        window.location.replace("/dashboard");
      }
    } catch (failure) {
      setError(errorMessage(failure));
      setPending(false);
    }
  }

  return (
    <main className="access">
      <section className="access-panel">
        <div className="brand"><Aperture size={30} color="#3943d6" />EventLens</div>
        <div className="access-body">
          <h1>{registering ? "Create your account" : "Welcome back"}</h1>
          <p>{registering ? "Set up your organiser profile." : "Sign in to your organiser workspace."}</p>
          {notice && !error && <p className="feedback" role="status">{notice}</p>}
          <form method="post" className="account-form" onSubmit={submit}>
            {registering && <div>
              <label htmlFor="fullName">Full name</label>
              <div className="entry"><UserRound size={18} />
                <input id="fullName" name="fullName" autoComplete="name" maxLength={80} placeholder="Your full name" required />
              </div>
            </div>}
            <div>
              <label htmlFor="email">Email address</label>
              <div className="entry"><Mail size={18} />
                <input type="email" name="email" id="email" placeholder="you@example.com" required
                  autoComplete="username" maxLength={254} autoCapitalize="none" />
              </div>
            </div>
            <PasswordField registering={registering} />
            {registering && <PasswordField registering confirm />}
            {error && <p role="alert">{error}</p>}
            <button className="primary" type="submit" disabled={!ready || pending}>
              {pending ? <><LoaderCircle className="animate-spin" size={18} />Please wait…</> :
                <>{registering ? "Create account" : "Sign in"}<ArrowRight size={18} /></>}
            </button>
          </form>
          <p className="access-switch">
            {registering ? "Already have an account?" : "New to EventLens?"}{" "}
            <a href={registering ? "/login" : "/register"}>{registering ? "Sign in" : "Create an account"}</a>
          </p>
        </div>
        <a className="demo-link" href="/">Explore the local demo <ArrowRight size={15} /></a>
      </section>
      <figure className="photo-panel">
        <Image src="/festival.png" alt="" fill sizes="(max-width: 800px) 100vw, 50vw" priority />
        <figcaption><Aperture size={18} />Afterglow Festival</figcaption>
      </figure>
    </main>
  );
}
