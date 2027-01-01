# EventLens AI milestones

## Part 10.1 · Continuous integration

Verify [local commands](continuous-integration.md), controlled failures and the [read-only Actions workflow](pipeline-architecture.md). Include all four isolated integration suites and shared API/worker container checks on provisioned runners. Keep quick offline, benchmarks and inference disabled. Stop before Part 10.2.

## Part 9.3 · Guest downloads

Acceptance covers authorised WebP and ZIP activity, guest-only cursor history and erasure, fresh permission checks for repeats, owner-only daily counts, individual and ZIP switches, TTL expiry and bounded reconciliation. Read [history](download-history.md) and [analytics](download-analytics.md). Keep inference disabled. Stop before Part 10.1.

Read [the project rules](../AGENTS.md), [checkpoint guide](../agent.md) and [README](../README.md) before editing. Work on one explicitly requested part. Stop at its acceptance criteria and explain one concrete data flow.

## All milestones · Device constraints

Apply [resource management](resource-management.md) and the [two-device plan](distributed-architecture.md) to every subsequent milestone. Inspect memory before changes and during builds. Run heavy checks sequentially. Keep one worker, one active photo job, two uploads, Redis at 256 MiB and routine synthetic batches of 5–10. Keep inference off. Reserve large benchmarks, model downloads and inference for the second device after approval. Keep the laptop usable offline with the isolated mock.

## Part 1 · Local organiser dashboard

The Next.js App Router, TypeScript and Tailwind dashboard saves fictional events in localStorage. Preserve search, covers, date filters and edit/delete behavior. Verify at desktop and phone widths. A saved card survives refresh, editing its date changes its filter and confirmed deletion persists.

## Part 2 · Backend and database foundation

Use Node.js 24, Express, strict TypeScript, MongoDB, Mongoose and Docker Compose. Keep event persistence in the browser. Read [architecture](architecture.md) and follow the [runbook](development.md).

- Run both npm checks and validate Compose. Start the API and private database locally.
- Verify `GET /api/health`, `GET /api/health/db` and `GET /api/v1`. Check for HTTP 503 on a failed database ping while liveness stays available.
- Check the dashboard's loading, connected and disconnected states. Repeat the Part 1 checks. Confirm a fictional database marker survives a container restart.
- Update folder guides and report verified results separately from untested cases. Stop before accounts.

## Part 3 · Organiser authentication and authorisation

Use Node 24, Express, Mongoose, MongoDB, express-session, connect-mongo, Argon2id, Zod and express-rate-limit. See [authentication](authentication.md) and [security](security.md). Keep the root demo independent. Run both npm checks and the isolated backend integration suite. Verify account registration, login, protected routes, profile edits, refresh, expiry, service outages and sign-out. Never display secrets.

## Part 4 · Event management and QR generation

Verify authenticated [event management](event-management.md), [ownership](event-ownership.md), statistics, filtering, lifecycle and [QR invitations](qr-generation.md). Test two fictional organisers, PNG decoding, public field limits, expiry, revocation, restart and outage recovery. Keep the demo and existing volumes intact. Run both package checks, isolated integration tests, Compose validation, build, health checks and desktop and phone workflows.

## Part 5 · Private photos and bulk uploads

Use local [SeaweedFS](object-storage.md), AWS SDK v3, [Sharp](image-processing.md), React Dropzone and bounded multipart uploads. Verify [owner-only access](photo-management.md), originals, derivatives, checksums, safe retries and cleanup, outages, restarts, two accounts, QR isolation, responsive gallery and [synthetic batches](bulk-uploads.md). Preserve existing volumes.

## Part 6 · Asynchronous processing

Use [Redis](redis.md), [BullMQ](bullmq.md) and independent [workers](background-workers.md). Verify HTTP 202, [durable dispatch](asynchronous-processing.md), owner status, stalled jobs, retries, deletion races and [recovery](failure-recovery.md) on disposable services. Check both builds, integration tests, all five service health checks, browser workflows and [one versus two workers](performance-benchmarks.md).

## Part 7 · Guest portal and simulated discovery

Use the [guest guide](guest-portal.md). Verify independent sessions, explicit permission, decline, withdrawal, data deletion, event-scoped aggregate counts, revocation while viewing media, mock allowlists, queue recovery and protection of real photo routes. Run both package checks, isolated integration suites, Compose checks and browser workflows at 1440, 390 and 360 pixels. Keep production discovery off.

No biometric processing, camera access, AI evaluation or original guest downloads in this part.

## Part 8.1 - Python foundation

Verify the [synthetic contract](ai-service-contract.md), [typed Node client](fastapi-foundation.md), private optional Compose profile and [host tests](python-service.md). Keep Part 7 usable with Python offline. Only proceed to Part 8.2 when requested.

## Part 8.2 - Mock integration

Verify [both synthetic providers](ai-provider-integration.md), [consent and queue flow](mock-discovery-workflow.md), [correlation](service-communication.md) and [bounded retries](ai-failure-handling.md). Keep inference disabled and Python optional. Parts 8.3–8.7 are postponed.

## Part 9.1 - Individual synthetic guest downloads

Verify the [download lifecycle](guest-downloads.md), ownership and revocation checks, private WebP response, rate limits, interrupted stream cleanup and keyboard controls at desktop and phone widths. Do not expose originals or introduce history or bulk transfer.

## Part 9.2 - Guest ZIP downloads

Verify [bounded ZIP delivery](bulk-downloads.md), all-or-nothing selection, entry-level permission checks, cancellation, independent extraction and responsive controls. Preserve individual demo downloads. Part 9.3 follows separately.

## Deferred

Future work may involve MinIO or Cloudflare R2, AI face recognition, Prometheus and Grafana. These are planning notes only.
