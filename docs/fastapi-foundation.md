# How the Part 8.1 boundary works

Uvicorn listens for HTTP and passes requests to the Python app through ASGI, the asynchronous server interface. FastAPI maps each path to a function. Pydantic checks the configuration at startup and the JSON values before the provider runs. The provider protocol describes one operation so the route can be tested independently.

```mermaid
flowchart LR
  Test[Explicit Node client call] -->|deadline and Bearer token| U[Uvicorn]
  U --> F[FastAPI route]
  F -->|bounded JSON| P[Pydantic]
  P --> M[MockProvider]
  M -->|validated IDs| Test
  Guest[Part 7 guest] --> E[Express permissions]
  E --> W[Existing Node mock worker]
```

An Express service can import `createAiClient` from `backend/src/services/ai.service.ts` and await `client.health()` or `client.validate(input)`. In [Part 8.2](mock-discovery-workflow.md) the worker can explicitly select FastAPI for synthetic simulation. The original validation route stays separate. Python has no database credentials, photo routes or gallery permissions.

For example, `demo-fixture-1` passes the allowlist. The mock echoes the identifiers with a validation status. Node checks the response with Zod. The token authenticates the caller service only. It cannot grant guest access. The client's AbortSignal limits connection and response time. Python also bounds body reading and provider execution. No automatic retries occur.

**Exercise** Follow [the Windows guide](python-service.md). Change the fixture to `unknown`. Node rejects it locally. Stop Python and run the following from the root.

```powershell
node --input-type=module -e "import {createAiClient} from './backend/src/services/ai.service.ts'; console.log(await createAiClient().health())"
```

Expect `unavailable`. Explain why the guest workflow can still run. Before any later milestone, study liveness versus readiness, schema compatibility, service identity versus guest consent, idempotency and private TLS.
