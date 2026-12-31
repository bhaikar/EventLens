# Part 9.1 · Individual guest demo downloads

## Part 9.3 · Guest downloads

An enabled individual transfer creates one temporary [history entry](download-history.md). A repeat calls the same GET and must pass current checks. Viewing remains separate.

A guest can save one available synthetic poster from a completed personal gallery. Both `local_mock` and `fastapi_mock` store the same kinds of approved fixture references. The API renders them locally even if Python is offline. No organiser original, storage URL or database migration is involved. See [bulk downloads](bulk-downloads.md) for the separate ZIP endpoint.

## Request lifecycle

```mermaid
sequenceDiagram
    participant G as Gallery card or viewer
    participant A as Express
    participant M as MongoDB
    participant S as Local Sharp renderer
    G->>A: GET guest-photos/{matchId}/download with guest cookie
    A->>A: IP limit and database readiness
    A->>M: Check guest session and current invitation
    A->>A: Check participation, session limit and completed match
    A->>S: Render only the allowed synthetic scene
    S-->>A: 1200 by 900 WebP
    A->>M: Recheck session, consent, event and exact available match
    alt Permission still valid
      A-->>G: Private attachment via HTTP pipeline
      G->>G: Ask browser to download the file
    else Revoked, removed or unavailable
      A-->>G: Safe error without photo bytes
    end
```

The guest opens an invitation, starts a temporary session and accepts the current demonstration notice. After simulated discovery the gallery lists opaque UUIDs. For example, Leo can receive a Jade ridge poster. Even when another guest gets the same illustration, each match handle belongs to one discovery in one session. A QR code only identifies the invitation.

## API

The path uses the existing guest route naming convention. The identifier is the gallery item's `id`. Never substitute a fixture name, MongoDB ID, path or URL. No query parameters or request body are accepted. A browser sends the HTTP-only guest cookie automatically with credentials enabled. The portal also sends its current session context header to detect stale tabs.

```http
GET /api/v1/guest-photos/11111111-2222-4333-8444-555555555555/download HTTP/1.1
Host: 127.0.0.1:5000
```

Illustrative success headers follow. Content-Length is the actual encoded byte count for that scene.

```http
HTTP/1.1 200 OK
Content-Type: image/webp
Content-Disposition: attachment; filename="EventLens-Demo-Photo-001.webp"
Content-Length: 18352
Cache-Control: private, no-store
X-Content-Type-Options: nosniff
Cross-Origin-Resource-Policy: same-site
```

Content-Disposition tells a browser to treat the bytes as a downloadable attachment and proposes a filename. The server numbers the original match positions. Private, no-store prevents cache reuse. Nosniff tells browsers to respect the declared format. Filenames contain no event, guest or storage identifiers.

| Status | Meaning |
| --- | --- |
| 400 | Invalid UUID, body or query |
| 401 | Missing or expired session, invalid context or unavailable invitation |
| 403 | Demo disabled or participation missing, stale or withdrawn |
| 404 | Missing, ineligible, removed, reported or inaccessible result |
| 429 | Rate limit reached. Wait for the retry window. |
| 500 / 503 | Internal, rendering or database failure before streaming |

Example denial body follows.

```json
{"ok":false,"error":"Demo result unavailable."}
```

## Authorisation and limits

The [portal routes](../backend/src/routes/portal.routes.ts) reuse guest authentication and participation middleware. The signed invitation's version must still match the active session. Its event must be published, explicitly synthetic and enabled with a live link. The [controller](../backend/src/controllers/portal.controller.ts) checks the completed discovery, allowed provider and exact match against the fictional profile. It checks current permissions again after rendering because a guest may withdraw or an organiser may disable an invitation while the server works.

Removing a match, withdrawing, revoking or rotating access blocks future downloads. Bytes already transferred and files already saved on a guest device cannot be remotely withdrawn. Organiser authorisation remains separate.

Set these optional values in the ignored backend environment and recreate the API after changes. Limits apply per 60 seconds, per API process, with integer values from 1 to 10000. Restarting the process clears the in-memory counters. Existing general portal limits still apply.

```dotenv
GUEST_DOWNLOAD_IP_LIMIT=60
GUEST_DOWNLOAD_SESSION_LIMIT=12
```

The IP check runs before database work. The session check limits authenticated requests before rendering. Structured guest_download events record requests, denials, missing results, stream completions, interruptions and failures without cookies, identifiers, payloads or raw errors. Completion only indicates server-side transfer.

## Memory and interrupted transfers

The existing renderer creates a bounded WebP from fixed SVG shapes using Sharp. It copies no source metadata. The [download service](../backend/src/services/guestDownload.service.ts) accepts at most 512 KiB and emits 16 KiB slices of the encoded buffer. Node's pipeline slows reads if the socket cannot accept more data. This is backpressure. Slices share the underlying buffer. The server still holds one small encoded image per active request. Large originals are outside this design.

The [gallery](../frontend/src/app/e/%5BguestToken%5D/Gallery.tsx) uses credentialed fetch to receive errors and pass the session context. It checks the response, creates a short-lived blob URL and triggers a browser download. It releases that URL after 30 seconds and aborts pending fetches when the gallery closes. The browser decides where to save. A request message never guarantees a file was saved.

Pipeline closes the source on a broken connection. A transfer failure after headers closes the response without appending JSON to an image. The client rejects interrupted or incomplete files. A future approved large source would need its own explicit access policy and a true source stream with a browser-native delivery path. Do not send private originals through this fixture route.

## Test and learn

From the repository root, run checks sequentially.

```powershell
npm.cmd --prefix frontend run check
npm.cmd --prefix backend run check
node --test --test-concurrency=1 backend/tests/guest.integration.mjs
```

The HTTP unit tests use actual WebP encoding and temporary HTTP servers with database methods replaced in memory. The guest integration suite requires Docker and starts disposable MongoDB and Redis containers. Use [the local demo](guest-portal.md) and [provider guide](ai-provider-integration.md) to verify both modes.

Open browser developer tools, select Network and filter for download. Choose a poster using Tab and Enter on a card, then repeat in the viewer. Inspect the status, MIME type, attachment name and byte count. Remove that result and retry the old request. Expect denial without WebP bytes. Do not copy cookies, signed invitations or full network traces into reports.
