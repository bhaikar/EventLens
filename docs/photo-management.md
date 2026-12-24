# Managing private photos

Sign in, open an event and choose **Manage photos**. The route is /dashboard/events/[eventId]/photos. Even a published event with guest access enabled keeps this gallery private.

```mermaid
erDiagram
  USER ||--o{ EVENT : owns
  EVENT ||--o{ PHOTO : contains
  USER ||--o{ PHOTO : owns
  PHOTO {
    ObjectId _id PK
    ObjectId ownerId FK
    ObjectId eventId FK
    string checksum
    string storageKey
    string thumbnailKey
    string previewKey
    string uploadStatus
    string processingStatus
    boolean deletePending
    boolean derivativesPending
  }
```

The [Photo model](../backend/src/models/Photo.ts) also stores the safe original name, MIME type, original size, dimensions, derivative sizes and timestamps. Unique (eventId, checksum) prevents concurrent duplicate rows. Other indexes support owner, event, processing status, upload order and deletion checks. The public response never includes keys, owner IDs or checksums.

## API

All paths below start with `/api/v1/events/:eventId/photos`. The current session must reference an active organiser who owns the event. Private queries match both ownerId and eventId. Missing or foreign resources yield 404, anonymous users get 401 and unavailable services return 503. Writes require the configured origin and X-EventLens-Request header. Send JSON except for the multipart upload.

| Method | Suffix | Purpose |
| --- | --- | --- |
| POST | / | Upload one photo, 202 when accepted |
| GET | / | List items, limits and actual event totals |
| GET | /processing-status | Event counts and optional comma-separated ids, maximum 100 |
| GET | /:photoId | Read photo metadata |
| GET | /:photoId/thumbnail | Stream grid WebP |
| GET | /:photoId/preview | Stream larger WebP |
| GET | /:photoId/download | Download original as an attachment |
| POST | /:photoId/retry | Request a new processing version, 202 |
| DELETE | /:photoId | Remove one photo |
| DELETE | / | Remove up to 100 IDs in a JSON ids array |

Pages default to 24 items. Use page, limit (up to 50), sort (newest or oldest) and status (Pending, Queued, Processing, Retrying, Ready or Failed). Counts and byte totals cover the whole event, independent of filters. Totals describe active records. Pending deletions can still occupy disk until cleanup finishes.

## Consistency across services

Follow [the asynchronous request](asynchronous-processing.md) and [recovery](failure-recovery.md).

Reserve the record before writing objects. A failed original upload schedules deletion of all three keys. Completed originals survive failed derivative generation. Retry uses that private original. Failed derivative cleanup has a durable flag. Deletion marks records before removing objects and returns 202 if cleanup remains pending. Removing the event also revokes the gallery immediately.

Every 30 seconds the API checks for orphaned rows, stale unfinished operations over two minutes old and pending removals. It only deletes keys recorded on that photo. Repeating a delete is safe at the object layer. A restart can leave a private temporary directory on the host if the process is killed abruptly. Normal cancellation and errors dispose of the per-request directory. This recovery loop and in-memory upload slots assume a single API instance. A later multi-instance deployment would need coordinated leases.

**Exercise** Upload two fictional files with the same name and different content. Try to open a preview from a second organiser account. Verify the denial. Delete the test photos, refresh and compare the storage totals.
