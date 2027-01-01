# Account and event security

## Part 10.1 · Continuous integration

[CI](pipeline-architecture.md) uses read-only repository permissions, pinned actions, disposable test credentials and scoped cleanup. Keep personal env files, logs, uploads, cookies and databases out of caches and reports. Review scanner findings separately from scanner errors.

## Part 9.3 · Guest downloads

[History](download-history.md) is scoped to the live demo event, guest session and consent. A transfer UUID is never a download credential. Write protection and throttles apply to removal. Event settings and daily totals require the authenticated owner. Small counts can be revealing, so keep reports private. Tracking failure cannot relax gallery access.

## Passwords and input

- Argon2id uses 19 MiB of memory, two iterations and one lane. Its memory cost makes large numbers of guesses more expensive. See the [OWASP password storage guide](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
- Registration uses a 15-character minimum for this single-factor flow, allows spaces and does not require special-character combinations. See [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).
- Zod rejects unexpected fields. The model defaults to organiser. Profile edits accept only fullName. Password hashes are excluded from normal queries and all responses use a public allowlist.
- Wrong credentials and disabled accounts share one login error. Duplicate registration returns 409. This status can reveal whether an address is registered. Review the registration policy before opening registration publicly.
- Each login and registration endpoint allows ten unsuccessful attempts per IP per 15 minutes in this single API process. Counters reset on restart and are not shared between replicas. Auth JSON is limited to 8 KiB. Helmet adds HTTP response headers to Express. Request logs omit bodies, query values, cookies and driver errors.

## Sessions

A new session replaces the previous ID after successful login. The cookie is HTTP-only, host-only, SameSite=Lax and scoped to /. The server enforces an absolute expiry, eight hours by default. MongoDB's TTL index removes expired records asynchronously. Sign-out removes the server record immediately. Never place a token or password in browser storage.

Use `npm --prefix backend run setup` once to generate 48 random bytes in an ignored local env file. Preserve that secret across restarts. Replacing it invalidates existing signed cookies. See [Express session options](https://expressjs.com/en/resources/middleware/session/). Avoid verbose environment dumps and use `docker compose config --quiet`.

Local HTTP uses 127.0.0.1 for both ports. Production mode sets Secure on the cookie and requires HTTPS. For the present host-only design, serve both applications under one hostname. Only enable TRUST_PROXY=1 when exactly one trusted TLS proxy sanitises forwarding headers and direct access to Express is blocked. No public deployment or HTTPS configuration is included.

## Forged requests

Browsers can attach cookies automatically. A malicious site could otherwise submit an unwanted change. Every account or event write requires the configured Origin, JSON and the custom header `X-EventLens-Request: 1`. A foreign browser origin cannot send that custom header without a successful CORS preflight. The API also validates the actual request. The header is a public marker. Authorization still comes from the server session. See [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

The demo is public within the browser profile. Signed-in pages never read its records. There is no email verification, recovery, administrator interface or external identity provider in this part.

## Event boundaries

Apply [owner checks](event-ownership.md) to all private operations. Only the [public metadata endpoint](qr-generation.md) accepts a guest token. It never authenticates a user or grants photo access. Avoid request URLs in logs, including development tools and any future proxy. No-store, no-referrer and noindex limit disclosure. Anyone with an active invitation can share it. Revoke it if disclosed.

## Part 5 · Private photos

All [photo operations](photo-management.md) check both authenticated ownership and the parent event. Photos use credentialed, no-store requests. Never expose storage endpoints, original metadata, credentials or signed URLs to guests. Only the upload accepts multipart with the same required origin and CSRF marker. Use synthetic data for tests.

## Part 6 · Private processing

Keep Redis authenticated, on the private jobs network, with no published port. Sessions remain in MongoDB. Workers do not serve HTTP. Jobs carry only validated IDs and processing version. Protect the ignored Redis environment file, local diagnostics and originals. A guest link cannot access status, storage or retry APIs.

## Part 7 · Guest access

Follow [guest authorisation](guest-authorisation.md). Only the synthetic catalog is eligible for mock matches. Revocation, version changes and deletion take effect server-side. Never treat demo participation as permission for biometric work.

## Part 9.1 · Private guest attachments

[Individual downloads](guest-downloads.md) require current invitation, participation and a completed, available session match. Verify permissions again after rendering and send private no-store WebP attachments only. Rate limits apply to IP and guest session. Revocation prevents further requests but cannot erase saved copies. Never log secrets, raw identifiers or file contents.

## Part 9.2 · Guest ZIPs

[ZIP delivery](bulk-downloads.md) requires the configured origin, CSRF header, live invitation and active participation. Reject the entire selection if any item is inaccessible. Recheck while rendering and abort incomplete output on revocation. Already delivered bytes cannot be recalled.
