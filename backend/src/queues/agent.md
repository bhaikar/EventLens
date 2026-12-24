# Part 6 · Photo queue

Keep payloads strictly limited to photo ID, event ID and generation. Validate IDs and use deterministic BullMQ-compatible identifiers. Reconcile against MongoDB on startup and periodically. Keep producer commands bounded. Test missing jobs, duplicate deliveries, retention and Redis restarts without any live volumes.
