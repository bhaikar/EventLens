# Dashboard tests

Run `npm test` from [frontend](../agent.md). [events.test.mjs](events.test.mjs) uses Node's test runner and fictional records with fixed local dates.

## Part 1 · Workflow checkpoint

Five tests cover calendar boundaries, date filters, venue and name search, validation and decoding saved records. Browser checks separately exercise saving, refreshing, editing and deleting. Run `npm run check` for code changes and update this guide as coverage changes.
