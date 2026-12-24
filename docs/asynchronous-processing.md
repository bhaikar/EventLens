# How a photo becomes Ready

In Part 5 the browser waited for the original and two smaller copies in one synchronous request. In Part 6 Express finishes as soon as it has saved the original and recorded the work. A separate Node process makes the copies asynchronously. This releases a request slot earlier. Validation still decodes every upload.

```mermaid
flowchart LR
  UI[Next.js private gallery] -->|Cookie + CSRF marker| API[Express producer]
  API -->|Sessions, ownership, photo state| DB[(MongoDB)]
  API -->|Original| S[(Private SeaweedFS)]
  API -->|BullMQ job| R[(Redis AOF)]
  R --> W[Node workers + Sharp]
  W -->|Claim and commit| DB
  W <-->|Read original, write WebP| S
  UI -->|Event status and authorised media| API
```

## Follow one photo

Imagine Maya uploads Alpine.jpg to an event she owns. The gallery sends up to three separate files concurrently. The percentage shows bytes transferred to Express. At 100% the server may still be checking or saving the file.

```mermaid
sequenceDiagram
  participant UI as Gallery
  participant API as Express
  participant DB as MongoDB
  participant S as SeaweedFS
  participant Q as Redis via BullMQ
  participant W as Worker
  UI->>API: POST multipart photo
  API->>DB: Active session and owned event
  API->>API: CSRF, bounds, decode, hash
  API->>DB: Reserve checksum, quota and backlog capacity
  API->>S: Store original privately
  API->>DB: Completed upload + Pending work
  API-)Q: Attempt dispatch with versioned job ID
  API-->>UI: HTTP 202 with photoId and states
  Q->>W: PROCESS_PHOTO
  W->>DB: Claim eligible version and check parent
  W->>S: Retrieve original
  W->>W: Verify checksum and render two WebPs
  W->>S: Write thumbnail and preview
  W->>DB: Commit sizes, timings and Ready if still claimed
  W-->>Q: Complete job
  UI->>API: GET processing-status with selected IDs
  API->>DB: Read scoped counts and states
  API-->>UI: Event totals and requested updates
```

A 202 confirms a durable obligation to process. Maya can reload or close the tab. Only Ready enables the thumbnail and preview endpoints. Her original remains downloadable after a failed render. A QR invitation cannot fetch the original, processing details or any WebP.

## State and ownership

The [Photo record](../backend/src/models/Photo.ts) separates upload (Pending, Uploading, Completed or Failed) from processing. The normal path goes from Pending through Queued and Processing to Ready. A fast worker may claim Pending before the enqueue confirmation. Processing can move to Retrying, back to Processing or to Failed. Only an owner retry starts a new version of Failed work. Deletion takes precedence at any stage.

- The unique eventId and checksum index protects against simultaneous copies. Existing Ready records stay readable.
- processingVersion identifies a generation. processingAttempts counts claims within it. dispatchPending flags unsent work. queuedAt, processingStartedAt, processingCompletedAt, queueWaitMs and processingDurationMs describe the most recent attempt. Wait includes time since acceptance or manual retry.
- nextRetryAt and a sanitised lastProcessingError explain failures. claim and leaseUntil identify a live writer. deletePending hides a row and derivativesPending schedules cleanup. Neither storage keys nor internal claim data are sent to the gallery.

The [owner API](photo-management.md) aggregates actual counts from MongoDB. After a refresh the gallery reads the saved event again. In-flight selections request at most 100 IDs at a time. Status polls run roughly every two seconds, the active album refreshes every 2.5 seconds and hidden tabs slow to 12 seconds. Each loop waits for the previous response. A new view aborts old requests. Completed selections and idle albums stop polling.

**Exercise** Upload two synthetic gradients with the worker stopped. Compare the upload response, event counters and disabled previews. Start the worker, then reload the page and compare the counters again.
