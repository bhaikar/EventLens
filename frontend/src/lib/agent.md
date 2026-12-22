# Event rules and storage

[events.ts](events.ts) defines event types, examples, validation, date handling, search and filters. [storage.ts](storage.ts) reads and writes JSON under `eventlens.events.v1` in localStorage.

## Part 1 · Workflow checkpoint

Today belongs to Upcoming. Seed the three examples only when the storage key is missing. Preserve an empty list and reject malformed records or duplicate IDs without overwriting the saved data. Keep demo storage separate from accounts. Update this guide and [tests](../../tests/agent.md) when changing these rules.
