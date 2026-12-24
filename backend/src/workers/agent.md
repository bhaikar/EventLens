# Part 6 · Private processing workers

worker.ts owns process lifetime, connections and heartbeat. photo.worker.ts claims one version atomically and verifies the event before writes. Preserve private originals. Check shutdown, lock recovery and two concurrent processes in the isolated integration suite. health.ts verifies the PID 1 heartbeat in Docker.
