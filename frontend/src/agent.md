# Source map

- [app](app/agent.md) owns routes, browser state and styling.
- [components](components/agent.md) owns the editor and cover artwork.
- [lib](lib/agent.md) owns event rules and browser storage.

## Part 2 · Backend and database foundation

Connectivity reads API and MongoDB health through the shared browser client. The event editor and localStorage data flow stay independent. Verify offline editing when this boundary changes.

## Part 1 · Workflow checkpoint

The editor submits a validated record to the dashboard. The dashboard saves the next list before updating React state. Keep this guide current when data flow or folder responsibilities change, and update each affected child guide in the same checkpoint.

## Part 3 · Accounts

[session.ts](lib/session.ts) handles request-time account checks. [auth.ts](lib/auth.ts) sends credentialed requests. Account views and the local demo use separate data paths.

## Part 4 · Events

Authenticated events use lib/event-api.ts. Only the original demo uses storage. Reuse Cover and calendar helpers across the two paths. Check desktop and mobile layouts.

## Part 5 · Private photos

Use the protected photos route, Workspace, PhotoGallery and UploadQueue. Do not share private media or storage keys with guest routes.

## Part 6 · Background processing

Only the private gallery polls photo state. Keep the root demo and guest metadata separate. Never put Redis connection details in the browser.

## Part 7 · Guest portal

Guest data belongs in the temporary guest session. Keep the demonstration separate from account cookie storage and the original local browser demo.

## Part 8.2

No service secrets or direct Python requests. Use existing guest endpoints for simulated status and retry.

## Part 9.1

Use credentialed guest fetch with current context for demo attachments. Never persist session data or claim a completed save.

## Part 9.2

Keep selections in memory and enforce the server count and browser byte ceiling. Never persist match IDs.

## Part 9.3

Use the existing guest and organiser clients. Never treat history as permission.
