# Dashboard tests

Run `npm test` from [frontend](../agent.md). [events.test.mjs](events.test.mjs) uses Node's test runner and fictional records with fixed local dates.

## Part 2 · Backend and database foundation

[api.test.mjs](api.test.mjs) adds two health client tests for database outages, request failures and invalid responses. Run all seven tests and separately exercise the real API in a browser.

## Part 1 · Workflow checkpoint

Five tests cover calendar boundaries, date filters, venue and name search, validation and decoding saved records. Browser checks separately exercise saving, refreshing, editing and deleting. Run `npm run check` for code changes and update this guide as coverage changes.

## Part 3 · Accounts

Repeat desktop and mobile checks for registration, mismatched passwords, login, protected redirects, refresh, profile updates, sign-out and service outages. Keep browser fixtures fictional and separate from stored demo events.
