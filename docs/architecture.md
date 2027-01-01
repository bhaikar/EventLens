# EventLens AI architecture

## Part 10.1 · Continuous integration

[GitHub Actions](pipeline-architecture.md) checks independent packages and isolated containers using [shared local scripts](continuous-integration.md). No CI component is part of the deployed application or needs personal databases.

## Part 9.3 · Guest downloads

The existing Express gallery handlers open one [activity](download-history.md) after authorisation and admission. HTTP finish or close triggers a conditional MongoDB update. Guest pages read their own scoped selections. The event manager reads [UTC aggregates](download-analytics.md) and changes independent WebP and ZIP permissions. No history queue or additional service runs.

The application has two separate workspaces. The public demo at / edits browser data. The account pages use Express and MongoDB. Both dashboards display status checks.

## Part 4 data paths

```mermaid
flowchart LR
  Demo["/ demo"] --> Local[localStorage]
  UI["/dashboard and /dashboard/events/id"] --> Client[event-api.ts]
  Client --> Auth[Express session and organiser checks]
  Auth --> Owner[Zod and owner-scoped operations]
  Owner --> DB[(MongoDB users, sessions and events)]
  Owner --> QR[Local QR and PNG generation]
  QR --> Guest["/e/guestToken"]
  Guest --> Public[Next server to public metadata API]
  Public --> Verify[Signature, publication, access and expiry]
  Verify --> DB
```

The [creation walkthrough](event-management.md) shows the request and response. The [relationship diagram](event-ownership.md) explains the collections. The [QR flow](qr-generation.md) follows a scan through the public route.

## Account path

```text
/register or /login → accountRequest → Express auth routes → Zod and Argon2id
                                              │
                                 MongoDB users and sessions
                                              │
Browser receives HTTP-only cookie ←───────────┘
    │
/dashboard or /profile → Next server → GET /api/v1/auth/me
                                         │
                            check expiry, active user and role
                                         │
                          render, redirect or show service error
```

See [authentication](authentication.md) for the full round trip. The signed-in workspace never renders demo event cards.

## Local demo path

```text
Browser at http://127.0.0.1:3000
  ├─ Editor → validate → save to localStorage → React cards
  └─ Connectivity → GET http://127.0.0.1:5000/api/health
                  → GET http://127.0.0.1:5000/api/health/db
                             │
                    Express on Node.js
                             │ Mongoose ping
                       mongo:27017
                             │
                /data/db → mongo_data volume
```

## Two examples to trace

1. Open **New event** and save a fictional Lantern Night at Willow Hall. [Editor.tsx](../frontend/src/components/Editor.tsx) trims inputs and checks the record with [events.ts](../frontend/src/lib/events.ts). [page.tsx](../frontend/src/app/page.tsx) writes the list through [storage.ts](../frontend/src/lib/storage.ts) before updating React state. The browser reads `eventlens.events.v1` again on refresh. No attendee or event information is sent to Express.
2. On mount, [Connectivity.tsx](../frontend/src/components/Connectivity.tsx) shows checking and calls [api.ts](../frontend/src/lib/api.ts). The browser sends two GETs in parallel. Express matches a route, and only the database route calls Mongoose. A successful MongoDB ping yields HTTP 200. A missing connection or a failed ping yields HTTP 503. React displays the results and repeats the checks every 15 seconds. Requests time out after five seconds and are cancelled when the component unmounts.

If Express is unreachable, both checks show disconnected. The browser cannot independently determine whether MongoDB is running. If only MongoDB is unavailable, the backend can still show connected. Both results are informational. Editing the demo never waits for the checks. Authenticated saves require a working API and database.

## Who can talk to whom?

Next.js serves the React dashboard. TypeScript checks contracts during development. Tailwind and the existing global CSS style the page. Node runs the Express API in a separate process. Express sets cross-origin response headers for the configured frontend origin. The browser sees a public API URL. The database URI stays on the backend.

Compose creates a shared private network where the service name `mongo` resolves to the database container. Only the API also joins the default network and publishes a loopback port in the standard configuration. The browser cannot use the Docker service name. A health check indicates availability only. Account access is checked separately by Express on every protected operation.

Read [the API guide](backend.md), [database guide](database.md) and [runbook](development.md) for the implementation and exercises.

## Part 5 · Private photos

The [photo architecture](object-storage.md) adds a private storage network shared by Express and SeaweedFS. See the [upload sequence](bulk-uploads.md). MongoDB holds metadata and sessions. Guest responses never query private photo records.

## Part 6 · Private workers

The [processing diagram and sequence](asynchronous-processing.md) trace each accepted photo. The Node worker joins the jobs, database and photos networks and exposes no public port. API producers coordinate work through [BullMQ](bullmq.md) and [Redis](redis.md). The browser reads only the owning event through Express.

## Part 7 · Guest portal

See the [guest architecture](guest-portal.md), [embedded relationships](guest-sessions.md) and [discovery sequence](photo-discovery.md). The local provider renders fixed images. It does not use the organiser photo collection or bucket.

## Two-device development

See [resource management](resource-management.md) for the laptop configuration and [distributed architecture](distributed-architecture.md) for the future private service boundary. All current routes and mock results work without a second computer.

## Part 8.1

The [optional validator](fastapi-foundation.md) uses a separate internal bridge shared with the backend. Part 8.2 adds a [worker-only simulation call](mock-discovery-workflow.md) on that bridge. The browser never calls Python.

## Part 9.1 · Guest download path

The [download sequence](guest-downloads.md) reuses the authorised gallery and local synthetic renderer. MongoDB supplies match permissions. Express pipelines one bounded WebP directly to the authenticated browser. No Python, Redis job or object-store read is required once results exist.

## Part 9.2 · Guest ZIPs

The [ZIP sequence](bulk-downloads.md) uses the existing portal, MongoDB checks and Sharp renderer. Express streams numbered STORE entries directly with fflate, without an archive job or database changes.
