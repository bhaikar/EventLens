# Part 3 · models

[User.ts](User.ts) stores only a password hash, enforces a unique normalised email and defaults to active organiser. Use publicUser for responses. Preserve timestamp and projection tests.

## Part 4 · Events

Event.ts stores an immutable User ObjectId reference, calendar date, lifecycle and optional guest nonce. Preserve owner-first indexes, hidden nonce, timestamps and explicit organiser projections.

## Part 5 · Private photos

Photo.ts maps each original and two derivatives to an event and owner. Preserve unique event/checksum reservations, explicit response fields and durable cleanup flags.

## Part 6 · Background processing

Photo tracks processing generations, claims, timings and dispatch. Preserve existing Ready records and unique per-event checksums. Change byte totals by replacement.

## Part 7 · Guest portal

GuestSession embeds the consent decision, latest request and bounded synthetic matches for atomic withdrawal and shared TTL. Only authenticated demo creation may set Event.syntheticDemo.

## Part 8.2

GuestSession discovery embeds the pinned provider and claim count. Preserve older mock records as local and retain consent filters.

## Part 9.3

DownloadActivity stores temporary selection handles and final counters. Preserve unique transfer and expiry indexes. Event download flags default on.
