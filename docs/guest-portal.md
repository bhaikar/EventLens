# Part 7 · The guest portal

## Part 9.3 · Guest downloads

Open the demo gallery to view and clear [download history](download-history.md). Repeating a selection requires every original match and current event permission.

Follow the [laptop profile](resource-management.md). Build changed images sequentially with docker compose build backend followed by docker compose build worker before startup.

The signed event invitation at /e/[guestToken] opens without an organiser account. It shows the cover, event name, date, optional venue and invitation availability. A regular invitation gives event information and a route to manual assistance. Only a purpose-built local demonstration event can offer simulated personal results.

## Set up a synthetic festival

Use Node 24 and Docker Desktop. From the repository root, install each package with npm ci if needed. Keep existing environment files and Docker volumes.

```sh
npm --prefix backend run setup
npm --prefix backend run demo:enable
docker compose config --quiet
docker compose build backend
docker compose build worker
docker compose up -d --scale worker=1 --wait
docker compose ps
npm --prefix frontend run dev
```

1. Open the [organiser dashboard](http://127.0.0.1:3000/dashboard) and sign in as a fictional organiser.
2. Choose **Create demo event**. This calls POST /api/v1/events/demo using your authenticated session. The API creates a new private draft named Skyline Balloon Festival. Each click creates a separate event.
3. Choose **Publish**, then **Generate guest link** and **Preview**. To try independent guests, open the invitation in separate browser profiles. Avoid sharing invitation URLs in logs or support messages.
4. Choose **Find My Photos**, read the notice and choose whether to participate. Try Mira for six scenes, Leo for three or Noor for an empty collection. The demo uses a fixed synthetic image catalog in code. No photograph import or credentials are required to initialise it.
5. Open a preview. Use Left, Right and Escape on a keyboard. Reporting hides that match and increases the report count. Removing hides it without reporting. Open **Privacy centre** for withdrawal and deletion. Use **End guest session** on shared devices.

The setup command preserves existing settings. demo:enable explicitly sets GUEST_DEMO_ENABLED=true only in a local development environment. To disable it set the flag to false in the ignored backend/.env and rerun the Compose command. The application rejects demo activation in production. No camera, AI model, biometric data, upload or paid service is used for guest discovery.

## Architecture

```mermaid
flowchart LR
  Browser[Guest browser] -->|Signed invitation| Next[Next.js portal]
  Next -->|Public metadata| API[Express]
  Browser -->|Guest cookie and CSRF checks| API
  Owner[Organiser dashboard] -->|Organiser session| API
  API <-->|Sessions, consent, events and results| Mongo[(MongoDB)]
  API -->|Opaque request key| Redis[(Redis)]
  Redis -->|Discovery queue| Worker[Demo consumer]
  Worker -->|Fixed fictional assignments| Mock[Mock provider]
  Worker -->|Conditional result write| Mongo
  API -->|Authorised synthetic WebP| Browser
  Redis -->|Separate photo queue| Photos[Photo consumer]
  Photos <-->|Private originals and derivatives| Storage[(SeaweedFS)]
```

The [portal](../frontend/src/app/e/[guestToken]/Portal.tsx) keeps its steps inside the invitation route. On refresh it asks the API for the current session and job. The gallery URL fragment holds only a view preference. Authenticated content is hidden when the tab leaves view and revalidated on return. Invalid, expired, rotated, archived and deleted links get the same unavailable state.

## Check your work

```sh
npm --prefix frontend run check
npm --prefix backend run check
npm --prefix backend run test:integration
docker compose logs --tail 20 worker
docker compose exec -T worker node dist/workers/health.js
```

The [integration tests](../backend/tests/guest.integration.mjs) use disposable containers. The Compose worker hosts both consumers when enabled. One worker service means one lifecycle and heartbeat. Use the [worker guide](background-workers.md) for inspection. See [sessions](guest-sessions.md), [consent](consent-management.md), [discovery](photo-discovery.md), [access rules](guest-authorisation.md) and [retention](privacy-and-retention.md).

**Exercise** Open the same invitation in two independent browser profiles. Decline in one and participate in the other. Check the organiser's Guest activity summary. Count sessions rather than people.

## Part 9.1

Use Download on a card or in its full-screen viewer. See [private guest attachments](guest-downloads.md) for the limits and how to verify the file.

## Part 9.2 · Guest ZIPs

Choose Select photos to mark demo matches and request a [ZIP](bulk-downloads.md). A changed session clears selection. Individual downloads remain available.
