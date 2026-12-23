# Part 3 · services

[auth.service.ts](auth.service.ts) owns Argon2id hashing, credential checks and duplicate key handling. Keep failed login messages generic. Never log credentials or hashes.

## Part 4 · Events

event.service.ts owns filters and statistics. guest.service.ts signs nonces and validates live state. qr.service.ts builds PNG bytes locally. Check rotation and decode a downloaded image.
