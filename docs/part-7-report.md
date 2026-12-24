# Part 7 verification report

## Scope and structure

The [guest portal](guest-portal.md) runs alongside the original local demo, organiser dashboard and private photo gallery. It uses the existing Next.js, TypeScript, Express, Mongoose, Redis, BullMQ and Sharp installation. No new runtime or package dependency was added. The development-only feature is off by default and requires an explicit opt-in.

| Area | Implementation |
| --- | --- |
| [Next.js invitation](../frontend/src/app/e/[guestToken]/page.tsx) | Server-rendered allowlisted metadata, guest onboarding, privacy, results, accessible dialog and responsive gallery |
| [Browser client](../frontend/src/lib/guest-api.ts) | Credentialed no-store calls and CSRF marker with timeouts |
| [Organiser controls](../frontend/src/components/GuestAnalytics.tsx) | Dedicated demo draft creation and eight event-scoped counts |
| [Routes](../backend/src/routes/portal.routes.ts) and [controller](../backend/src/controllers/portal.controller.ts) | Dedicated guest APIs, request limits and strict input validation |
| [Session model](../backend/src/models/GuestSession.ts) | One TTL-indexed document containing a versioned decision, current request and bounded match set |
| [Guest middleware](../backend/src/middleware/guestAuth.middleware.ts) | Separate cookie, event availability, current invitation, expiry and consent |
| [Provider](../backend/src/providers/MockDiscoveryProvider.ts) | Fictional assignments and fixed synthetic media only |
| [Queue](../backend/src/queues/discovery.queue.ts) and [consumer](../backend/src/workers/discovery.worker.ts) | Separate discovery jobs inside the existing worker service |

The [setup and architecture guide](guest-portal.md) includes startup and demo initialisation commands. Read the [session model and relationships](guest-sessions.md), [consent lifecycle](consent-management.md), [request sequence](photo-discovery.md), [endpoint list and access checks](guest-authorisation.md) and [privacy and deletion rules](privacy-and-retention.md).

## Verification

- Both npm checks passed strict typechecking, seven package tests each and production builds. The backend integration run covers 47 tests. All 61 standard tests passed. The optional photo regression benchmark passed separately with 368 synthetic images, zero failures and zero retries, for 62 tests including the benchmark.
- Compose validation, build, startup, heartbeat and service checks passed. Express, MongoDB, private SeaweedFS, Redis and the worker were healthy. The worker logged discovery_started. The three named data volumes stayed in place.
- Two synthetic organisers, separate events and independent guest contexts exercised session, request, image and report isolation. Guest cookies also failed to open the original organiser media routes.
- The guest suite checked expiry, declined permission, purpose and version changes, withdrawal during active work, cancellation, a provider error and retry, no matches, removed or reported matches, and data deletion. The invitation tests cover rotation, disabling, expiry, archiving and event deletion.
- Disposable infrastructure tests restarted Redis, the consumer and the API with pending work and verified MongoDB outage recovery. The existing private photo suite exercised storage outage and recovery. Mock images do not read SeaweedFS.
- Local Chromium exercised desktop 1440 × 960 and mobile emulation at 390 × 820 and 360 × 820. The runs covered the organiser demo button, valid and invalid invitations, assistance, decline, acceptance, simulated discovery, results, gallery reload, preview, keyboard arrows, Escape, incorrect-match reporting, removal, withdrawal and logout. The desktop run reloaded while the worker was stopped. Mobile verified remote withdrawal and deletion. Invitation rotation cleared previously displayed results. Screenshot checks found no horizontal overflow or uncaught page errors.
- The final browser run reported three incorrect matches and three withdrawn sessions across the retained records before cleanup. Browser fixtures were removed. Screenshots stay outside Git.

## Engineering decisions and limitations

Strict TypeScript exposed a missing declared consent subdocument ID and an Express parameter that could also be an array. The schema now declares the ID used to guard decisions, and the controller narrows match handles to strings. Reusing embedded records allowed atomic withdrawal without a MongoDB replica set. The gallery remembers only a view fragment and revalidates with the server on reload.

The mock assigns generated illustrations. There is no identity inference, real guest media, camera or biometric processing. A browser profile has one current guest cookie. Access checks are immediate on protected requests, while already visible content can remain until revalidation. Sessions are retained at most 60 minutes with the default setting before logical expiry. TTL cleanup can lag. The two consumers share a process. No production deployment, physical handset, full assistive-technology audit, prolonged load study or external provider verification was performed.

## Practice before Part 8

1. Compare Mira, Leo and Noor in separate profiles and predict which matches each may see.
2. Stop the development worker and reload during discovery. Explain how the saved request and separate queue cooperate when the worker restarts.
3. Withdraw while a gallery is open in another tab. Compare the immediate server decision with the time for the visible page to update.
4. Distinguish an invitation, a guest session and consent. Review data minimisation, purpose limitation, model licensing and test-data provenance before considering any new provider. Part 8 has not started.
