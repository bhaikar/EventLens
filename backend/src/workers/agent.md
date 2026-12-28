# Part 6 · Private processing workers

worker.ts owns process lifetime, connections and heartbeat. photo.worker.ts claims one version atomically and verifies the event before writes. Preserve private originals. Check shutdown, lock recovery and two concurrent processes in the isolated integration suite. health.ts verifies the PID 1 heartbeat in Docker.

## Part 7 · Guest portal

Run the discovery consumer only for the local opt-in. Check invitation and consent before committing matches. The photo and discovery consumers share process shutdown and heartbeat but work on distinct queues.

## Part 8.2

Discovery uses concurrency one and conditional claims. Recheck consent and invitation before and after simulation. Test retry exhaustion and stale delivery.
