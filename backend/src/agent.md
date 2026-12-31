# Part 2 · API source

[app.ts](app.ts) composes middleware and routes with a supplied ping function. [server.ts](server.ts) owns the listener, initial database retry and graceful shutdown. Keep startup side effects out of the app factory. Use strict TypeScript with erasable syntax and explicit .ts imports for Node 24. Update this guide with lifecycle changes.

## Part 3 · Accounts

The server requires a validated session secret. Mount auth only after credentialed CORS, cache controls and secure headers. Keep demo state out of Express.

## Part 4 · Events

app.ts shares the MongoDB session middleware between accounts and events. Public guest metadata deliberately skips the account session. Check CORS for DELETE and no-store on all API responses.

## Part 5 · Private photos

Mount photos before the event router. Start cleanup on database connection and every 30 seconds. The guest endpoint must remain independent of photo services.

## Part 6 · Background processing

server.ts starts nonblocking dispatch, periodic reconciliation and cleanup. Preserve bounded shutdown and keep the worker entry point separate from HTTP.

## Part 7 · Guest portal

Mount guest routes independently of organiser sessions. Reconcile both queues and close both producers on shutdown.

## Part 8.1

Only services/ai.service.ts reads the optional client settings on explicit construction. No Python dependency in Express startup.

## Part 8.2

Keep the provider pinned to each request and authorise results in Node. Never pass guest state to the service.

### Part 8.2 verification

Initial and reconciled dispatch share the same eligibility checks. Keep worker checks independent because authorisation can change during queueing.

## Part 9.1

Route guest downloads through shared media authorisation and the bounded WebP service. Keep organiser originals separate.

## Part 9.2

Guest ZIP downloads share the live match filter. Preserve per-entry revalidation, CSRF and synthetic-only rendering.

## Part 9.3

Keep activity tracking independent from permission decisions. Verify conditional updates and owner aggregation.
