# Part 9.2 · Download selected demo photos

## Part 9.3 · Guest downloads

One ZIP creates one [history entry](download-history.md) after capacity and access checks. The server rechecks allowBulkDownloads throughout rendering. Only a finished ZIP adds delivered photographs or bytes to the [report](download-analytics.md).

Open a [synthetic demo gallery](guest-portal.md). Choose **Select photos**, check individual posters or select all within the limit, then choose **Download selected (ZIP)**. Clear selection keeps the mode open. Exit selection clears the choices. The gallery drops unavailable matches and resets on session change. The [individual download](guest-downloads.md) is still available on each card and in the viewer.

## Lifecycle

```mermaid
sequenceDiagram
    participant G as Guest gallery
    participant E as Express
    participant M as MongoDB
    participant Z as Sharp and fflate
    G->>E: POST match IDs with cookie and CSRF headers
    E->>E: Limit IP, check origin, JSON, consent and session limit
    E->>M: Check live invitation and all selected matches
    alt Invalid selection or unavailable match
        E-->>G: JSON error without ZIP bytes
    else All approved and capacity available
        loop One poster at a time
            E->>M: Verify current access
            E->>Z: Render synthetic WebP
            E->>M: Recheck before adding entry
            E->>Z: Add numbered STORE entry
            Z-->>E: Header, bytes and descriptor
            E-->>G: Write chunks and wait for drain
        end
        E->>M: Revalidate the whole set
        E-->>G: Central directory and ZIP end record
        G->>G: Check bounds and footer, request browser download
    end
```

## API

`GET /api/v1/guest-gallery` returns `data.items` and `data.maxZipPhotos`. Use the gallery's opaque match IDs. The browser sends its HTTP-only guest cookie and the portal supplies its current context. This example omits all session values.

```http
POST /api/v1/guest-photos/download-zip HTTP/1.1
Origin: http://127.0.0.1:3000
Content-Type: application/json
X-EventLens-Request: 1

{"matchIds":["11111111-2222-4333-8444-555555555555","22222222-3333-4444-8555-666666666666"]}
```

Only a nonempty array of unique UUIDv4 handles in this exact object shape is accepted. No query fields, identities, fixture names, URLs, object keys or filenames are accepted.

```http
HTTP/1.1 200 OK
Content-Type: application/zip
Content-Disposition: attachment; filename="EventLens-Demo-Photos.zip"
Cache-Control: private, no-store
X-Content-Type-Options: nosniff
```

The final length is unknown when streaming starts. Entries follow request order, starting with `EventLens-Demo-Photo-001.webp`. Flat numbered names, a fixed entry date and the synthetic renderer avoid private metadata or paths.

| Status | Meaning before streaming |
| --- | --- |
| 400 | Bad JSON, duplicate IDs, invalid shape or unexpected fields |
| 401 | Missing session or unavailable invitation |
| 403 | CSRF failure, demo disabled or participation inactive |
| 404 | Ineligible discovery or any unavailable match |
| 413 | Count, payload or early byte limit exceeded |
| 415 | Expected JSON |
| 429 | Request limit or generation capacity reached |
| 500 | Renderer or ZIP error |
| 503 | Database unavailable or generation timeout |

Example denial body follows.

```json
{"ok":false,"error":"Demo result unavailable."}
```

## Permissions

The [router](../backend/src/routes/portal.routes.ts) reuses the guest cookie, configured origin, custom CSRF header, event and participation checks. The [controller](../backend/src/controllers/portal.controller.ts) requires a completed, unexpired synthetic discovery. It checks profile assignments and uses a MongoDB AND query to verify every match in the same guest, event, discovery and current consent. The invitation must still match the enabled published demo event. A QR code alone grants no download rights.

Mira and Leo might have matching artwork, but their match handles differ. Adding one foreign handle to a valid selection denies the whole request. The API renders approved fixtures locally from either stored provider. Python, Redis jobs, private originals and object storage are outside this delivery path. There is no migration or permanent archive history.

## Limits and streaming

Configure these optional integers in the ignored backend environment and recreate the API. Defaults are per process. Existing individual and general guest limits still apply.

| Variable | Default | Purpose |
| --- | ---: | --- |
| GUEST_ZIP_MAX_PHOTOS | 10 | Maximum count, capped at 10 |
| GUEST_ZIP_MAX_SOURCE_BYTES | 5242880 | Cumulative WebP bytes, capped at 5 MiB |
| GUEST_ZIP_MAX_OUTPUT_BYTES | 5259264 | Total including ZIP overhead, capped at 5 MiB plus 16 KiB |
| GUEST_ZIP_SESSION_LIMIT | 3 | Requests per guest per 60 seconds |
| GUEST_ZIP_IP_LIMIT | 15 | Requests per IP per 60 seconds |
| GUEST_ZIP_MAX_CONCURRENT | 1 | Generation slots, keep one on this laptop |
| GUEST_ZIP_TIMEOUT_MS | 20000 | Slot deadline in milliseconds, maximum 30000 |

The JSON body limit is 2 KiB. The [ZIP writer](../backend/src/services/guestZip.service.ts) uses fflate 0.8.4, which has built-in TypeScript types and no runtime dependencies. ZipPassThrough uses STORE because WebPs are already compressed. Each entry includes a checksum and size descriptor. The final directory maps names to offsets for extraction.

Sharp renders one WebP at a time, capped at 512 KiB per encoded image. The service feeds at most 16 KiB per push, counts the actual archive output including headers and waits for the HTTP socket to drain before continuing when necessary. This backpressure keeps the producer from getting ahead of the connection. Memory includes the current image, native rendering workspace, bounded output buffers and small directory records. The backend never assembles a complete ZIP or writes a temporary archive.

Permissions are checked at entry boundaries and before finalisation. If a check fails after streaming starts, the response is terminated without adding JSON. Bytes already delivered cannot be recalled. Cancellation aborts the fetch. A disconnect or deadline releases the slot. Any native render or database operation already underway can finish, but its result is discarded. Structured guest_zip events cover request, denial, start, interruption, completion, failure and cleanup without logging identifiers or payloads.

The [browser helper](../frontend/src/app/e/%5BguestToken%5D/zip.ts) reads a bounded response, checks the ZIP end record, count and directory extent, then requests a download using a Blob URL. It releases the URL after 30 seconds. The browser can hold more than one copy during assembly. Initiation cannot confirm a disk save. Larger approved sources would require a disk-backed or native authenticated download path, streaming input and shared capacity controls across replicas.

## Testing and exercise

Use Node 24 and Python 3.12. On Windows the independent test reader uses `py -3.12`. Elsewhere it uses `python3`. No Python service is needed.

```powershell
npm.cmd --prefix backend ci
node --test backend/tests/guestZip.test.mjs
npm.cmd --prefix frontend run check
npm.cmd --prefix backend run check
docker compose config --quiet
```

The HTTP tests substitute database methods. [Python zipfile](../backend/tests/zipReader.mjs) independently opens and extracts entries, verifies CRCs and checks STORE mode. Node compares the contents to the original WebPs and Sharp decodes the files. With Docker and sufficient memory run `npm.cmd --prefix backend run test:integration` for disposable database tests.

**Exercise** In DevTools Network filter for download-zip. Download two Leo posters, inspect the POST body and response headers, then extract the files. Compare them with individual downloads. Select all, throttle the connection and cancel. Restore normal network settings afterward. Never share cookies or raw network traces.
