# Part 2 · Backend tests

[api.test.mjs](api.test.mjs) runs with Node's test runner and temporary loopback listeners. It exercises validation, CORS, health transitions, metadata and error handling without a running database. Use [the runbook](../../docs/development.md) for real database checks. Update this guide as coverage changes.

## Part 3 · Accounts

Run npm run test:integration separately. [auth.integration.mjs](auth.integration.mjs) starts a temporary Docker MongoDB with memory-backed storage, then stops only its own instance. Never point it at existing data. [session.test.mjs](session.test.mjs) checks env rules.
