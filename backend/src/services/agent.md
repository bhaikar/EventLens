# Part 3 · services

[auth.service.ts](auth.service.ts) owns Argon2id hashing, credential checks and duplicate key handling. Keep failed login messages generic. Never log credentials or hashes.

## Part 4 · Events

event.service.ts owns filters and statistics. guest.service.ts signs nonces and validates live state. qr.service.ts builds PNG bytes locally. Check rotation and decode a downloaded image.

## Part 5 · Private photos

Keep S3 access in storage.service.ts and Sharp processing in image.service.ts. photo.service.ts reserves original bytes, handles derived files and recovers interrupted writes and deletes. Test the failure paths with isolated storage.

## Part 6 · Background processing

Reserve originals in MongoDB before dispatch. Keep cleanup exclusive with retries. Use PID-scoped temporary directories and preserve active operations. Only one API owns cleanup.

## Part 7 · Guest portal

Share signed invitation validation between public metadata and guest admission. Compare cookie digests and current event nonce versions on protected reads. Never log either token.

## Part 8.1

ai.service.ts restricts destinations, credentials and fixture shapes. Keep timeouts and safe results covered by tests/ai.test.mjs.

## Part 8.2

ai.service.ts validates readiness and simulation responses, correlation and fixture lists. Test malformed responses, credentials and offline errors.

## Part 9.1

guestDownload.service.ts handles bounded demo WebPs, private attachment headers, stream cleanup and safe outcome logs. Never pass organiser bytes here.

## Part 9.2

guestZip.service.ts writes STORE entries sequentially with drain checks, byte caps and cancellation. Test early JSON and late stream aborts. Preserve shared image validation.

## Part 9.3

Track one accepted response, never upsert on close. ZIP byte totals include framing. Preserve all permission checks.
