# Guest authorisation and API

Authentication checks which session made the request. Authorisation checks exactly what that session may do now. Public invitation metadata, organiser access and demo guest access have separate rules.

All paths below start at /api/v1. Write requests use JSON, the configured Origin and X-EventLens-Request set to 1. The browser sends the HTTP-only cookie automatically. The portal also sends the current tab's context on actions. Private responses have no-store. A guest never submits an owner or an event ID to prove ownership.

| Method | Path | Behaviour |
| --- | --- | --- |
| GET | /guest/:guestToken | Existing public event allowlist |
| POST | /guest-sessions/check | Validate invitation and inspect only the corresponding current session |
| POST | /guest-sessions | Create or resume for a signed token |
| GET | /guest-sessions/me | Current permitted session state |
| DELETE | /guest-sessions/me | Revoke and clear guest cookie |
| DELETE | /guest-sessions/data | Delete current guest data and clear cookie |
| GET / POST | /guest-consent | Read the notice and state or submit an explicit versioned decision |
| POST | /guest-consent/withdraw | Withdraw and remove results |
| POST | /guest-discovery | Start the selected fictional profile |
| GET / DELETE | /guest-discovery/:requestId | Read status or cancel unfinished work |
| POST | /guest-photos/download-zip | [All selected authorised synthetic matches](bulk-downloads.md) |
| GET | /guest-photos/:matchId/download | [One synthetic WebP attachment](guest-downloads.md) |
| GET | /guest-gallery | Authorised synthetic matches only |
| GET | /guest-gallery/:matchId/thumbnail | Render the small WebP |
| GET | /guest-gallery/:matchId/preview | Render the large WebP |
| POST | /guest-gallery/:matchId/report | Count one incorrect match and hide it |
| DELETE | /guest-gallery/:matchId | Hide without reporting |
| GET | /events/demo/config | Authenticated organiser checks whether demo creation is enabled |
| POST | /events/demo | Authenticated organiser creates a synthetic draft |
| GET | /events/:eventId/guest-analytics | Owner reads aggregate counts only |

## What prevents a guest seeing someone else's images?

1. [Invitation validation](qr-generation.md) verifies the signature and live event before binding the session. [Guest middleware](../backend/src/middleware/guestAuth.middleware.ts) looks up the current cookie digest, deadline, event and nonce version on protected reads.
2. Only development-enabled synthetic events with current Accepted consent may start or read discovery. A client cannot convert an ordinary event by setting a field.
3. The request and matches must be embedded in that exact session. The request must be current, completed and unexpired for gallery access. The provider independently checks the fictional profile's scene allowlist. Unknown, removed and reported handles are rejected.
4. [The controller](../backend/src/controllers/portal.controller.ts) checks the match and event again after image generation. ZIP delivery checks the complete selection and revalidates each entry. Organiser originals remain inaccessible to guests. Organiser photo operations still require the separate organiser session and an owner query.
5. A revoked invitation blocks content. Logout and data erasure can still operate on an otherwise active cookie without granting access to content. Rate limits protect session and discovery creation and general guest requests. See [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

API response codes include 401 for an unavailable guest session, 403 for missing participation or invalid CSRF, 404 for an unavailable resource, 409 for conflicting operations, 429 for throttling and 503 for unavailable services. The portal revalidates visible sessions approximately every five seconds and on tab restoration. Existing screens can lag a change. The next protected request is checked immediately. Already viewed pixels cannot be recalled.

**Exercise** Compare the check for a requested match ID with the one for the organiser's event analytics. Explain why knowing either ID alone is insufficient.
