# Part 3 · controllers

[auth.controller.ts](auth.controller.ts) validates input and returns public fields. Persist a rotated session before success and destroy it before clearing the cookie. A profile edit uses the account from middleware.

## Part 4 · Events

event.controller.ts checks owner filters on every private write. guest.controller.ts separates authenticated link and PNG actions from public metadata. Test expired deadlines and inaccessible IDs.

## Part 5 · Private photos

photo.controller.ts scopes each operation, parses one file to a unique temporary directory and streams owner-only responses. Event deletion marks associated records for cleanup.

## Part 6 · Background processing

Return 202 for accepted uploads and retries. Validate up to 100 status IDs. Never report Ready from receipt of the HTTP body.

## Part 7 · Guest portal

portal.controller.ts accepts invitation tokens only for guest entry and checks. Guard state transitions with current consent and session predicates. Guest analytics return event-scoped counts only.

## Part 8.2

Pin the provider on creation. Only allow known synthetic providers in the authorised gallery. Test cancellation and isolation.

## Part 9.1

Use the shared gallery handler to verify consent, exact fixture and live event after rendering. No URL, path, object key or ownership input.

## Part 9.2

Use the same session, discovery and match filter for previews, individual downloads and every ZIP entry. Reject mixed selections before streaming.

## Part 9.3

Scope history by consent, session and event. Guest removal, withdrawal and event deletion clean up history. Return daily totals only to owners.
