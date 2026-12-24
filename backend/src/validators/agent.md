# Part 3 · validators

[auth.validator.ts](auth.validator.ts) uses strict allowlists. Account writes cannot set role or isActive. Keep password characters intact and test validation on the server.

## Part 4 · Events

event.validator.ts strictly allowlists creation, patches, actions and list queries. Never accept owner, lifecycle or token fields on detail edits. Check invalid dates and unrecognised keys.

## Part 5 · Private photos

photo.validator.ts limits pagination, sorting, status and bulk selection. Never accept storage keys or owner IDs.

## Part 6 · Background processing

Keep the six processing states in sync with the model and gallery. Validate owner-scoped selections before reading any photo state.
