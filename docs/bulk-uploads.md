# Bulk uploads

A batch is a browser queue. Each item gets its own HTTP request, so one bad file does not invalidate the other 99.

```mermaid
sequenceDiagram
  actor Organiser
  participant UI as Dropzone and XMLHttpRequest
  participant API as Express
  participant DB as MongoDB
  participant Store as SeaweedFS
  Organiser->>UI: Select 10 files
  loop Up to 3 active requests
    UI->>API: Multipart POST with one photo
    API->>DB: Read session and check event ownership
    API->>API: Bound stream, validate, decode and hash
    API->>DB: Reserve unique event and checksum pair
    API->>Store: Stream original
    API->>API: Generate thumbnail and preview
    API->>Store: Stream WebP derivatives
    API->>DB: Save byte counts and Ready state
    API-->>UI: 201 with approved metadata
  end
  UI->>API: Refresh gallery totals
```

[React Dropzone](https://github.com/react-dropzone/react-dropzone) accepts a selection or a drop. [UploadQueue.tsx](../frontend/src/components/UploadQueue.tsx) keeps File references and uses lazy browser object URLs. A row releases its URL when removed. Clearing completed rows has no effect on stored originals.

The browser wraps one file in FormData under the name photo. It adds a boundary so [Multer](https://expressjs.com/en/resources/middleware/multer.html) can identify the file inside a multipart/form-data body. This is different from S3 multipart uploads, which split a single large object into parts. The API checks the origin, CSRF marker, session and event before accepting file bytes into a randomly named temporary directory. Multer streams to disk. The SDK streams files from disk. Only a bounded number enter validation and processing.

The queue uses real XMLHttpRequest upload progress. A transfer reaching 100% means the browser sent the request body. Processing continues until the API has saved the original and derivatives. Each browser queue runs up to three requests at once. The single API also limits total active jobs and returns 429 when busy. An organiser can make up to 240 upload or retry requests per minute. Slow networks and server processing can cause timeouts. Cancel queued items or abort an active transfer. Work already committed by the server may still appear after refreshing.

A SHA-256 checksum is a fingerprint of the original bytes. The unique MongoDB index on (eventId, checksum) rejects concurrent duplicates with 409. A renamed copy is still a duplicate. Different bytes with the same filename can coexist. A failed transfer can be resubmitted. If an original is saved but processing fails, use **Retry processing** in the gallery.

## Limits and tests

In backend/.env the defaults are MAX_UPLOAD_SIZE_MB=25, MAX_UPLOAD_BATCH=100, MAX_UPLOAD_CONCURRENCY=3 and EVENT_QUOTA_MB=5120. Size settings use 1,048,576 bytes per unit. The quota includes original reservations. Derivative storage is reported separately. The browser limits each selection. Each server request accepts one photo. Run the benchmarks with Docker available from the project root.

```powershell
$env:PHOTO_BENCH = "1"
try { npm --prefix backend run test:integration } finally { Remove-Item Env:PHOTO_BENCH }
```

The tests create disposable MongoDB and SeaweedFS containers on random loopback ports. They do not mount development volumes. The benchmark creates 960 × 640 synthetic JPEG gradients before timing. It measures wall time with three clients and sums per-file server timings for receipt and subsequent validation, processing, storage and database operations. Concurrent durations overlap. RSS is sampled every 50 ms in the combined Node client and API test process and excludes Docker services.

**Exercise** Submit the same synthetic file twice and inspect the 201 and 409 responses. Compare the network transfer end with the time the gallery says Ready. Try the same bytes in a second event.

## Recorded local benchmark

The final run used three concurrent requests and 960 × 640 synthetic gradients. All 160 uploads succeeded. Totals are bytes, not allocated disk space. Server receipt and processing durations are sums of overlapping requests.

| Count | Batch wall time | Receive sum | Processing sum | Peak Node RSS | Originals | Thumbnails | Previews |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 | 3.682 s | 0.193 s | 8.923 s | 113 MiB | 136513 | 7592 | 34058 |
| 50 | 14.950 s | 0.682 s | 38.627 s | 136 MiB | 705022 | 37606 | 168506 |
| 100 | 42.479 s | 2.130 s | 108.379 s | 168 MiB | 1458660 | 72428 | 324504 |

These small compressible fixtures test queue behaviour. Camera originals and concurrent organisers may need substantially more time and memory.
