# Part 2 · API routes

[api.ts](api.ts) defines the health, database and v1 endpoints mounted at /api. Keep liveness independent of MongoDB. Database health requires an actual ping and returns 503 when unavailable. Match the [documented JSON contract](../../../docs/backend.md) and update tests together with any changes.

## Part 3 · Accounts

[auth.routes.ts](auth.routes.ts) handles registration, login, logout, me and display name changes. Keep state-changing routes behind CSRF checks and restrict protected operations with requireOrganiser.

## Part 4 · Events

event.routes.ts protects CRUD, publication, guest controls and QR downloads. The only public guest read is mounted separately in app.ts. Verify anonymous and cross-owner failures.

## Part 5 · Private photos

photo.routes.ts registers private event-scoped photo routes and throttles uploads and retries. Check anonymous, QR visitor and cross-owner denials.

## Part 6 · Background processing

Declare GET /processing-status before the photo ID route. Keep owner middleware and CSRF checks on all photo writes.

## Part 7 · Guest portal

Keep portal writes behind Origin, JSON and CSRF checks. Apply guest authentication and current consent to gallery and discovery operations. Protect fixture creation and guest analytics with organiser middleware.

## Part 9.1

Apply IP and authenticated session rate limits to guest-photos downloads. Preserve guestAuth and requireParticipation. Never mount on the organiser router.

## Part 9.2

Protect POST /guest-photos/download-zip with portal CSRF, 2 KiB JSON, authenticated participation, independent IP and session limits and no-store.

## Part 9.3

Keep guest history behind guestAuth, participation, rate and write guards. Use organiser middleware for analytics and settings.
