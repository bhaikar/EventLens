# Part 3 · models

[User.ts](User.ts) stores only a password hash, enforces a unique normalised email and defaults to active organiser. Use publicUser for responses. Preserve timestamp and projection tests.

## Part 4 · Events

Event.ts stores an immutable User ObjectId reference, calendar date, lifecycle and optional guest nonce. Preserve owner-first indexes, hidden nonce, timestamps and explicit organiser projections.
