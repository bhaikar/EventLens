# Technical handover after Part 7

Start with [the account handover](../HANDOVER.md) and [milestone boundaries](CODEX.md). No earlier chat or attachment is required for the current baseline. A fresh task brief is required for the next milestone.

## Code map

| Part | What exists | Entry points |
| --- | --- | --- |
| 1 | Next.js App Router, TypeScript and Tailwind. The localStorage editor at / is separate from authenticated records. | [Frontend](../frontend/src/app/page.tsx) |
| 2 | Node.js 24, strict TypeScript, Express, Mongoose and MongoDB | [Server](../backend/src/server.ts), [routes](../backend/src/app.ts), [Compose](../docker-compose.yml) |
| 3 | Argon2id, MongoDB-backed organiser sessions, HTTP-only cookies, CSRF and role checks | [Authentication](authentication.md), [security](security.md) |
| 4 | Owner-scoped events, lifecycle, QR generation and revocable signed invitations | [Ownership](event-ownership.md), [QR links](qr-generation.md) |
| 5 | Private SeaweedFS, validated uploads, original preservation and owner gallery | [Photo API](photo-management.md), [storage](object-storage.md) |
| 6 | Durable MongoDB pending work, Redis, BullMQ, independent Node worker and Sharp WebPs | [Processing flow](asynchronous-processing.md), [recovery](failure-recovery.md) |
| 7 | Separate guest cookie, versioned consent, simulated discovery, reporting, deletion and owner aggregates | [Portal](guest-portal.md), [guest API](guest-authorisation.md), [retention](privacy-and-retention.md) |

## Trace one guest request

1. The [invitation page](../frontend/src/app/e/[guestToken]/page.tsx) fetches approved metadata. A QR link never proves private image entitlement.
2. The [controller](../backend/src/controllers/portal.controller.ts) creates an event-scoped session. [GuestSession](../backend/src/models/GuestSession.ts) embeds the consent decision, current request and bounded matches. Default expiry is 60 minutes. The server checks deadlines independently of TTL cleanup.
3. After explicit participation, choosing Mira queues an opaque request key. The [discovery consumer](../backend/src/workers/discovery.worker.ts) shares the worker process with photo processing but uses a separate queue. The [mock](../backend/src/providers/MockDiscoveryProvider.ts) selects six synthetic scenes. Leo gets three and Noor gets none.
4. Each protected image request rechecks the guest, invitation, current purpose, consent and match. Withdrawal clears results and blocks late worker publication. The mock must never access organiser uploads. Demo consent does not authorise biometric work.

## Resume locally when requested

- Use Node 24. Windows previously selected Node 26 first. Check `Get-Command node.exe -All` and `node -v` before npm commands. Use separate package lockfiles.
- Preserve the ignored backend/.env, backend/.env.redis and backend/.env.seaweed files. Never print resolved Compose configuration, cookies, invitation URLs or keys. Preserve eventlens_mongo_data, eventlens_photo_data and eventlens_queue_data. Never run volume removal or pruning commands. Keep the existing Compose project name.
- Follow [resource management](resource-management.md). The laptop has 8 GB RAM, an i5-10210U and an MX250 with 2 GB VRAM. Docker previously had about 3.72 GiB. Check actual free memory first. Run builds sequentially, monitor memory, avoid extra processes and keep PHOTO_BENCH unset.
- The laptop profile uses one worker replica, WORKER_CONCURRENCY=1, GLOBAL_CONCURRENCY=1, MAX_UPLOAD_CONCURRENCY=2 and Redis at 256 MiB. Use 5–10 synthetic files for routine tests. Keep the product batch limit unchanged.
- On a fresh checkout only, follow [setup](../README.md) for npm ci, environment creation and sequential Docker builds. The existing laptop had the local demo enabled. On a fresh development environment use `npm --prefix backend run demo:enable` only when the synthetic portal is requested.

For an existing build with sufficient memory and Docker running, apply the profile and verify live health.

```powershell
docker compose config --quiet
docker compose up -d --scale worker=1 --wait
docker compose ps
Invoke-RestMethod http://127.0.0.1:5000/api/health
Invoke-RestMethod http://127.0.0.1:5000/api/health/db
npm --prefix frontend run dev
```

Manual check: sign in at [the dashboard](http://127.0.0.1:3000/dashboard) using a fictional organiser. Create a demo event, publish it, generate a link and preview it. Try Mira, withdraw and check that the gallery closes. Browser test fixtures were removed, so no shared test login is expected.

For code changes, run `npm --prefix frontend run check`, then `npm --prefix backend run check`. Run `npm --prefix backend run test:integration` for affected flows with disposable infrastructure. The full suite includes a two-worker reliability test. Follow the resource guide and report skipped checks explicitly. Update root and affected folder guides at every checkpoint.

## Open items and boundaries

- Verify live laptop limits when there is adequate memory. Physical phones, production loads and external providers remain unverified.
- [Two-device design](distributed-architecture.md) describes future server-only settings. The second machine's specifications are unknown. No FastAPI service, inference engine, camera or remote model integration exists. The laptop works with the isolated mock alone.
- Part 8 is only a proposed evaluation of model licensing, Python service boundaries, controlled experiments and privacy. Await explicit scope. Guest originals and ZIP downloads remain deferred. Do not start another milestone during handover.

## Part 8.1

See [the new foundation](fastapi-foundation.md) and [run guide](python-service.md). The Part 7 baseline above remains independent. Part 8.2 adds [optional mock integration](ai-provider-integration.md). Stop pending a new brief.
