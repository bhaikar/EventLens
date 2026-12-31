# Event rules and storage

[events.ts](events.ts) defines event types, examples, validation, date handling, search and filters. [storage.ts](storage.ts) reads and writes JSON under `eventlens.events.v1` in localStorage.

## Part 2 · Backend and database foundation

[api.ts](api.ts) fetches API JSON with cancellation, a timeout and no caching. Health probes have separate outcomes. Never send local events or MongoDB configuration to this client.

## Part 1 · Workflow checkpoint

Today belongs to Upcoming. Seed the three examples only when the storage key is missing. Preserve an empty list and reject malformed records or duplicate IDs without overwriting the saved data. Keep demo storage separate from accounts. Update this guide and [tests](../../tests/agent.md) when changing these rules.

## Part 3 · Accounts

[auth.ts](auth.ts) invokes account endpoints with credentials and a custom header for writes. [session.ts](session.ts) reads only the server-side session cookie. Use no-store for account data. Never log session identifiers.

## Part 4 · Events

event-api.ts sends authenticated event requests with CSRF headers for writes. Public reads run on the Next server. Authenticated Today is separate from Upcoming. Keep dates independent of local time zone offsets.

## Part 5 · Private photos

photos.ts supplies metadata types and upload progress. Use credentialed requests to Express. Never save credentials, paths or photos to localStorage.

## Part 6 · Background processing

photos.ts expects 202 and exposes separate phases. event-api.ts combines cancellation with a request timeout for polling.

## Part 7 · Guest portal

guest-api.ts uses credentials, no-store and a custom CSRF header. Keep invitation and guest cookies out of client storage and error messages.

## Part 9.3

Visit includes effective download permissions. Keep settings types separate from ordinary event form inputs.
