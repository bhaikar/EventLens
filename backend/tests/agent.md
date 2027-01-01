# Part 2 · Backend tests

[api.test.mjs](api.test.mjs) runs with Node's test runner and temporary loopback listeners. It exercises validation, CORS, health transitions, metadata and error handling without a running database. Use [the runbook](../../docs/development.md) for real database checks. Update this guide as coverage changes.

## Part 3 · Accounts

Run npm run test:integration separately. [auth.integration.mjs](auth.integration.mjs) starts a temporary Docker MongoDB with memory-backed storage, then stops only its own instance. Never point it at existing data. [session.test.mjs](session.test.mjs) checks env rules.

## Part 4 · Events

events.integration.mjs uses two fictional organisers and its own Docker writable layer. The restart, outage and PNG tests must never use Compose storage. Run both suites with npm run test:integration.

## Part 5 · Private photos

photos.integration.mjs starts disposable loopback SeaweedFS and MongoDB. Never reuse application volumes. PHOTO_BENCH=1 includes the synthetic benchmark. Test all three object types after outages.

## Part 6 · Background processing

Use disposable Redis alongside disposable storage and MongoDB. Never kill a development process in crash tests. Run the optional benchmark with PHOTO_BENCH=1 and compare acknowledgement separately from Ready.

## Part 7 · Guest portal

Run guest.integration.mjs with disposable Redis and MongoDB. Cover withdrawal during active work, stale invitations, separate visitors and synthetic allowlists. Check guest cookies against real private media routes in the photo suite.

## Part 8.1

ai.test.mjs tests the optional client with isolated fetch mocks. Run npm test in backend. Live verification is documented in docs/python-service.md.

## Part 8.2

Use providers.test.mjs and discovery.test.mjs for contracts and worker state. Run python.smoke.mjs with native FastAPI, then --offline. Docker integration remains separate.

### Part 8.2 verification

Cover revoked invitations at dispatch and provider mismatches. The native smoke script runs discover through FastAPI and checks the proposed MongoDB update in memory, including offline retry.

## Part 9.1

guestDownload.test.mjs uses real HTTP and Sharp with stubbed database methods. guest.integration.mjs checks the separate download endpoint against disposable MongoDB and Redis. Retain the old gallery route denial.

## Part 9.2

guestZip.test.mjs uses stubbed persistence with real HTTP. zipReader.mjs uses Python zipfile for independent extraction. Run guest.integration.mjs with disposable Docker services separately.

## Part 9.3

activity.test.mjs exercises terminal state races. guest.integration.mjs checks actual scoped queries, aggregates and controls on disposable Docker services.

## Part 10.1

Use testLabel on all disposable docker run calls. CI assigns a unique label per suite for fallback cleanup. Keep the native smoke, offline retry and four integration files separate from the offline unit suites. Reserve the complete multi-worker suite for a provisioned runner.
