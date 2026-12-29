# Part 6 · Photo queue

Keep payloads strictly limited to photo ID, event ID and generation. Validate IDs and use deterministic BullMQ-compatible identifiers. Reconcile against MongoDB on startup and periodically. Keep producer commands bounded. Test missing jobs, duplicate deliveries, retention and Redis restarts without any live volumes.

## Part 7 · Guest portal

Discovery uses a separate BullMQ queue with opaque request keys. Reconcile unfinished work from unexpired consenting guest sessions. Remove terminal jobs and never queue profiles or images.

## Part 8.2

Use the shared three-attempt limit with opaque keys and reconciliation. Preserve the existing queue payload.

### Part 8.2 verification

Use enqueueDiscovery for both initial delivery and reconciliation. Only enqueue an opaque key after checking the current invitation, demo flag, active consent and unfinished request. Test rotation and withdrawal before dispatch.
