# Download history · Part 9.3

Guest history is a temporary view of accepted synthetic transfers. The gallery, WebP and ZIP endpoints still make every permission decision. An invitation, history ID or match key by itself grants nothing.

```mermaid
sequenceDiagram
  participant G as Guest browser
  participant E as Express
  participant M as MongoDB
  G->>E: Existing WebP GET or ZIP POST
  E->>M: Check invitation, session, consent, matches and settings
  alt Rejected or busy
    E-->>G: Safe error, no activity
  else Accepted
    E->>M: Insert one started row with random UUID
    E->>M: Recheck access during rendering
    E-->>G: Stream WebP or ZIP with backpressure
    E->>M: Conditional terminal update on finish or close
  end
  G->>E: Refresh history
  E->>M: Reconcile stale starts and read a scoped page
  E-->>G: Retained summaries and eligible selection handles
```

## Storage and cleanup

Mongoose stores DownloadActivity in downloadactivities. Each row holds an event ObjectId, internal guestSessionRef and consentRef ObjectIds, random transferId, downloadType, matchIds (opaque demo handles only), requestedPhotoCount, deliveredPhotoCount, status, optional bytesTransferred, startedAt, terminal completedAt and expiresAt. No HTTP secrets, network identifiers, personal data, photos, raw errors or archives are copied. Downloads use the existing renderer. No tracking worker, queue or extra database is needed.

A compound index is a sorted directory with several keys. Event, session and consent equality come first, followed by descending start and UUID for stable paging. Event with descending start supports reports. Event, status and start support reconciliation. A unique UUID index prevents duplicate transfers. MongoDB's TTL index on expiresAt with expireAfterSeconds zero removes expired rows in the background. Every read checks expiry itself because deletion can lag. DOWNLOAD_HISTORY_RETENTION_DAYS in backend/.env is an integer from 1 through 90, default 7. Restart the API after changes. Expiration is fixed at insertion. Reads never renew it. Session access can end much sooner.

Withdrawal clears the corresponding consent's rows. Erasing the session or deleting the event clears its rows. Logout, expiry or invitation rotation blocks guest access even when totals remain until TTL. Clearing removes records from totals, never deletes saved files or organiser media, and cannot cancel an already accepted stream. Concurrent removals can return 404. No terminal write inserts documents. These are separate operations on standalone MongoDB. A cleanup failure can leave inaccessible records until expiry, so investigate database availability before retrying.

## HTTP contract

Use /api/v1/guest-downloads/history with the normal guest cookie and X-EventLens-Context. All responses are private and no-store. The existing guest guard checks live session, invitation version, published demo availability and current participation. The scope includes event, session and consent. A shared 90 requests per IP per minute history limit applies alongside portal limits.

- GET accepts optional type (individual or zip), status (started, completed, interrupted or failed), limit (1–20, default 8) and cursor. The data object has items, next and retentionDays. Pass next unchanged through URLSearchParams with the same filters. The cursor is the last UTC timestamp and UUID joined by ~. MongoDB seeks older rows or a smaller UUID at the same millisecond. New inserts do not shift subsequent pages.
- GET /:activityId returns one item. Fields are id, type, status, startedAt, count, delivered, optional bytes, reason and repeatIds. The ID is the transfer UUID. Unavailable entries have an explanation and no repeat handles.
- DELETE /:activityId or DELETE the collection with JSON {}, the configured Origin and X-EventLens-Request set to 1. The data object contains removed. Filters do not apply to clear.
- Repeat uses GET /api/v1/guest-photos/:matchId/download or POST /api/v1/guest-photos/download-zip with JSON matchIds. Every repeat starts a separate transfer. Stale matches, removed results, changed permissions and new count limits can disable it. Live capacity, rendered byte caps and deadlines are enforced at request time.
- Expect 400 for invalid fields, 401 for session or invitation failure, 403 for consent, permissions or write protection, 404 for unavailable entries, 429 for throttling and 503 for temporary database unavailability.

## Reliability

A successful finish counts the known WebP length or the complete ZIP payload including framing. HTTP headers are excluded. Finish means Node handed bytes to the network stack. The browser can still cancel saving. A render, archive, deadline or response failure marks failed. Early close marks interrupted. Both count zero delivered photos and omit byte totals. A local guard plus an atomic update requiring status started makes duplicate callbacks idempotent, meaning reprocessing leaves the same outcome.

Tracking writes are optional. A failed start logs a safe event and permits an independently authorised download. A failed finish can leave started. History and analytics reads mark still-started rows older than five minutes interrupted within their scope. No polling service is needed. This recovery estimate may undercount completions after a crash. Permission reads always fail closed.

Run npm.cmd --prefix backend run check and node --test backend/tests/guest.integration.mjs sequentially from the root. The latter uses disposable Docker MongoDB and Redis. See [analytics](download-analytics.md) for a manual exercise.
