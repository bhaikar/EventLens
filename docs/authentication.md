# Organiser accounts

**Authentication** answers “Who signed in?” **Authorisation** answers “What can that account do?” Login proves knowledge of the password for an account. The API separately checks that the account is active and has the organiser role. A signed-in organiser may edit only their own display name.

## From clicking Sign in to the dashboard

```text
/login in the browser
    │ POST /api/v1/auth/login with email and password
    ▼
Express checks origin, header, JSON size, rate and input
    │
    ├── users → Argon2id verifies the stored password hash
    ├── sessions → discard old session, save a new ID and expiry
    ▼
Set-Cookie with a signed HTTP-only session ID
    │ browser stores the cookie and navigates to /dashboard
    ▼
Next.js server forwards only eventlens.sid to GET /api/v1/auth/me
    │
    ├── connect-mongo looks up the session
    ├── requireOrganiser checks expiry and reloads the active user
    ▼
Public account fields → server-rendered organiser page
```

Registration and login are separate. The [form](../frontend/src/components/AuthForm.tsx) checks the confirmation locally. Only full name, email and password go to registration. [Zod](../backend/src/validators/auth.validator.ts) checks allowed keys, normalises email and rejects invalid values. A name may have up to 80 characters. Use a unique passphrase of 15–128 characters. Password whitespace is preserved.

[The account service](../backend/src/services/auth.service.ts) asks Argon2id to combine the password with a random salt and perform memory-intensive work. The stored result includes the salt and verification settings. On login the library verifies the submitted password against this result. The application never needs to retrieve an original password.

## Why refreshing works

The browser carries a signed session identifier in a cookie. HTTP-only prevents page JavaScript from reading it. MongoDB holds the session's account reference and expiry. Refreshing sends the cookie back automatically. The [server guard](../frontend/src/lib/session.ts) forwards only this cookie and requests a fresh account. It never forwards the password or the entire browser cookie collection.

The [middleware](../backend/src/middleware/auth.middleware.ts) runs before protected operations. A missing, invalid or expired session produces 401. A role mismatch produces 403. Database unavailability produces 503. An unavailable service gets a retry screen so an outage does not masquerade as a bad password.

The workspace rechecks the session on focus, page restoration and every 30 seconds. Signing out destroys the stored session and clears the cookie. Replaying an invalidated ID cannot restore the account.

## Practice

Create a fictional organiser, sign in, open Profile and change the display name. Refresh. In the browser network panel, look for the PATCH status and the refreshed page request. The initial server-side account lookup runs inside Next.js. The browser also makes later session checks. Avoid copying request bodies, cookie values or private screenshots into logs.

Sign out, then visit [the protected dashboard](http://127.0.0.1:3000/dashboard). You should reach Sign in. Visit [the demo](http://127.0.0.1:3000/) separately. Demo events belong to the browser profile, so anyone using that profile can see them. Keep them fictional.

Read [security](security.md) and [API responses](backend.md) next.

## From authentication to events

The dashboard and event detail page use the same server-side account check. Each private API request checks the session again and scopes its MongoDB operation to that organiser. Read [event ownership](event-ownership.md) for the second step. Guest previews deliberately omit the account cookie from the metadata request.

## Part 5 · Private photos

Gallery navigation and all byte streams require the organiser's session. An event invitation grants no gallery or download permissions.

## Part 7 · Temporary guest access

The [guest cookie](guest-sessions.md) authenticates a single event-scoped session. It cannot log in to the organiser dashboard. Guest data erasure and session termination leave the organiser cookie untouched.
