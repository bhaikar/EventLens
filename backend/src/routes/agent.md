# Part 2 · API routes

[api.ts](api.ts) defines the health, database and v1 endpoints mounted at /api. Keep liveness independent of MongoDB. Database health requires an actual ping and returns 503 when unavailable. Match the [documented JSON contract](../../../docs/backend.md) and update tests together with any changes.

## Part 3 · Accounts

[auth.routes.ts](auth.routes.ts) handles registration, login, logout, me and display name changes. Keep state-changing routes behind CSRF checks and restrict protected operations with requireOrganiser.
