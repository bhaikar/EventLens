# Part 2 · HTTP middleware

[http.ts](http.ts) logs route patterns, method, status and duration. Keep query strings, request bodies and secrets out of logs. Return generic JSON for unknown paths and unexpected errors. Verify both cases after changes.

## Part 3 · Accounts

[auth.middleware.ts](auth.middleware.ts) enforces origin, a custom request header, session expiry, account status and organiser role. [rateLimit.middleware.ts](rateLimit.middleware.ts) limits unsuccessful attempts. Keep errors safe for JSON responses.

## Part 4 · Events

Reuse protectWrites and requireOrganiser on event routes. Log route patterns only. Keep Zod errors generic for unrecognised fields and database failures safe.

## Part 5 · Private photos

Only the photo upload route accepts multipart. Keep origin and CSRF checks for both multipart and JSON, plus the active organiser requirement.

## Part 7 · Guest portal

guestAuth.middleware.ts checks current event permissions, session expiration and invitation version. Require current participation for every result operation. Keep organiser authorisation separate.
