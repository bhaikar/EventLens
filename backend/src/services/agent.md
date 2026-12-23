# Part 3 · services

[auth.service.ts](auth.service.ts) owns Argon2id hashing, credential checks and duplicate key handling. Keep failed login messages generic. Never log credentials or hashes.
