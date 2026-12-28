# Simulated discovery

See [Part 8.2 provider selection](ai-provider-integration.md).

A provider is a component that implements a small contract. The rest of the application can ask for matches, inspect status, render an authorised image, cancel work or clear results without knowing how a provider decides what to return.

[MockDiscoveryProvider](../backend/src/providers/MockDiscoveryProvider.ts) uses a lookup table. Mira receives six fixed balloon scenes, Leo receives three and Noor receives none. Match handles are new random UUIDs for each request. Each scene appears at most once in the predefined list. The synthetic [fixtures](../backend/src/providers/fixtures.ts) render locally through Sharp at 400 or 1200 pixels wide. Fixed SVG shapes and colours produce WebP illustrations. The provider does not import the private Photo model, a bucket client or any camera API. It cannot select ordinary uploads. No confidence score or similarity calculation exists.

## Follow a request

```mermaid
sequenceDiagram
  participant UI as Guest portal
  participant API as Express
  participant DB as MongoDB
  participant Q as Redis and BullMQ
  participant W as Demo consumer
  UI->>API: Accept the current notice
  API->>DB: Save event-scoped decision
  UI->>API: Select Mira and start
  API->>DB: Conditionally reserve one Pending request
  API-)Q: DEMO_DISCOVERY with request key
  API-->>UI: HTTP 202
  Q->>W: Deliver request key
  W->>DB: Check permission and mark Processing
  W->>W: Read fixed Mira associations
  W->>DB: Verify event again and conditionally commit Completed
  UI->>API: Recheck session and progress
  API-->>UI: Permitted status and result count
  UI->>API: Request gallery and a preview
  API->>DB: Verify session, event, consent and match
  API-->>UI: Authorised synthetic WebP
```

The [queue](../backend/src/queues/discovery.queue.ts) uses the photo queue name with a separate -discovery suffix. Jobs carry only an opaque request key. MongoDB stores the obligation first. If dispatch fails, the API checks unfinished records on startup and every ten seconds. Redis jobs use the request key as their ID and are removed on completion or terminal failure. A completed, expired, cancelled or withdrawn request cannot be claimed. A duplicate delivery cannot append duplicate matches or count completion twice.

The [consumer](../backend/src/workers/discovery.worker.ts) shares the existing worker process with the photo consumer and has its own queue and concurrency of one. Its lifetime and health are tied to that process. The queue retries infrastructure errors. After [bounded retries](ai-failure-handling.md), a provider error records a safe Failed state and the guest can retry. Cancelled or Failed work can be replaced. A successful zero-result gallery is a completed request. Guests can end their session and start another to explore another persona.

Pending, Queued and Processing trigger short checks. Very fast jobs can skip visible intermediate screens. The portal stops rapid checks at terminal status and continues access revalidation on visible pages. No random delay or invented percentage is used.

**Exercise** Stop the local worker and start discovery with a fictional profile. Reload the invitation. Start the worker and observe completion. This pauses the local photo consumer too. Never pause a shared service for a demonstration.

Before a future provider is connected, reassess model rights, data provenance, separate consent, accuracy measures, privacy controls and deletion guarantees. The invitation checks, authorisation layers, worker coordination and gallery controls are reusable. This mock contract alone provides no permission for future processing.
