# Recovery for simulated discovery

| Situation | Behaviour and recovery |
| --- | --- |
| Python stopped, network refused, 5xx or deadline | Worker returns the request to Queued for a bounded retry. Restore Python and use Retry discovery after terminal failure. |
| Bad URL, missing token, 401 or invalid mode | Fail closed. Correct settings on both sides and recreate affected processes. |
| Wrong request, event, fixture, schema or invalid JSON | No matches are committed. Check both contract versions and retry after correction. |
| Redis unavailable | The request remains in MongoDB. The API checks the live demo invitation and session before dispatching or restoring a missing job. A rotated invitation invalidates unfinished work even if Redis lost the original job. |
| Worker restart or duplicate | A unique job key and conditional completion prevent duplicate publication. The latest claim supersedes earlier work. |
| Withdrawal, cancellation, expired session, rotated or disabled invitation, archive or deletion | Stop publication when detected. Guest endpoints check live permission again before serving media. |

The default HTTP deadline is 2000 ms. Timeouts bound the wait for one call. BullMQ uses up to three deliveries with exponential delays starting at one second. The stored claim count also limits provider calls if Redis loses a job. A guest retry creates a fresh request after failure. FastAPI mode never falls back to local success.

JSON worker logs report requestId, provider, attempt, outcome, reason, queueMs, providerMs and totalMs. Queue time is elapsed time since creation at this claim, including prior attempts and backoff. Total time includes checks and publication. Use outcome and provider as low-cardinality metric dimensions later. Never label metrics with unique IDs or capture request bodies.

**Exercise** In an isolated demo stop only `docker compose --profile ai stop ai-service` while FastAPI mode is selected. Request Leo and check for a failure and retry button. Restore Python from the same configured shell. Retry and expect three scenes. Existing organiser work should stay available. Avoid testing outages against shared services.
